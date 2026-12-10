import { onTaskDispatched } from "firebase-functions/v2/tasks";
import { GoogleGenAI, type Part } from "@google/genai";
import { logActivity } from "../lib/activity";
import { decryptSecret } from "../lib/crypto";
import { gqlRead, gqlWrite } from "../lib/dataconnect";
import { storage } from "../lib/firebase";
import { shouldSkipJobExecution, stripMarkdownCodeFences } from "../lib/job_logic";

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

async function runGeminiGenerate(
  ai: GoogleGenAI,
  model: string,
  system: string,
  parts: Part[],
): Promise<string> {
  const response = await ai.models.generateContent({
    model,
    contents: [{ role: "user", parts }],
    config: {
      systemInstruction: system,
      temperature: 0.2,
      responseMimeType: "application/json",
    },
  });
  const text = response.text?.trim() ?? "";
  if (!text) throw new Error("Gemini returned empty content.");
  return text;
}

async function waitForUploadedFile(
  ai: GoogleGenAI,
  file: { name?: string; uri?: string; mimeType?: string; state?: string },
) {
  if (!file.name || !file.uri) throw new Error("Gemini did not return an uploaded audio file.");
  let current = file;
  for (let attempt = 0; current.state === "PROCESSING" && attempt < 60; attempt++) {
    await new Promise((resolve) => setTimeout(resolve, 2_000));
    current = await ai.files.get({ name: file.name });
  }
  if (current.state === "FAILED") throw new Error("Gemini failed to process the uploaded audio.");
  if (current.state === "PROCESSING") throw new Error("Gemini audio processing timed out.");
  return current;
}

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
          id organizationId meetingId status attempts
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
    if (shouldSkipJobExecution(job.status)) return;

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
      const apiKey = secretRow
        ? decryptSecret(secretRow, payload.triggeredBy)
        : (process.env.GEMINI_API_KEY || "").trim();
      if (!apiKey) {
        throw new Error("No Gemini API key is configured for this account.");
      }

      const txModel = meeting.transcriptionModel || jobRes.userProfile?.aiTranscriptionModel || "gemini-3.5-transcribe";
      const axModel = meeting.analysisModel || jobRes.userProfile?.aiAnalysisModel || "gemini-3.8-flash";
      const ai = new GoogleGenAI({ apiKey });

      let transcriptObj: { language?: string; speakers?: string[]; segments?: Array<{ start: string; speaker: string; text: string }>; fullText: string } =
        meeting.transcriptJson
          ? JSON.parse(meeting.transcriptJson)
          : { language: meeting.language, speakers: [], segments: [], fullText: "" };

      if (meeting.audioStoragePath) {
        const [audioBytes] = await storage.bucket().file(meeting.audioStoragePath).download();
        const mimeType = (meeting.audioMimeType || "audio/webm").split(";")[0]!;
        let uploadedName: string | undefined;
        let audioPart: Part;
        if (audioBytes.byteLength <= 14 * 1024 * 1024) {
          audioPart = { inlineData: { mimeType, data: audioBytes.toString("base64") } };
        } else {
          const upload = await ai.files.upload({
            file: new Blob([new Uint8Array(audioBytes)], { type: mimeType }),
            config: { mimeType, displayName: meeting.audioFileName || "meeting-recording" },
          });
          const uploaded = await waitForUploadedFile(ai, upload);
          uploadedName = uploaded.name;
          audioPart = { fileData: { mimeType: uploaded.mimeType || mimeType, fileUri: uploaded.uri! } };
        }
        try {
          const txRaw = await runGeminiGenerate(
            ai,
            txModel,
            `You are a professional meeting transcriber. Return valid JSON with language, speakers, segments [{start,end,speaker,text}], and voiceAnalysis. Transcribe in ${meeting.language}. Include timestamps and speaker labels.`,
            [
              audioPart,
              { text: "Transcribe this meeting recording cleanly." },
            ],
          );
          const parsed = JSON.parse(stripMarkdownCodeFences(txRaw)) as typeof transcriptObj;
          const segments = Array.isArray(parsed.segments) ? parsed.segments : [];
          const fullText = segments.map((s) => `[${s.start}] ${s.speaker}: ${s.text}`).join("\n");
          transcriptObj = { ...parsed, segments, fullText: fullText || "No speech detected." };
        } finally {
          if (uploadedName) await ai.files.delete({ name: uploadedName }).catch(() => {});
        }
      }

      const analysisSystem =
        "You are a software agency meeting intelligence analyst. Reply ONLY with valid JSON containing keys: title, summary, keyPoints, sentiment, projectOverview, clientObjectives, requirements, designPreferences, technologyStack, integrations, budget, timeline, deliverables, decisions, actionItems, pendingQuestions, risks, dependencies, scopeChanges.";
      const analysisUser = `Project: ${meeting.projectName || "General"}\nClient: ${meeting.leadName || "N/A"}\nTranscript:\n${transcriptObj.fullText}`;

      const analysisRaw = await runGeminiGenerate(ai, axModel, analysisSystem, [{ text: analysisUser }]);

      const analysisObj = JSON.parse(stripMarkdownCodeFences(analysisRaw)) as { summary?: string };
      let analysisId: string | null = null;
      if (meeting.leadId && meeting.projectId) {
        const saved = await gqlWrite<{ aiAnalysis_insert: { id: string } }>(
          `mutation WorkerInsertAnalysis(
            $orgId: UUID! $leadId: UUID! $projectId: UUID! $title: String! $sourceType: String!
            $sourceFileName: String! $language: String! $provider: String! $txModel: String $axModel: String!
            $transcriptJson: String! $analysisJson: String! $actorUid: String! $actorName: String!
          ) {
            aiAnalysis_insert(data: {
              organizationId: $orgId leadId: $leadId projectId: $projectId title: $title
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
        entityType: "lead",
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
