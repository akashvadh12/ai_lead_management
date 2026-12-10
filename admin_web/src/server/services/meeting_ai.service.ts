import 'server-only';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { AuthContext } from '../auth/context.ts';
import { requireOrgMembership, requireOrgPermission } from '../authorization/tenant.ts';
import { gqlRead, gqlWrite } from '../firebase/admin.ts';
import { ApiError } from '../http/errors.ts';
import {
  analyzeTranscriptServer,
  convertTranscriptLanguageServer,
  transcribeBufferServer,
} from '../ai/provider.ts';
import { downloadStorageObject } from '../storage/gcs.ts';
import { syncMeetingArchive } from '../storage/archive.ts';
import { isOrgMeetingAudioPath } from '../storage/policy.ts';
import type { MeetingLanguage, TranscriptData } from '../../lib/ai/types.ts';
import { renderAnalysisText, textToHtml } from '../../lib/plans/render.ts';
import { recordActivity } from './activity.service.ts';
import { resolveServerAiConfigForUser } from './ai.service.ts';
import { deliverToRecipients, resolveProjectRecipients } from './delivery.service.ts';
import { getMeetingDetail } from './meeting.service.ts';

const lang = z.enum(['auto', 'en', 'hi', 'hinglish']);

export const transcribeMeetingSchema = z.object({
  /** Primary transcription language hint. */
  language: lang.optional(),
  /** Extra transcript languages to produce (translated from the primary transcript). */
  languages: z.array(z.enum(['en', 'hi', 'hinglish'])).max(3).optional().default([]),
  /** Also run the analysis right after transcription. */
  analyze: z.boolean().optional().default(false),
});

export const analyzeMeetingSchema = z.object({
  language: lang.optional(),
});

export const sendAnalysisSchema = z.object({
  recipientUids: z.array(z.string().min(1)).max(100).optional(),
  emails: z.array(z.string().trim().max(200)).max(50).optional(),
  message: z.string().trim().max(2000).optional().default(''),
});

async function assertCanProcess(ctx: AuthContext, organizationId: string, createdBy: string) {
  const member = await requireOrgMembership(ctx, organizationId);
  if (!member.permissions.includes('meetings.record') && createdBy !== ctx.uid) {
    throw new ApiError(403, 'FORBIDDEN', 'Missing meetings.record permission.');
  }
}

/** Download the session audio from GCS and (re)generate transcripts. */
export async function transcribeMeeting(
  ctx: AuthContext,
  organizationId: string,
  meetingId: string,
  input: z.infer<typeof transcribeMeetingSchema>,
) {
  const meeting = await getMeetingDetail(ctx, organizationId, meetingId);
  await assertCanProcess(ctx, organizationId, meeting.createdBy);
  if (!meeting.audioStoragePath) {
    throw new ApiError(400, 'BAD_REQUEST', 'This session has no uploaded audio yet. Upload the recording first.');
  }
  if (!isOrgMeetingAudioPath(meeting.audioStoragePath, organizationId, meetingId)) {
    throw new ApiError(400, 'BAD_REQUEST', 'Recording path does not belong to this session.');
  }

  const language = (input.language ?? meeting.language ?? 'auto') as MeetingLanguage;
  await setStatus(meetingId, 'transcribing', '', ctx.uid);
  try {
    const cfg = await resolveServerAiConfigForUser(ctx.uid);
    const { buffer, contentType } = await downloadStorageObject(meeting.audioStoragePath);
    const mimeType = (meeting.audioMimeType || contentType || 'audio/webm').split(';')[0]!.trim();
    const transcript = await transcribeBufferServer({
      cfg,
      audioBuffer: buffer,
      fileName: meeting.audioFileName || 'recording.webm',
      mimeType,
      language,
    });

    const primaryKey = language === 'auto' ? 'en' : language;
    const transcriptRows: Array<{
      meetingId: string;
      organizationId: string;
      language: string;
      isPrimary: boolean;
      transcript: TranscriptData & { language: string };
      provider: string;
      model: string;
    }> = [
      {
        meetingId,
        organizationId,
        language: primaryKey,
        isPrimary: true,
        transcript: { ...transcript, language: primaryKey },
        provider: cfg.provider,
        model: cfg.transcriptionModel,
      },
    ];

    for (const target of input.languages) {
      if (target === primaryKey || !transcript.segments.length) continue;
      const segments = await convertTranscriptLanguageServer({
        cfg,
        segments: transcript.segments,
        targetLanguage: target,
      });
      transcriptRows.push({
        meetingId,
        organizationId,
        language: target,
        isPrimary: false,
        transcript: {
          language: target,
          speakers: transcript.speakers,
          segments,
          fullText: segments.map((s) => `[${s.start}] ${s.speaker}: ${s.text}`).join('\n'),
        },
        provider: cfg.provider,
        model: cfg.transcriptionModel,
      });
    }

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
      {
        id: meetingId,
        rows: transcriptRows,
        uid: ctx.uid,
      },
    );
    await recordActivity(organizationId, {
      action: 'meeting.transcribed',
      entityType: 'meeting',
      entityId: meetingId,
      leadId: meeting.leadId,
      projectId: meeting.projectId,
      actorUid: ctx.uid,
      summary: `${ctx.name} generated the transcript for "${meeting.title}"`,
    });
    await syncMeetingArchive(organizationId, meetingId);
  } catch (err) {
    await setStatus(meetingId, meeting.transcript ? meeting.status : 'failed', errMsg(err), ctx.uid).catch(() => undefined);
    throw err;
  }

  if (input.analyze) return analyzeMeeting(ctx, organizationId, meetingId, { language });
  return getMeetingDetail(ctx, organizationId, meetingId);
}

/** (Re)generate the meeting analysis from its transcript and save it as an AiAnalysis. */
export async function analyzeMeeting(
  ctx: AuthContext,
  organizationId: string,
  meetingId: string,
  input: z.infer<typeof analyzeMeetingSchema>,
) {
  const meeting = await getMeetingDetail(ctx, organizationId, meetingId);
  await assertCanProcess(ctx, organizationId, meeting.createdBy);
  const transcript = meeting.transcript as TranscriptData | null;
  if (!transcript?.fullText?.trim()) {
    throw new ApiError(400, 'BAD_REQUEST', 'Generate the transcript first.');
  }
  const language = (input.language ?? meeting.language ?? 'auto') as MeetingLanguage;

  let project: { name: string; description: string; overview: string } | null = null;
  if (meeting.projectId) {
    const res = await gqlRead<{
      project: { organizationId: string; name: string; description: string; overview: string } | null;
    }>(
      `query ServerAnalyzeProject($id: UUID!) { project(id: $id) { organizationId name description overview } }`,
      { id: meeting.projectId },
    );
    if (res.project?.organizationId === organizationId) project = res.project;
  }

  await setStatus(meetingId, 'analyzing', '', ctx.uid);
  try {
    const cfg = await resolveServerAiConfigForUser(ctx.uid);
    const analysis = await analyzeTranscriptServer({
      cfg,
      transcriptText: transcript.fullText,
      language,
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
        language,
        provider: cfg.provider,
        txModel: meeting.transcriptionModel,
        axModel: cfg.analysisModel,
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
    await syncMeetingArchive(organizationId, meetingId);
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
    entityId: meeting.analysisId ?? meetingId,
    subject: `[Briefly AI] Meeting analysis: ${meeting.title}`,
    text,
    html: textToHtml(text, 'BRIEFLY AI · MEETING ANALYSIS'),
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
