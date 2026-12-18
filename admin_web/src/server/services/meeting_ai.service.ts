import 'server-only';
import { randomUUID } from 'node:crypto';
import { after } from 'next/server';
import { z } from 'zod';
import {
  GEMINI_FAST_MODEL,
  normalizeLanguageKey,
  type CanonicalMeetingLanguage,
} from '../../lib/ai/gemini-models.ts';
import type { MeetingLanguage, TranscriptData } from '../../lib/ai/types.ts';
import { formatAttendeesForPrompt, parseAttendees } from '../../lib/speakers.ts';
import { renderAnalysisText, textToHtml } from '../../lib/plans/render.ts';
import type { AuthContext } from '../auth/context.ts';
import { requireOrgMembership, requireOrgPermission } from '../authorization/tenant.ts';
import { decideAudioPreFlight, decideTranscriptRouting } from '../ai/gemini/decisions.ts';
import { withPreparedGeminiAudio } from '../ai/gemini/client.ts';
import {
  analyzeTranscriptServer,
  convertTranscriptLanguageServer,
  transcribeBufferServer,
} from '../ai/provider.ts';
import { gqlRead, gqlWrite } from '../firebase/admin.ts';
import { ApiError } from '../http/errors.ts';
import { publishRealtimeSignal, scheduleRealtimeSignal } from '../realtime/signals.ts';
import { syncMeetingArchive } from '../storage/archive.ts';
import { downloadStorageObject } from '../storage/gcs.ts';
import { isOrgMeetingAudioPath } from '../storage/policy.ts';
import { recordActivity } from './activity.service.ts';
import { resolveServerAiConfigForUser } from './ai.service.ts';
import { generateAsksAfterAnalysis } from './client_asks.service.ts';
import { deliverToRecipients, resolveProjectRecipients } from './delivery.service.ts';
import { getMeetingDetail } from './meeting.service.ts';
import {
  attachBgMeta,
  runBackgroundTranslations,
} from './meeting-pipeline.ts';
import { runMeetingLangGraph } from '../ai/langchain/meeting-graph.ts';
import { startStageRun } from '../ai/langchain/stage-tracker.ts';
import { longAudioDuration, startChunkedJob } from './meeting_chunked.service.ts';

const lang = z.enum(['auto', 'en', 'hi', 'hinglish']);

export const transcribeMeetingSchema = z.object({
  /** Primary transcription language hint. */
  language: lang.optional(),
  /** Extra transcript languages to produce asynchronously after Stage 1 completes. */
  languages: z.array(z.enum(['en', 'hi', 'hinglish'])).max(3).optional().default([]),
  /** Also run the analysis right after Stage 1 primary transcription. */
  analyze: z.boolean().optional().default(false),
  /** Generate only missing languages from an already-stored primary transcript without re-transcribing audio. */
  onlyMissing: z.boolean().optional().default(false),
  /** Return immediately with status=transcribing and run Stage 1+2 in the background to avoid proxy timeouts (e.g. Cloudflare 502/524). */
  async: z.boolean().optional(),
});

export const analyzeMeetingSchema = z.object({
  language: lang.optional(),
});

export const sendAnalysisSchema = z.object({
  recipientUids: z.array(z.string().min(1)).max(100).optional(),
  emails: z.array(z.string().trim().max(200)).max(50).optional(),
  message: z.string().trim().max(2000).optional().default(''),
});

function scheduleNonBlocking(task: () => Promise<void>): void {
  try {
    after(task);
  } catch {
    void task();
  }
}

async function loadProjectContext(
  organizationId: string,
  projectId: string | null | undefined,
): Promise<{ name: string; description: string; overview: string } | null> {
  if (!projectId) return null;
  const res = await gqlRead<{
    project: { organizationId: string; name: string; description: string; overview: string } | null;
  }>(
    `query ServerAnalyzeProject($id: UUID!) { project(id: $id) { organizationId name description overview } }`,
    { id: projectId },
  );
  return res.project?.organizationId === organizationId ? res.project : null;
}

async function upsertSingleTranscriptRow(opts: {
  meetingId: string;
  organizationId: string;
  language: CanonicalMeetingLanguage;
  isPrimary: boolean;
  transcript: unknown;
  provider: string;
  model: string;
}): Promise<void> {
  await gqlWrite(
    `mutation ServerUpsertSingleTranscript(
      $meetingId: UUID!
      $orgId: UUID!
      $language: String!
      $isPrimary: Boolean!
      $transcript: Any!
      $provider: String!
      $model: String!
    ) {
      meetingTranscript_upsert(
        data: {
          meetingId: $meetingId
          organizationId: $orgId
          language: $language
          isPrimary: $isPrimary
          transcript: $transcript
          provider: $provider
          model: $model
          updatedAt_expr: "request.time"
        }
      )
    }`,
    {
      meetingId: opts.meetingId,
      orgId: opts.organizationId,
      language: opts.language,
      isPrimary: opts.isPrimary,
      transcript: opts.transcript,
      provider: opts.provider,
      model: opts.model,
    },
  );
}

/**
 * Stage 1: pre-flight decision (`gemini-decision-1`) -> single primary language ASR ->
 * immediate Insights analysis -> atomic DB save -> return full report immediately.
 * Stage 2: remaining requested languages run in parallel inside Next.js `after()` + archive sync.
 */
export async function transcribeMeeting(
  ctx: AuthContext,
  organizationId: string,
  meetingId: string,
  input: z.infer<typeof transcribeMeetingSchema>,
) {
  const [meeting, member, cfg] = await Promise.all([
    getMeetingDetail(ctx, organizationId, meetingId),
    requireOrgMembership(ctx, organizationId),
    resolveServerAiConfigForUser(ctx.uid, { organizationId }),
  ]);
  if (!member.permissions.includes('meetings.record') && meeting.createdBy !== ctx.uid) {
    throw new ApiError(403, 'FORBIDDEN', 'Missing meetings.record permission.');
  }
  const existingTranscript = meeting.transcript as TranscriptData | null;

  // Fast path: translate missing languages from stored primary transcript without touching audio.
  if (input.onlyMissing && existingTranscript?.segments?.length) {
    const existingKeys = new Set(
      Object.keys((meeting.transcripts ?? {}) as Record<string, unknown>).map((k) => normalizeLanguageKey(k)),
    );
    const primaryKey = normalizeLanguageKey(existingTranscript.language || meeting.language || 'en');
    const missing = Array.from(new Set(input.languages)).filter(
      (l) => l !== primaryKey && !existingKeys.has(l),
    );
    if (!missing.length) return meeting;

    const startedAt = new Date().toISOString();
    await upsertSingleTranscriptRow({
      meetingId,
      organizationId,
      language: primaryKey,
      isPrimary: true,
      transcript: attachBgMeta(existingTranscript as unknown as Record<string, unknown>, {
        pendingLanguages: missing,
        startedAt,
      }),
      provider: cfg.provider,
      model: meeting.transcriptionModel || cfg.transcriptionModel,
    });

    scheduleNonBlocking(() =>
      runBackgroundTranslations({
        primaryLanguage: primaryKey,
        primaryTranscript: existingTranscript,
        targets: missing,
        convertLanguage: (segments, target) =>
          convertTranscriptLanguageServer({ cfg, segments, targetLanguage: target }),
        upsertLanguageRow: (langKey, translated) =>
          upsertSingleTranscriptRow({
            meetingId,
            organizationId,
            language: langKey,
            isPrimary: false,
            transcript: translated,
            provider: cfg.provider,
            model: GEMINI_FAST_MODEL,
          }),
        updatePrimaryBgMeta: (meta) =>
          upsertSingleTranscriptRow({
            meetingId,
            organizationId,
            language: primaryKey,
            isPrimary: true,
            transcript: attachBgMeta(existingTranscript as unknown as Record<string, unknown>, meta),
            provider: cfg.provider,
            model: meeting.transcriptionModel || cfg.transcriptionModel,
          }),
        syncArchive: () => syncMeetingArchive(organizationId, meetingId),
        onLanguageCompleted: () =>
          publishRealtimeSignal({
            organizationId,
            channels: ['meetings'],
            entityType: 'meeting',
            entityId: meetingId,
            projectId: meeting.projectId,
            actorUid: ctx.uid,
            source: 'server',
          }),
        onBackgroundSettled: () =>
          publishRealtimeSignal({
            organizationId,
            channels: ['meetings'],
            entityType: 'meeting',
            entityId: meetingId,
            projectId: meeting.projectId,
            actorUid: ctx.uid,
            source: 'server',
          }),
      }),
    );
    scheduleRealtimeSignal({
      organizationId,
      channels: ['meetings'],
      entityType: 'meeting',
      entityId: meetingId,
      projectId: meeting.projectId,
      actorUid: ctx.uid,
      source: 'server',
    });
    return getMeetingDetail(ctx, organizationId, meetingId);
  }

  if (!meeting.audioStoragePath) {
    throw new ApiError(400, 'BAD_REQUEST', 'This session has no uploaded audio yet. Upload the recording first.');
  }
  if (!isOrgMeetingAudioPath(meeting.audioStoragePath, organizationId, meetingId)) {
    throw new ApiError(400, 'BAD_REQUEST', 'Recording path does not belong to this session.');
  }

  const audioStoragePath = meeting.audioStoragePath;
  const requestedPrimary = (input.language ?? meeting.language ?? 'auto') as MeetingLanguage;
  const requestedExtras = (input.languages ?? []) as Array<'en' | 'hi' | 'hinglish'>;

  // Long recordings (> 12 min) run as a chunked background job with live progress.
  const longDuration = await longAudioDuration(meeting);
  if (longDuration) {
    await startChunkedJob({
      ctx,
      meeting,
      durationSec: longDuration,
      language: requestedPrimary,
      extras: requestedExtras,
      analyze: input.analyze,
    });
    scheduleRealtimeSignal({
      organizationId,
      channels: ['meetings'],
      entityType: 'meeting',
      entityId: meetingId,
      projectId: meeting.projectId,
      actorUid: ctx.uid,
      source: 'server',
    });
    return getMeetingDetail(ctx, organizationId, meetingId);
  }

  const runWork = async () => {
    startStageRun({
      pipeline: 'meeting',
      entityId: meetingId,
      firstStageId: 'fetch_audio',
      headline: 'Fetching meeting audio & project context',
      detail: `Loading "${meeting.title}" recording from secure storage`,
      nextUp: 'Check audio quality & detect spoken language',
    });
    // Update status, download audio, and load project context concurrently.
    const [, { buffer, contentType }, project] = await Promise.all([
      setStatus(meetingId, 'transcribing', '', ctx.uid),
      downloadStorageObject(audioStoragePath),
      input.analyze ? loadProjectContext(organizationId, meeting.projectId) : Promise.resolve(null),
    ]);
    scheduleRealtimeSignal({
      organizationId,
      channels: ['meetings'],
      entityType: 'meeting',
      entityId: meetingId,
      projectId: meeting.projectId,
      actorUid: ctx.uid,
      source: 'server',
    });
    const mimeType = (meeting.audioMimeType || contentType || 'audio/webm').split(';')[0]!.trim() || 'audio/webm';
    const fileName = meeting.audioFileName || 'recording.webm';
    const keys = cfg.geminiKeys?.length ? cfg.geminiKeys : [cfg.apiKey];

    await withPreparedGeminiAudio(
      { keys, audio: { buffer, mimeType, fileName } },
      async (prepared) => {
        const result = await runMeetingLangGraph({
          meetingId,
          geminiKeys: keys,
          model: cfg.analysisModel,
          requestedPrimary,
          requestedExtras,
          shouldAnalyze: input.analyze,
          preFlight: () =>
            decideAudioPreFlight({
              keys: [prepared.key],
              audioUri: prepared.uri,
              audioBase64: prepared.inlineBase64,
              mimeType: prepared.mimeType,
              requestedLanguage: requestedPrimary,
            }),
          transcribePrimary: async (primaryLang) => {
            const tx = await transcribeBufferServer({
              cfg,
              preparedAudio: { uri: prepared.uri, inlineBase64: prepared.inlineBase64, mimeType: prepared.mimeType },
              fileName,
              mimeType: prepared.mimeType,
              language: primaryLang,
              keyOverride: prepared.key,
              attendeesBlock: formatAttendeesForPrompt(parseAttendees(meeting.attendees)),
            });
            return { ...tx, language: primaryLang };
          },
          analyzeTranscript: async (tx, routing) => {
            const useFast = routing.complexity !== 'dense' && tx.fullText.length <= 24_000;
            const modelOverride = useFast ? GEMINI_FAST_MODEL : cfg.analysisModel;
            const thinkingLevel = useFast ? 'minimal' : 'low';
            return analyzeTranscriptServer({
              cfg,
              transcriptText: tx.fullText,
              language: routing.primaryLanguage,
              modelOverride,
              thinkingLevel,
              context: {
                projectName: project?.name || meeting.projectName || undefined,
                projectDescription: project?.description || undefined,
                leadName: meeting.leadName || undefined,
                existingOverview: project?.overview || undefined,
              },
            });
          },
          saveStage1: async ({ primaryLanguage, transcript, analysis, backgroundTargets }) => {
            const startedAt = new Date().toISOString();
            const storedPrimary = attachBgMeta(
              { ...transcript, language: primaryLanguage } as Record<string, unknown>,
              { pendingLanguages: backgroundTargets, startedAt },
            );
            const row = {
              meetingId,
              organizationId,
              language: primaryLanguage,
              isPrimary: true,
              transcript: storedPrimary,
              provider: cfg.provider,
              model: cfg.transcriptionModel,
            };

            if (analysis) {
              const analysisId = randomUUID();
              await gqlWrite(
                `mutation ServerSaveStage1WithAnalysisTx(
                  $id: UUID!
                  $orgId: UUID!
                  $leadId: UUID
                  $projectId: UUID
                  $analysisId: UUID!
                  $title: String!
                  $sourceType: String!
                  $sourceFileName: String!
                  $language: String!
                  $provider: String!
                  $txModel: String!
                  $axModel: String!
                  $rows: [MeetingTranscript_Data!]!
                  $analysis: Any!
                  $summary: String!
                  $uid: String!
                ) @transaction {
                  meetingTranscript_deleteMany(where: { meetingId: { eq: $id } })
                  meetingTranscript_insertMany(data: $rows)
                  aiAnalysis_insert(data: {
                    id: $analysisId
                    organizationId: $orgId
                    leadId: $leadId
                    projectId: $projectId
                    meetingId: $id
                    title: $title
                    sourceType: $sourceType
                    sourceFileName: $sourceFileName
                    language: $language
                    provider: $provider
                    transcriptionModel: $txModel
                    analysisModel: $axModel
                    analysis: $analysis
                    createdByUid: $uid
                  })
                  meeting_update(
                    id: $id
                    data: {
                      status: "completed"
                      summary: $summary
                      errorMessage: ""
                      updatedByUid: $uid
                      updatedAt_expr: "request.time"
                    }
                  )
                }`,
                {
                  id: meetingId,
                  orgId: organizationId,
                  leadId: meeting.leadId,
                  projectId: project ? meeting.projectId : null,
                  analysisId,
                  title: meeting.title,
                  sourceType: meeting.source === 'transcript' ? 'text' : 'recording',
                  sourceFileName: meeting.audioFileName || '',
                  language: primaryLanguage,
                  provider: cfg.provider,
                  txModel: cfg.transcriptionModel,
                  axModel: cfg.analysisModel,
                  rows: [row],
                  analysis,
                  summary: String(analysis.summary ?? '').slice(0, 4000),
                  uid: ctx.uid,
                },
              );
              scheduleNonBlocking(() =>
                recordActivity(organizationId, {
                  action: 'meeting.analyzed',
                  entityType: 'analysis',
                  entityId: analysisId,
                  leadId: meeting.leadId,
                  projectId: meeting.projectId,
                  actorUid: ctx.uid,
                  summary: `${ctx.name} generated the transcript & analysis for "${meeting.title}"`,
                }).catch(() => undefined),
              );
              scheduleNonBlocking(() =>
                generateAsksAfterAnalysis({ organizationId, meetingId, uid: ctx.uid, cfg, transcript }),
              );
            } else {
              await gqlWrite(
                `mutation ServerSaveTranscriptsTx(
                  $id: UUID!
                  $rows: [MeetingTranscript_Data!]!
                  $uid: String!
                ) @transaction {
                  meetingTranscript_deleteMany(where: { meetingId: { eq: $id } })
                  meetingTranscript_insertMany(data: $rows)
                  meeting_update(
                    id: $id
                    data: {
                      status: "transcribed"
                      errorMessage: ""
                      updatedByUid: $uid
                      updatedAt_expr: "request.time"
                    }
                  )
                }`,
                { id: meetingId, rows: [row], uid: ctx.uid },
              );
              scheduleNonBlocking(() =>
                recordActivity(organizationId, {
                  action: 'meeting.transcribed',
                  entityType: 'meeting',
                  entityId: meetingId,
                  leadId: meeting.leadId,
                  projectId: meeting.projectId,
                  actorUid: ctx.uid,
                  summary: `${ctx.name} generated the transcript for "${meeting.title}"`,
                }).catch(() => undefined),
              );
            }
          },
        });

        if (result.backgroundTargets.length) {
          const scheduleBg = input.async
            ? (task: () => Promise<void>) => {
                void task();
              }
            : scheduleNonBlocking;
          const { primaryLanguage, transcript, backgroundTargets } = result;
          scheduleBg(() =>
            runBackgroundTranslations({
              primaryLanguage,
              primaryTranscript: transcript,
              targets: backgroundTargets,
              convertLanguage: (segments, target) =>
                convertTranscriptLanguageServer({ cfg, segments, targetLanguage: target }),
              upsertLanguageRow: (langKey, translated) =>
                upsertSingleTranscriptRow({
                  meetingId,
                  organizationId,
                  language: langKey,
                  isPrimary: false,
                  transcript: translated,
                  provider: cfg.provider,
                  model: GEMINI_FAST_MODEL,
                }),
              updatePrimaryBgMeta: (meta) =>
                upsertSingleTranscriptRow({
                  meetingId,
                  organizationId,
                  language: primaryLanguage,
                  isPrimary: true,
                  transcript: attachBgMeta(
                    { ...transcript, language: primaryLanguage } as Record<string, unknown>,
                    meta,
                  ),
                  provider: cfg.provider,
                  model: cfg.transcriptionModel,
                }),
              syncArchive: () => syncMeetingArchive(organizationId, meetingId),
              onLanguageCompleted: () =>
                publishRealtimeSignal({
                  organizationId,
                  channels: ['meetings'],
                  entityType: 'meeting',
                  entityId: meetingId,
                  projectId: meeting.projectId,
                    actorUid: ctx.uid,
                    source: 'server',
                  }),
                onBackgroundSettled: () =>
                  publishRealtimeSignal({
                    organizationId,
                    channels: ['meetings'],
                    entityType: 'meeting',
                    entityId: meetingId,
                    projectId: meeting.projectId,
                    actorUid: ctx.uid,
                    source: 'server',
                  }),
              }),
          );
        }
      },
    );
  };

  if (input.async) {
    scheduleNonBlocking(async () => {
      try {
        await runWork();
      } catch (err) {
        await setStatus(meetingId, meeting.transcript ? meeting.status : 'failed', errMsg(err), ctx.uid).catch(
          () => undefined,
        );
        await publishRealtimeSignal({
          organizationId,
          channels: ['meetings', 'dashboard'],
          entityType: 'meeting',
          entityId: meetingId,
          projectId: meeting.projectId,
          actorUid: ctx.uid,
          source: 'server',
        });
      }
    });
    return getMeetingDetail(ctx, organizationId, meetingId);
  }

  try {
    await runWork();
  } catch (err) {
    await setStatus(meetingId, meeting.transcript ? meeting.status : 'failed', errMsg(err), ctx.uid).catch(() => undefined);
    scheduleRealtimeSignal({
      organizationId,
      channels: ['meetings', 'dashboard'],
      entityType: 'meeting',
      entityId: meetingId,
      projectId: meeting.projectId,
      actorUid: ctx.uid,
      source: 'server',
    });
    throw err;
  }

  return getMeetingDetail(ctx, organizationId, meetingId);
}

/** (Re)generate the meeting analysis from its transcript and save it as an AiAnalysis. */
export async function analyzeMeeting(
  ctx: AuthContext,
  organizationId: string,
  meetingId: string,
  input: z.infer<typeof analyzeMeetingSchema>,
) {
  const [meeting, member, cfg] = await Promise.all([
    getMeetingDetail(ctx, organizationId, meetingId),
    requireOrgMembership(ctx, organizationId),
    resolveServerAiConfigForUser(ctx.uid, { organizationId }),
  ]);
  if (!member.permissions.includes('meetings.record') && meeting.createdBy !== ctx.uid) {
    throw new ApiError(403, 'FORBIDDEN', 'Missing meetings.record permission.');
  }
  const transcript = meeting.transcript as TranscriptData | null;
  if (!transcript?.fullText?.trim()) {
    throw new ApiError(400, 'BAD_REQUEST', 'Generate the transcript first.');
  }
  const language = (input.language ?? meeting.language ?? 'auto') as MeetingLanguage;

  try {
    const [, project] = await Promise.all([
      setStatus(meetingId, 'analyzing', '', ctx.uid),
      loadProjectContext(organizationId, meeting.projectId),
    ]);
    const keys = cfg.geminiKeys?.length ? cfg.geminiKeys : [cfg.apiKey];
    const routing = await decideTranscriptRouting({
      keys,
      transcriptText: transcript.fullText,
      requestedLanguage: language,
    });
    const useFast = routing.useFastModel || (routing.complexity !== 'dense' && transcript.fullText.length <= 24_000);
    const modelOverride = useFast ? GEMINI_FAST_MODEL : cfg.analysisModel;
    const analysis = await analyzeTranscriptServer({
      cfg,
      transcriptText: transcript.fullText,
      language: routing.detectedLanguage,
      modelOverride,
      thinkingLevel: useFast ? 'minimal' : routing.thinkingLevel,
      context: {
        projectName: project?.name || meeting.projectName || undefined,
        projectDescription: project?.description || undefined,
        leadName: meeting.leadName || undefined,
        existingOverview: project?.overview || undefined,
      },
    });

    const analysisId = randomUUID();
    await gqlWrite(
      `mutation ServerSaveMeetingAnalysisTx(
        $analysisId: UUID!
        $orgId: UUID!
        $leadId: UUID
        $projectId: UUID
        $meetingId: UUID!
        $title: String!
        $sourceType: String!
        $sourceFileName: String!
        $language: String!
        $provider: String!
        $txModel: String
        $axModel: String!
        $analysis: Any!
        $summary: String!
        $uid: String!
      ) @transaction {
        aiAnalysis_insert(data: {
          id: $analysisId
          organizationId: $orgId
          leadId: $leadId
          projectId: $projectId
          meetingId: $meetingId
          title: $title
          sourceType: $sourceType
          sourceFileName: $sourceFileName
          language: $language
          provider: $provider
          transcriptionModel: $txModel
          analysisModel: $axModel
          analysis: $analysis
          createdByUid: $uid
        })
        meeting_update(id: $meetingId, data: {
          summary: $summary
          status: "completed"
          errorMessage: ""
          updatedByUid: $uid
          updatedAt_expr: "request.time"
        })
      }`,
      {
        analysisId,
        orgId: organizationId,
        leadId: meeting.leadId,
        projectId: project ? meeting.projectId : null,
        meetingId,
        title: meeting.title,
        sourceType: meeting.source === 'transcript' ? 'text' : 'recording',
        sourceFileName: meeting.audioFileName || '',
        language: routing.detectedLanguage,
        provider: cfg.provider,
        txModel: meeting.transcriptionModel,
        axModel: modelOverride,
        analysis,
        summary: String(analysis.summary ?? '').slice(0, 4000),
        uid: ctx.uid,
      },
    );

    await recordActivity(organizationId, {
      action: 'meeting.analyzed',
      entityType: 'analysis',
      entityId: analysisId,
      leadId: meeting.leadId,
      projectId: meeting.projectId,
      actorUid: ctx.uid,
      summary: `${ctx.name} generated the analysis for "${meeting.title}"`,
    });
    scheduleNonBlocking(() => syncMeetingArchive(organizationId, meetingId));
    scheduleNonBlocking(() =>
      generateAsksAfterAnalysis({ organizationId, meetingId, uid: ctx.uid, cfg, transcript }),
    );
  } catch (err) {
    await setStatus(meetingId, 'transcribed', errMsg(err), ctx.uid).catch(() => undefined);
    throw err;
  }
  return getMeetingDetail(ctx, organizationId, meetingId);
}

/** Send a session's analysis to project members (in-app + email when configured). */
export async function sendMeetingAnalysis(
  ctx: AuthContext,
  organizationId: string,
  meetingId: string,
  input: z.infer<typeof sendAnalysisSchema>,
) {
  await requireOrgPermission(ctx, organizationId, 'meetings.view');
  const meeting = await getMeetingDetail(ctx, organizationId, meetingId);
  const analysis = meeting.analysis as Record<string, unknown> | null;
  if (!analysis) throw new ApiError(400, 'BAD_REQUEST', 'This session has no analysis yet.');

  let team: string[] = [meeting.createdBy].filter(Boolean);
  if (meeting.projectId) {
    const res = await gqlRead<{
      project: {
        organizationId: string;
        createdByUid: string | null;
        projectMembers_on_project: Array<{ userUid: string }>;
      } | null;
    }>(
      `query ServerSendAnalysisProject($id: UUID!) {
        project(id: $id) {
          organizationId
          createdByUid
          projectMembers_on_project { userUid }
        }
      }`,
      { id: meeting.projectId },
    );
    if (res.project?.organizationId === organizationId) {
      const uids = (res.project.projectMembers_on_project ?? []).map((m) => m.userUid).filter(Boolean);
      team = Array.from(
        new Set([
          ...uids,
          ...(res.project.createdByUid ? [res.project.createdByUid] : []),
          ...(meeting.createdBy ? [meeting.createdBy] : []),
        ]),
      );
    }
  }
  const recipients = await resolveProjectRecipients(organizationId, team, input);
  const body = renderAnalysisText(analysis, { meetingTitle: meeting.title, projectName: meeting.projectName });
  const text = `${input.message ? `${input.message}\n— ${ctx.name}\n\n` : ''}${body}`;
  const delivery = await deliverToRecipients({
    organizationId,
    projectId: meeting.projectId,
    entityType: 'analysis',
    entityId: meetingId,
    subject: `[Resiliencesoft Briefly AI] Meeting analysis: ${meeting.title}`,
    text,
    html: textToHtml(text, 'RESILIENCESOFT BRIEFLY AI · MEETING ANALYSIS'),
    recipients,
    sender: { uid: ctx.uid, name: ctx.name, email: ctx.email },
  });
  await recordActivity(organizationId, {
    action: 'analysis.sent',
    entityType: 'analysis',
    entityId: meeting.analysisId ?? meetingId,
    projectId: meeting.projectId,
    actorUid: ctx.uid,
    summary: `${ctx.name} sent the analysis of "${meeting.title}" to ${recipients.length} member(s)`,
  });
  return delivery;
}

function errMsg(err: unknown): string {
  return (err instanceof Error ? err.message : 'AI processing failed.').slice(0, 1500);
}

async function setStatus(meetingId: string, status: string, errorMessage: string, uid: string) {
  await gqlWrite(
    `mutation ServerSetMeetingStatus($id: UUID!, $status: String!, $msg: String!, $uid: String!) {
      meeting_update(id: $id, data: { status: $status, errorMessage: $msg, updatedByUid: $uid, updatedAt_expr: "request.time" })
    }`,
    { id: meetingId, status, msg: errorMessage, uid },
  );
}
