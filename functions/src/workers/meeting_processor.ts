import { onTaskDispatched } from "firebase-functions/v2/tasks";
import { logActivity } from "../lib/activity";
import { decryptSecret } from "../lib/crypto";
import { gqlRead, gqlWrite } from "../lib/dataconnect";
import { decideAudioPreFlight } from "../lib/decisions";
import { getDefaultBucket } from "../lib/firebase";
import { publishWorkerRealtimeSignal } from "../lib/realtime";
import {
  ANALYSIS_SCHEMA,
  GEMINI_FAST_MODEL,
  TRANSCRIPTION_SCHEMA,
  chunkItems,
  geminiGenerate,
  geminiKeyChain,
  normalizeGeminiModel,
  normalizeLanguageKey,
  withPreparedGeminiAudio,
  type CanonicalMeetingLanguage,
} from "../lib/gemini";
import {
  extractMeetingFolderFromAudioPath,
  isOrgMeetingAudioPath,
  shouldSkipJobExecution,
  stripMarkdownCodeFences,
} from "../lib/job_logic";
import {
  formatAttendeesForPrompt,
  normalizeTranscriptSpeakers,
  parseAttendees,
} from "../lib/speakers";

interface WorkerPayload {
  jobId: string;
  organizationId: string;
  meetingId: string;
  triggeredBy: string;
  language?: string;
  languages?: string[];
  analyze?: boolean;
}

interface SqlJobRow {
  id: string;
  organizationId: string;
  meetingId: string;
  status: string;
  attempts: number;
  startedAt: string | null;
}

interface SqlMeetingRow {
  id: string;
  organizationId: string;
  leadId: string | null;
  lead: { name: string } | null;
  projectId: string | null;
  project: { name: string; description: string; overview: string } | null;
  title: string;
  language: string;
  audioStoragePath: string | null;
  audioFileName: string | null;
  audioMimeType: string | null;
  attendees?: unknown;
  createdBy: { name: string } | null;
  meetingTranscripts_on_meeting: Array<{
    language: string;
    isPrimary: boolean;
    transcript: unknown;
    model: string;
  }>;
  aiAnalyses_on_meeting: Array<{
    transcriptionModel: string | null;
    analysisModel: string;
    createdAt: string;
  }>;
}

interface TranscriptSegment {
  start: string;
  end?: string;
  speaker: string;
  text: string;
}

interface TranscriptPayload {
  language?: string;
  speakers?: string[];
  segments?: TranscriptSegment[];
  fullText: string;
  voiceAnalysis?: unknown;
  speakerMap?: unknown;
}

const DEFAULT_TRANSCRIPTION_MODEL = "gemini-3.5-transcribe";
const DEFAULT_ANALYSIS_MODEL = "gemini-3.8-flash";
const CONVERT_BATCH_SIZE = 60;

function languageInstruction(language: CanonicalMeetingLanguage): string {
  switch (language) {
    case "en":
      return "Write the transcript in English. If anyone speaks Hindi or another language, translate it faithfully into English.";
    case "hi":
      return "Write the whole transcript in Hindi using Devanagari script. Transliterate English words and names into Devanagari; translate any other language into Hindi.";
    case "hinglish":
      return "Write the whole transcript in Hinglish: Hindi and English mixed, in Roman (Latin) script exactly as spoken, keeping English words in English and writing Hindi words in Roman letters.";
  }
}

/**
 * Durable background worker for fast two-stage meeting processing:
 * Stage 1 -> decision pre-flight + 1 primary language + full Insights report -> mark completed immediately.
 * Stage 2 -> remaining languages translated in parallel + archive sync.
 */
export const processMeetingJob = onTaskDispatched(
  {
    retryConfig: { maxAttempts: 3, minBackoffSeconds: 15 },
    rateLimits: { maxConcurrentDispatches: 5 },
    memory: "1GiB",
    timeoutSeconds: 540,
  },
  async (req) => {
    const payload = (req.data ?? {}) as WorkerPayload;
    if (!payload.jobId || !payload.meetingId || !payload.organizationId) return;

    const jobRes = await gqlRead<{
      meetingProcessingJob: SqlJobRow | null;
      meeting: SqlMeetingRow | null;
      userProfile: { aiTranscriptionModel: string; aiAnalysisModel: string } | null;
      userSecretKeys: Array<{
        provider: string;
        encryptedKey: string;
        iv: string;
        salt: string;
        authTag: string;
        keyVersion: number;
      }>;
    }>(
      `query WorkerLoadJob($jobId: UUID!, $meetingId: UUID!, $uid: String!) {
        meetingProcessingJob(id: $jobId) {
          id organizationId meetingId status attempts startedAt
        }
        meeting(id: $meetingId) {
          id organizationId
          leadId lead { name }
          projectId project { name description overview }
          title language
          audioStoragePath audioFileName audioMimeType
          attendees
          createdBy { name }
          meetingTranscripts_on_meeting { language isPrimary transcript model }
          aiAnalyses_on_meeting { transcriptionModel analysisModel createdAt }
        }
        userProfile(key: { uid: $uid }) {
          aiTranscriptionModel aiAnalysisModel
        }
        userSecretKeys(where: { userUid: { eq: $uid } }) {
          provider encryptedKey iv salt authTag keyVersion
        }
      }`,
      { jobId: payload.jobId, meetingId: payload.meetingId, uid: payload.triggeredBy },
    );

    const job = jobRes.meetingProcessingJob;
    const meeting = jobRes.meeting;
    if (!job || !meeting || meeting.organizationId !== payload.organizationId) return;
    if (shouldSkipJobExecution(job.status, job.startedAt)) return;

    await gqlWrite(
      `mutation WorkerMarkRunning($id: UUID!, $attempts: Int!, $startedAt: Timestamp!, $meetingId: UUID!) @transaction {
        meetingProcessingJob_update(
          id: $id
          data: { status: "processing", attempts: $attempts, errorMessage: "", startedAt: $startedAt, updatedAt_expr: "request.time" }
        )
        meeting_update(id: $meetingId, data: { status: "transcribing", errorMessage: "", updatedAt_expr: "request.time" })
      }`,
      {
        id: job.id,
        attempts: (job.attempts ?? 0) + 1,
        startedAt: new Date().toISOString(),
        meetingId: meeting.id,
      },
    );
    await publishWorkerRealtimeSignal({
      organizationId: meeting.organizationId,
      channels: ["meetings"],
      entityType: "meeting",
      entityId: meeting.id,
      projectId: meeting.projectId,
      actorUid: payload.triggeredBy,
    });

    try {
      const provider = "gemini";
      const secretRow = (jobRes.userSecretKeys ?? []).find((s) => s.provider === "gemini");
      const geminiKeys = geminiKeyChain(secretRow ? decryptSecret(secretRow, payload.triggeredBy) : "");
      if (!geminiKeys.length) {
        throw new Error("No Gemini API key is configured for this account.");
      }

      const existingTranscriptRow =
        meeting.meetingTranscripts_on_meeting.find((t) => t.isPrimary) ??
        meeting.meetingTranscripts_on_meeting[0] ??
        null;
      const latestAnalysis =
        [...(meeting.aiAnalyses_on_meeting ?? [])].sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
        )[0] ?? null;

      const txModel = normalizeGeminiModel(
        latestAnalysis?.transcriptionModel ||
          existingTranscriptRow?.model ||
          jobRes.userProfile?.aiTranscriptionModel ||
          DEFAULT_TRANSCRIPTION_MODEL,
      );
      const axModel = normalizeGeminiModel(
        latestAnalysis?.analysisModel ||
          jobRes.userProfile?.aiAnalysisModel ||
          DEFAULT_ANALYSIS_MODEL,
      );

      let transcriptObj: TranscriptPayload =
        existingTranscriptRow?.transcript && typeof existingTranscriptRow.transcript === "object"
          ? (existingTranscriptRow.transcript as TranscriptPayload)
          : { language: meeting.language, speakers: [], segments: [], fullText: "" };

      const requestedRaw = (payload.language ?? meeting.language ?? "auto").trim().toLowerCase();
      const requestedPrimary: "auto" | CanonicalMeetingLanguage =
        requestedRaw === "auto" ? "auto" : normalizeLanguageKey(requestedRaw);
      const requestedExtras = Array.from(
        new Set((payload.languages ?? ["en", "hi", "hinglish"]).filter((l) => l !== "auto").map(normalizeLanguageKey)),
      );

      let primaryLang: CanonicalMeetingLanguage =
        requestedPrimary === "auto"
          ? normalizeLanguageKey(transcriptObj.language || "en")
          : requestedPrimary;
      let complexity: "light" | "standard" | "dense" = "standard";
      let hasSpeech = true;

      if (meeting.audioStoragePath) {
        if (!isOrgMeetingAudioPath(meeting.audioStoragePath, meeting.organizationId, meeting.id)) {
          throw new Error("Recording path does not belong to this meeting.");
        }
        const [audioBytes] = await getDefaultBucket().file(meeting.audioStoragePath).download();
        const mimeType = (meeting.audioMimeType || "audio/webm").split(";")[0]!;
        const fileName = meeting.audioFileName || "recording.webm";

        const audioResult = await withPreparedGeminiAudio(
          { keys: geminiKeys, audio: { buffer: audioBytes, mimeType, fileName } },
          async (prepared) => {
            const pre = await decideAudioPreFlight({
              keys: [prepared.key],
              audioUri: prepared.uri,
              audioBase64: prepared.inlineBase64,
              mimeType: prepared.mimeType,
              requestedLanguage: requestedPrimary,
            });
            const resolvedLang = requestedPrimary === "auto" ? pre.spokenLanguage : requestedPrimary;

            if (!pre.hasSpeech) {
              return {
                hasSpeech: false,
                complexity: pre.complexity,
                primaryLang: resolvedLang,
                transcriptObj: { language: resolvedLang, speakers: [], segments: [], fullText: "No speech detected." } as TranscriptPayload,
              };
            }

            const attendeesBlock = formatAttendeesForPrompt(parseAttendees(meeting.attendees));
            const tx = await geminiGenerate({
              keys: [prepared.key, ...geminiKeys.filter((k) => k !== prepared.key)],
              model: txModel,
              system:
                `You are a professional meeting transcriber for a software and digital agency. ${languageInstruction(resolvedLang)} Label speakers (Speaker 1, Speaker 2 or names when stated) with mm:ss timestamps and include voiceAnalysis.` +
                (attendeesBlock ? `\n${attendeesBlock}` : ""),
              prompt: `Transcribe this meeting recording in ${resolvedLang}.`,
              preparedAudio: { uri: prepared.uri, inlineBase64: prepared.inlineBase64, mimeType: prepared.mimeType },
              responseSchema: TRANSCRIPTION_SCHEMA,
              thinkingLevel: "minimal",
              temperature: 0,
            });
            const parsed = JSON.parse(stripMarkdownCodeFences(tx.text)) as TranscriptPayload;
            const segments = Array.isArray(parsed.segments) ? parsed.segments : [];
            const normalized = normalizeTranscriptSpeakers({
              segments,
              speakers: parsed.speakers ?? [],
            });
            const fullText = normalized.segments
              .map((s) => `[${(s as TranscriptSegment).start ?? ""}] ${s.speaker}: ${(s as TranscriptSegment).text ?? ""}`)
              .join("\n");
            return {
              hasSpeech: true,
              complexity: pre.complexity,
              primaryLang: resolvedLang,
              transcriptObj: {
                ...parsed,
                language: resolvedLang,
                segments: normalized.segments as TranscriptSegment[],
                speakers: normalized.speakers,
                speakerMap: normalized.speakerMap,
                fullText: fullText || "No speech detected.",
              } as TranscriptPayload,
            };
          },
        );
        hasSpeech = audioResult.hasSpeech;
        complexity = audioResult.complexity;
        primaryLang = audioResult.primaryLang;
        transcriptObj = audioResult.transcriptObj;
      }

      const backgroundTargets: CanonicalMeetingLanguage[] =
        hasSpeech && (transcriptObj.segments?.length ?? 0) > 0
          ? requestedExtras.filter((l) => l !== primaryLang)
          : [];

      const routedAnalysisModel = complexity === "light" ? GEMINI_FAST_MODEL : axModel;
      const analysisObj = hasSpeech
        ? (JSON.parse(
            stripMarkdownCodeFences(
              (
                await geminiGenerate({
                  keys: geminiKeys,
                  model: routedAnalysisModel,
                  system:
                    "You are a software agency meeting intelligence analyst. Write all output in clear English. Reply ONLY with valid JSON containing keys: title, summary, keyPoints, sentiment, projectOverview, clientObjectives, requirements, designPreferences, technologyStack, integrations, budget, timeline, deliverables, decisions, actionItems, pendingQuestions, risks, dependencies, scopeChanges.",
                  prompt: [
                    `Project: ${meeting.project?.name || "General"}`,
                    meeting.project?.description ? `Project description: ${meeting.project.description}` : "",
                    meeting.project?.overview ? `Existing overview:\n${meeting.project.overview}` : "",
                    `Client: ${meeting.lead?.name || "N/A"}`,
                    `Transcript:\n${transcriptObj.fullText}`,
                  ]
                    .filter(Boolean)
                    .join("\n"),
                  responseSchema: ANALYSIS_SCHEMA,
                  thinkingLevel: complexity === "light" ? "minimal" : "low",
                })
              ).text,
            ),
          ) as { summary?: string })
        : {
            title: "Recording (No Speech Detected)",
            summary: "No intelligible human speech was detected in this recording.",
            keyPoints: [],
            sentiment: { overall: "neutral", notes: "No speech detected." },
            requirements: [],
            decisions: [],
            actionItems: [],
            pendingQuestions: [],
          };

      const startedAt = new Date().toISOString();
      const primaryTranscriptWithBg =
        backgroundTargets.length > 0
          ? { ...transcriptObj, _bg: { pendingLanguages: backgroundTargets, startedAt } }
          : transcriptObj;

      // Stage 1 commit: UI immediately unlocks full Insights report + primary transcript.
      await gqlWrite(
        `mutation WorkerFinishSuccessTx(
          $jobId: UUID!
          $orgId: UUID!
          $leadId: UUID
          $projectId: UUID
          $meetingId: UUID!
          $title: String!
          $sourceFileName: String!
          $language: String!
          $transcriptLanguage: String!
          $provider: String!
          $txModel: String!
          $axModel: String!
          $transcript: Any!
          $analysis: Any!
          $summary: String!
          $actorUid: String!
          $completedAt: Timestamp!
        ) @transaction {
          meetingTranscript_upsert(
            data: {
              meetingId: $meetingId
              organizationId: $orgId
              language: $transcriptLanguage
              isPrimary: true
              transcript: $transcript
              provider: $provider
              model: $txModel
              updatedAt_expr: "request.time"
            }
          )
          aiAnalysis_insert(
            data: {
              organizationId: $orgId
              leadId: $leadId
              projectId: $projectId
              meetingId: $meetingId
              title: $title
              sourceType: "recording"
              sourceFileName: $sourceFileName
              language: $language
              provider: $provider
              transcriptionModel: $txModel
              analysisModel: $axModel
              transcript: $transcript
              analysis: $analysis
              createdByUid: $actorUid
            }
          )
          meeting_update(
            id: $meetingId
            data: {
              status: "completed"
              summary: $summary
              errorMessage: ""
              updatedByUid: $actorUid
              updatedAt_expr: "request.time"
            }
          )
          meetingProcessingJob_update(
            id: $jobId
            data: {
              status: "completed"
              errorMessage: ""
              completedAt: $completedAt
              updatedAt_expr: "request.time"
            }
          )
        }`,
        {
          jobId: job.id,
          orgId: meeting.organizationId,
          leadId: meeting.leadId,
          projectId: meeting.projectId,
          meetingId: meeting.id,
          title: meeting.title,
          sourceFileName: meeting.audioFileName || "",
          language: primaryLang,
          transcriptLanguage: primaryLang,
          provider,
          txModel,
          axModel: routedAnalysisModel,
          transcript: primaryTranscriptWithBg,
          analysis: analysisObj,
          summary: String(analysisObj.summary || "").slice(0, 4000),
          actorUid: payload.triggeredBy,
          completedAt: new Date().toISOString(),
        },
      );

      await logActivity(meeting.organizationId, {
        action: "meeting.processed",
        entityType: "meeting",
        entityId: meeting.id,
        leadId: meeting.leadId,
        projectId: meeting.projectId,
        actorUid: payload.triggeredBy,
        summary: `Completed AI transcription & analysis for "${meeting.title}"`,
      });
      await publishWorkerRealtimeSignal({
        organizationId: meeting.organizationId,
        channels: ["meetings", "analyses", "projects", "activity", "dashboard"],
        entityType: "meeting",
        entityId: meeting.id,
        projectId: meeting.projectId,
        actorUid: payload.triggeredBy,
      });

      // Stage 2: translate remaining languages in parallel without blocking Stage 1 availability.
      const translationRows: Array<{ language: CanonicalMeetingLanguage; transcript: TranscriptPayload }> = [];
      if (backgroundTargets.length > 0 && transcriptObj.segments?.length) {
        const errors: Record<string, string> = {};
        const segmentSchema = {
          type: "OBJECT",
          properties: {
            segments: {
              type: "ARRAY",
              items: {
                type: "OBJECT",
                properties: { i: { type: "INTEGER" }, text: { type: "STRING" } },
                required: ["i", "text"],
              },
            },
          },
          required: ["segments"],
        };

        await Promise.allSettled(
          backgroundTargets.map(async (target) => {
            try {
              const batches = chunkItems(
                transcriptObj.segments!.map((s, i) => ({ i, text: s.text })),
                CONVERT_BATCH_SIZE,
              );
              const convertedMaps = await Promise.all(
                batches.map(async (batch) => {
                  const res = await geminiGenerate({
                    keys: geminiKeys,
                    model: GEMINI_FAST_MODEL,
                    system: `Convert meeting transcript segments. ${languageInstruction(target)} Keep meaning, names, numbers, and tech terms. Reply ONLY with JSON {"segments":[{"i":index,"text":"..."}]}.`,
                    prompt: JSON.stringify(batch),
                    responseSchema: segmentSchema,
                    thinkingLevel: "minimal",
                    temperature: 0.1,
                  });
                  const parsed = JSON.parse(stripMarkdownCodeFences(res.text)) as {
                    segments?: Array<{ i: number; text: string }>;
                  };
                  return parsed.segments ?? [];
                }),
              );
              const textMap = new Map<number, string>();
              for (const list of convertedMaps) {
                for (const item of list) textMap.set(item.i, item.text);
              }
              const nextSegments = transcriptObj.segments!.map((s, i) => ({
                ...s,
                text: textMap.get(i) ?? s.text,
              }));
              const translatedPayload: TranscriptPayload = {
                language: target,
                speakers: transcriptObj.speakers,
                segments: nextSegments,
                fullText: nextSegments.map((s) => `[${s.start}] ${s.speaker}: ${s.text}`).join("\n"),
              };
              translationRows.push({ language: target, transcript: translatedPayload });
              await gqlWrite(
                `mutation WorkerUpsertExtraTranscript(
                  $meetingId: UUID!
                  $orgId: UUID!
                  $language: String!
                  $transcript: Any!
                  $provider: String!
                  $model: String!
                ) {
                  meetingTranscript_upsert(
                    data: {
                      meetingId: $meetingId
                      organizationId: $orgId
                      language: $language
                      isPrimary: false
                      transcript: $transcript
                      provider: $provider
                      model: $model
                      updatedAt_expr: "request.time"
                    }
                  )
                }`,
                {
                  meetingId: meeting.id,
                  orgId: meeting.organizationId,
                  language: target,
                  transcript: translatedPayload,
                  provider,
                  model: GEMINI_FAST_MODEL,
                },
              );
              await publishWorkerRealtimeSignal({
                organizationId: meeting.organizationId,
                channels: ["meetings"],
                entityType: "meeting",
                entityId: meeting.id,
                projectId: meeting.projectId,
                actorUid: payload.triggeredBy,
              });
            } catch (err) {
              errors[target] = err instanceof Error ? err.message.slice(0, 300) : "Translation failed.";
            }
          }),
        );

        const cleanedPrimary = Object.keys(errors).length
          ? { ...transcriptObj, _bg: { pendingLanguages: [], errors, startedAt } }
          : transcriptObj;
        await gqlWrite(
          `mutation WorkerClearBgMeta(
            $meetingId: UUID!
            $orgId: UUID!
            $language: String!
            $transcript: Any!
            $provider: String!
            $model: String!
          ) {
            meetingTranscript_upsert(
              data: {
                meetingId: $meetingId
                organizationId: $orgId
                language: $language
                isPrimary: true
                transcript: $transcript
                provider: $provider
                model: $model
                updatedAt_expr: "request.time"
              }
            )
          }`,
          {
            meetingId: meeting.id,
            orgId: meeting.organizationId,
            language: primaryLang,
            transcript: cleanedPrimary,
            provider,
            model: txModel,
          },
        ).catch(() => undefined);
        await publishWorkerRealtimeSignal({
          organizationId: meeting.organizationId,
          channels: ["meetings"],
          entityType: "meeting",
          entityId: meeting.id,
          projectId: meeting.projectId,
          actorUid: payload.triggeredBy,
        });
      }

      const meetingFolder = extractMeetingFolderFromAudioPath(meeting.audioStoragePath);
      if (meetingFolder) {
        try {
          const bucket = getDefaultBucket();
          const txText = `${meeting.title} (${primaryLang})\n\n${transcriptObj.fullText}\n`;
          const analysisMd = [
            `# Meeting Analysis — ${meeting.title}`,
            "",
            String(analysisObj.summary || ""),
          ].join("\n");
          const uploads: Array<Promise<unknown>> = [
            bucket.file(`${meetingFolder}/transcript.txt`).save(Buffer.from(txText, "utf8"), {
              resumable: false,
              metadata: { contentType: "text/plain; charset=utf-8" },
            }),
            bucket.file(`${meetingFolder}/transcript.json`).save(
              Buffer.from(
                `${JSON.stringify({ meetingId: meeting.id, language: primaryLang, provider, model: txModel, transcript: transcriptObj }, null, 2)}\n`,
                "utf8",
              ),
              { resumable: false, metadata: { contentType: "application/json; charset=utf-8" } },
            ),
            bucket.file(`${meetingFolder}/analysis.md`).save(Buffer.from(`${analysisMd}\n`, "utf8"), {
              resumable: false,
              metadata: { contentType: "text/markdown; charset=utf-8" },
            }),
            bucket.file(`${meetingFolder}/analysis.json`).save(
              Buffer.from(
                `${JSON.stringify({ meetingId: meeting.id, title: meeting.title, provider, transcriptionModel: txModel, analysisModel: routedAnalysisModel, analysis: analysisObj }, null, 2)}\n`,
                "utf8",
              ),
              { resumable: false, metadata: { contentType: "application/json; charset=utf-8" } },
            ),
          ];
          for (const extra of translationRows) {
            uploads.push(
              bucket.file(`${meetingFolder}/transcript-${extra.language}.txt`).save(
                Buffer.from(`${meeting.title} (${extra.language})\n\n${extra.transcript.fullText}\n`, "utf8"),
                { resumable: false, metadata: { contentType: "text/plain; charset=utf-8" } },
              ),
              bucket.file(`${meetingFolder}/transcript-${extra.language}.json`).save(
                Buffer.from(
                  `${JSON.stringify({ meetingId: meeting.id, language: extra.language, provider, model: GEMINI_FAST_MODEL, transcript: extra.transcript }, null, 2)}\n`,
                  "utf8",
                ),
                { resumable: false, metadata: { contentType: "application/json; charset=utf-8" } },
              ),
            );
          }
          await Promise.all(uploads);
        } catch (archiveErr) {
          console.warn("[meeting-processor] storage archive sync failed:", archiveErr);
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Meeting processing failed.";
      await gqlWrite(
        `mutation WorkerMarkFailed($jobId: UUID!, $meetingId: UUID!, $msg: String!) @transaction {
          meeting_update(id: $meetingId, data: { status: "failed", errorMessage: $msg, updatedAt_expr: "request.time" })
          meetingProcessingJob_update(id: $jobId, data: { status: "failed", errorMessage: $msg, updatedAt_expr: "request.time" })
        }`,
        { jobId: job.id, meetingId: meeting.id, msg: msg.slice(0, 1500) },
      );
      await publishWorkerRealtimeSignal({
        organizationId: meeting.organizationId,
        channels: ["meetings", "dashboard"],
        entityType: "meeting",
        entityId: meeting.id,
        projectId: meeting.projectId,
        actorUid: payload.triggeredBy,
      });
      throw err;
    }
  },
);
