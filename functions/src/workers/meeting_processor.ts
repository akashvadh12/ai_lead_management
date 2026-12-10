import { onTaskDispatched } from "firebase-functions/v2/tasks";
import { logActivity } from "../lib/activity";
import { decryptSecret } from "../lib/crypto";
import { gqlRead, gqlWrite } from "../lib/dataconnect";
import { storage } from "../lib/firebase";
import { isOrgMeetingAudioPath, shouldSkipJobExecution, stripMarkdownCodeFences } from "../lib/job_logic";
import { ANALYSIS_SCHEMA, TRANSCRIPTION_SCHEMA, geminiGenerate, geminiKeyChain, normalizeGeminiModel } from "../lib/gemini";

interface WorkerPayload {
  jobId: string;
  organizationId: string;
  meetingId: string;
  triggeredBy: string;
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
  leadName: string;
  projectId: string | null;
  projectName: string;
  title: string;
  language: string;
  provider: string;
  transcriptionModel: string | null;
  analysisModel: string | null;
  audioStoragePath: string | null;
  audioFileName: string | null;
  audioMimeType: string | null;
  transcriptJson: string | null;
  createdByName: string;
}

// AI is consolidated on Gemini (server-side). Defaults match the Gemini settings
// screen; retired ids are normalized and every call fails over across the
// model chain and the key chain (user key, then GEMINI_API_KEY entries).
const DEFAULT_TRANSCRIPTION_MODEL = "gemini-3.5-transcribe";
const DEFAULT_ANALYSIS_MODEL = "gemini-3.8-flash";

/**
 * Durable background worker for audio transcription + meeting intelligence extraction.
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
          id organizationId leadId leadName projectId projectName title language
          provider transcriptionModel analysisModel audioStoragePath audioFileName
          audioMimeType transcriptJson createdByName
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
      `mutation WorkerMarkRunning($id: UUID!, $attempts: Int!, $startedAt: Timestamp!, $meetingId: UUID!) {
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

    try {
      const provider = "gemini";
      const secretRow = (jobRes.userSecretKeys ?? []).find((s) => s.provider === "gemini");
      const geminiKeys = geminiKeyChain(secretRow ? decryptSecret(secretRow, payload.triggeredBy) : "");
      if (!geminiKeys.length) {
        throw new Error("No Gemini API key is configured for this account.");
      }

      const txModel = normalizeGeminiModel(
        meeting.transcriptionModel || jobRes.userProfile?.aiTranscriptionModel || DEFAULT_TRANSCRIPTION_MODEL,
      );
      const axModel = normalizeGeminiModel(
        meeting.analysisModel || jobRes.userProfile?.aiAnalysisModel || DEFAULT_ANALYSIS_MODEL,
      );

      let transcriptObj: { language?: string; speakers?: string[]; segments?: Array<{ start: string; speaker: string; text: string }>; fullText: string } =
        meeting.transcriptJson
          ? JSON.parse(meeting.transcriptJson)
          : { language: meeting.language, speakers: [], segments: [], fullText: "" };

      if (meeting.audioStoragePath) {
        // Never trust a client-settable path: it must be this org's + meeting's audio object.
        if (!isOrgMeetingAudioPath(meeting.audioStoragePath, meeting.organizationId, meeting.id)) {
          throw new Error("Recording path does not belong to this meeting.");
        }
        const [audioBytes] = await storage.bucket().file(meeting.audioStoragePath).download();
        const mimeType = (meeting.audioMimeType || "audio/webm").split(";")[0]!;
        {
          const tx = await geminiGenerate({
            keys: geminiKeys,
            model: txModel,
            system:
              "You are a professional meeting transcriber. Transcribe the recording verbatim with speaker labels (Speaker 1, Speaker 2 or names when stated) and mm:ss timestamps. Keep the spoken language (English, Hindi or Hinglish in Latin script). Add a short voiceAnalysis.",
            prompt: `Transcribe this meeting recording (language hint: ${meeting.language}).`,
            audio: { buffer: audioBytes, mimeType, fileName: meeting.audioFileName || "recording.webm" },
            responseSchema: TRANSCRIPTION_SCHEMA,
          });
          const parsed = JSON.parse(stripMarkdownCodeFences(tx.text)) as typeof transcriptObj;
          const segments = Array.isArray(parsed.segments) ? parsed.segments : [];
          const fullText = segments.map((s) => `[${s.start}] ${s.speaker}: ${s.text}`).join("\n");
          transcriptObj = { ...parsed, segments, fullText: fullText || "No speech detected." };
        }
      }

      const analysisSystem =
        "You are a software agency meeting intelligence analyst. Reply ONLY with valid JSON containing keys: title, summary, keyPoints, sentiment, projectOverview, clientObjectives, requirements, designPreferences, technologyStack, integrations, budget, timeline, deliverables, decisions, actionItems, pendingQuestions, risks, dependencies, scopeChanges.";
      const analysisUser = `Project: ${meeting.projectName || "General"}\nClient: ${meeting.leadName || "N/A"}\nTranscript:\n${transcriptObj.fullText}`;

      const analysisRaw = (
        await geminiGenerate({ keys: geminiKeys, model: axModel, system: analysisSystem, prompt: analysisUser, responseSchema: ANALYSIS_SCHEMA })
      ).text;

      const analysisObj = JSON.parse(stripMarkdownCodeFences(analysisRaw)) as { summary?: string };
      let analysisId: string | null = null;
      {
        const saved = await gqlWrite<{ aiAnalysis_insert: { id: string } }>(
          `mutation WorkerInsertAnalysis(
            $orgId: UUID! $leadId: UUID $projectId: UUID $meetingId: UUID! $title: String! $sourceType: String!
            $sourceFileName: String! $language: String! $provider: String! $txModel: String $axModel: String!
            $transcriptJson: String! $analysisJson: String! $actorUid: String! $actorName: String!
          ) {
            aiAnalysis_insert(data: {
              organizationId: $orgId leadId: $leadId projectId: $projectId meetingId: $meetingId title: $title
              sourceType: $sourceType sourceFileName: $sourceFileName language: $language
              provider: $provider transcriptionModel: $txModel analysisModel: $axModel
              transcriptJson: $transcriptJson analysisJson: $analysisJson
              createdBy: $actorUid createdByName: $actorName
            })
          }`,
          {
            orgId: meeting.organizationId,
            leadId: meeting.leadId,
            projectId: meeting.projectId,
            meetingId: meeting.id,
            title: meeting.title,
            sourceType: "recording",
            sourceFileName: meeting.audioFileName || "",
            language: meeting.language,
            provider,
            txModel,
            axModel,
            transcriptJson: JSON.stringify(transcriptObj),
            analysisJson: JSON.stringify(analysisObj),
            actorUid: payload.triggeredBy,
            actorName: meeting.createdByName || "Member",
          },
        );
        analysisId = saved.aiAnalysis_insert.id;
      }

      await gqlWrite(
        `mutation WorkerFinishSuccess(
          $jobId: UUID! $meetingId: UUID! $completedAt: Timestamp!
          $transcriptJson: String! $analysisJson: String! $summary: String! $analysisId: UUID
        ) {
          meeting_update(id: $meetingId, data: {
            status: "completed"
            summary: $summary
            analysisId: $analysisId
            transcriptJson: $transcriptJson
            analysisJson: $analysisJson
            errorMessage: ""
            updatedAt_expr: "request.time"
          })
          meetingProcessingJob_update(id: $jobId, data: {
            status: "completed"
            errorMessage: ""
            completedAt: $completedAt
            updatedAt_expr: "request.time"
          })
        }`,
        {
          jobId: job.id,
          meetingId: meeting.id,
          completedAt: new Date().toISOString(),
          transcriptJson: JSON.stringify(transcriptObj),
          analysisJson: JSON.stringify(analysisObj),
          summary: String(analysisObj.summary || "").slice(0, 4000),
          analysisId,
        },
      );

      await logActivity(meeting.organizationId, {
        action: "meeting.processed",
        entityType: "meeting",
        entityId: meeting.id,
        leadId: meeting.leadId,
        projectId: meeting.projectId,
        actorId: payload.triggeredBy,
        actorName: meeting.createdByName,
        summary: `Completed AI transcription & analysis for "${meeting.title}"`,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Meeting processing failed.";
      await gqlWrite(
        `mutation WorkerMarkFailed($jobId: UUID!, $meetingId: UUID!, $msg: String!) {
          meeting_update(id: $meetingId, data: { status: "failed", errorMessage: $msg, updatedAt_expr: "request.time" })
          meetingProcessingJob_update(id: $jobId, data: { status: "failed", errorMessage: $msg, updatedAt_expr: "request.time" })
        }`,
        { jobId: job.id, meetingId: meeting.id, msg: msg.slice(0, 1500) },
      );
      throw err;
    }
  },
);
