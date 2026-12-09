import { onTaskDispatched } from "firebase-functions/v2/tasks";
import { logActivity } from "../lib/activity";
import { decryptSecret } from "../lib/crypto";
import { gqlRead, gqlWrite } from "../lib/dataconnect";
import { storage } from "../lib/firebase";
import { shouldSkipJobExecution, stripMarkdownCodeFences } from "../lib/job_logic";
import { assertSafeExternalUrl } from "../lib/ssrf";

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

const DEFAULT_BASE_URLS: Record<string, string> = {
  openai: "https://api.openai.com/v1",
  anthropic: "https://api.anthropic.com",
  groq: "https://api.groq.com/openai/v1",
  grok: "https://api.x.ai/v1",
};

const DEFAULT_MODELS: Record<string, string> = {
  gemini: "gemini-2.5-flash",
  openai: "gpt-4o-mini",
  anthropic: "claude-sonnet-4-20250514",
  groq: "llama-3.3-70b-versatile",
  grok: "grok-2-latest",
  custom: "gpt-4o-mini",
};

async function runGeminiGenerate(apiKey: string, model: string, system: string, parts: unknown[], jsonMode = true): Promise<string> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: "user", parts }],
      generationConfig: {
        temperature: 0.2,
        ...(jsonMode ? { responseMimeType: "application/json" } : {}),
      },
    }),
    redirect: "error",
    signal: AbortSignal.timeout(180_000),
  });
  const json = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    error?: { message?: string };
  };
  if (!res.ok) throw new Error(json.error?.message || `Gemini HTTP ${res.status}`);
  const text = json.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
  if (!text) throw new Error("Gemini returned empty content.");
  return text;
}

async function runCompatibleChat(opts: {
  provider: string;
  baseUrl: string;
  apiKey: string;
  model: string;
  system: string;
  user: string;
  jsonMode?: boolean;
}): Promise<string> {
  const base = (opts.baseUrl || DEFAULT_BASE_URLS[opts.provider] || "").trim().replace(/\/+$/, "");
  if (!base) throw new Error(`Missing baseUrl for ${opts.provider}`);
  const url = await assertSafeExternalUrl(
    opts.provider === "anthropic" ? `${base}/v1/messages` : `${base}/chat/completions`,
    { allowLocalhost: process.env.FUNCTIONS_EMULATOR === "true" },
  );

  const headers: Record<string, string> =
    opts.provider === "anthropic"
      ? { "Content-Type": "application/json", "x-api-key": opts.apiKey, "anthropic-version": "2023-06-01" }
      : { "Content-Type": "application/json", Authorization: `Bearer ${opts.apiKey}` };

  const body =
    opts.provider === "anthropic"
      ? {
          model: opts.model,
          max_tokens: 4096,
          temperature: 0.2,
          system: opts.system,
          messages: [{ role: "user", content: opts.user }],
        }
      : {
          model: opts.model,
          temperature: 0.2,
          ...(opts.jsonMode ? { response_format: { type: "json_object" } } : {}),
          messages: [
            { role: "system", content: opts.system },
            { role: "user", content: opts.user },
          ],
        };

  const res = await fetch(url.toString(), {
    method: "POST",
    headers,
    body: JSON.stringify(body),
    redirect: "error",
    signal: AbortSignal.timeout(120_000),
  });
  const json = (await res.json()) as Record<string, unknown>;
  if (!res.ok) {
    throw new Error((json.error as { message?: string } | undefined)?.message || `HTTP ${res.status}`);
  }
  if (opts.provider === "anthropic") {
    const content = (json.content as Array<{ text?: string }> | undefined) ?? [];
    return content.map((c) => c.text ?? "").join("").trim();
  }
  const choices = (json.choices as Array<{ message?: { content?: string } }> | undefined) ?? [];
  return choices[0]?.message?.content?.trim() ?? "";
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
      userProfile: { aiProvider: string; aiBaseUrl: string; aiTranscriptionModel: string; aiAnalysisModel: string } | null;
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
          aiProvider aiBaseUrl aiTranscriptionModel aiAnalysisModel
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
      const provider = (meeting.provider || jobRes.userProfile?.aiProvider || "gemini").toLowerCase();
      const secretRow = (jobRes.userSecretKeys ?? []).find((s) => s.provider === provider);
      const apiKey = secretRow
        ? decryptSecret(secretRow, payload.triggeredBy)
        : provider === "gemini"
          ? (process.env.GEMINI_API_KEY || "").trim()
          : "";
      if (!apiKey) {
        throw new Error(`No encrypted BYOK API key found for provider ${provider}.`);
      }

      const txModel = meeting.transcriptionModel || jobRes.userProfile?.aiTranscriptionModel || DEFAULT_MODELS[provider] || "gemini-2.5-flash";
      const axModel = meeting.analysisModel || jobRes.userProfile?.aiAnalysisModel || DEFAULT_MODELS[provider] || "gemini-2.5-flash";

      let transcriptObj: { language?: string; speakers?: string[]; segments?: Array<{ start: string; speaker: string; text: string }>; fullText: string } =
        meeting.transcriptJson
          ? JSON.parse(meeting.transcriptJson)
          : { language: meeting.language, speakers: [], segments: [], fullText: "" };

      if (meeting.audioStoragePath) {
        const [audioBytes] = await storage.bucket().file(meeting.audioStoragePath).download();
        const mimeType = (meeting.audioMimeType || "audio/webm").split(";")[0]!;
        if (provider === "gemini") {
          const txRaw = await runGeminiGenerate(
            apiKey,
            txModel,
            "You are a professional meeting transcriber. Return valid JSON: {language, speakers, segments:[{start,end,speaker,text}], voiceAnalysis:{overallMood,energy,speakers,notes}}.",
            [
              { inlineData: { mimeType, data: audioBytes.toString("base64") } },
              { text: `Transcribe this meeting recording cleanly (language hint: ${meeting.language}).` },
            ],
          );
          const parsed = JSON.parse(stripMarkdownCodeFences(txRaw)) as typeof transcriptObj;
          const segments = Array.isArray(parsed.segments) ? parsed.segments : [];
          const fullText = segments.map((s) => `[${s.start}] ${s.speaker}: ${s.text}`).join("\n");
          transcriptObj = { ...parsed, segments, fullText: fullText || "No speech detected." };
        } else if (provider === "openai" || provider === "groq" || provider === "custom") {
          const base = (jobRes.userProfile?.aiBaseUrl || DEFAULT_BASE_URLS[provider] || "").replace(/\/+$/, "");
          const sttUrl = await assertSafeExternalUrl(`${base}/audio/transcriptions`, {
            allowLocalhost: process.env.FUNCTIONS_EMULATOR === "true",
          });
          const form = new FormData();
          form.append("file", new Blob([new Uint8Array(audioBytes)], { type: mimeType }), meeting.audioFileName || "recording.webm");
          form.append("model", provider === "groq" ? "whisper-large-v3-turbo" : "whisper-1");
          form.append("response_format", "verbose_json");
          const sttRes = await fetch(sttUrl.toString(), {
            method: "POST",
            headers: { Authorization: `Bearer ${apiKey}` },
            body: form,
            redirect: "error",
            signal: AbortSignal.timeout(180_000),
          });
          const sttJson = (await sttRes.json()) as { text?: string; language?: string; segments?: Array<{ start?: number; text?: string }> };
          if (!sttRes.ok) throw new Error(`STT HTTP ${sttRes.status}`);
          const segments = (sttJson.segments ?? []).map((s) => ({
            start: `${String(Math.floor((s.start ?? 0) / 60)).padStart(2, "0")}:${String(Math.floor((s.start ?? 0) % 60)).padStart(2, "0")}`,
            speaker: "Speaker 1",
            text: (s.text ?? "").trim(),
          }));
          transcriptObj = {
            language: sttJson.language ?? meeting.language,
            speakers: ["Speaker 1"],
            segments,
            fullText: segments.map((s) => `[${s.start}] ${s.speaker}: ${s.text}`).join("\n") || sttJson.text || "",
          };
        }
      }

      const analysisSystem =
        "You are a software agency meeting intelligence analyst. Reply ONLY with valid JSON containing keys: title, summary, keyPoints, sentiment, projectOverview, clientObjectives, requirements, designPreferences, technologyStack, integrations, budget, timeline, deliverables, decisions, actionItems, pendingQuestions, risks, dependencies, scopeChanges.";
      const analysisUser = `Project: ${meeting.projectName || "General"}\nClient: ${meeting.leadName || "N/A"}\nTranscript:\n${transcriptObj.fullText}`;

      const analysisRaw =
        provider === "gemini"
          ? await runGeminiGenerate(apiKey, axModel, analysisSystem, [{ text: analysisUser }])
          : await runCompatibleChat({
              provider,
              baseUrl: jobRes.userProfile?.aiBaseUrl || "",
              apiKey,
              model: axModel,
              system: analysisSystem,
              user: analysisUser,
              jsonMode: provider !== "anthropic",
            });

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
