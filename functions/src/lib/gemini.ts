import { GoogleGenAI, ThinkingLevel, createPartFromUri, type Part, type Schema, type ThinkingConfig } from "@google/genai";

/**
 * Worker-side Gemini client on the official @google/genai SDK, matching the
 * web layer: key chain × model chain, structured output, thinkingConfig tuning,
 * and Files API reuse across decision pre-flight + transcription.
 */

export const DEFAULT_GEMINI_MODEL = "gemini-3.6-flash";
export const GEMINI_DECISION_MODEL = "gemini-decision-1";
export const GEMINI_FAST_MODEL = "gemini-3.5-flash-lite";
export const GEMINI_FALLBACK_MODELS = ["gemini-3.6-flash", "gemini-3.8-flash", "gemini-3.5-flash-lite"];
export const GEMINI_FILE_POLL_INTERVALS_MS = [400, 700, 1000, 1500, 2000] as const;

export type GeminiThinkingLevel = "minimal" | "low" | "medium" | "high";
export type CanonicalMeetingLanguage = "en" | "hi" | "hinglish";

const RETIRED: Record<string, string> = {
  "gemini-3.5-flash": "gemini-3.6-flash",
  "gemini-3.7-flash": "gemini-3.8-flash",
  "gemini-2.5-flash": "gemini-3.5-flash-lite",
  "gemini-2.5-flash-lite": "gemini-3.5-flash-lite",
  "gemini-2.5-pro": "gemini-3.8-flash",
  "gemini-2.0-flash": "gemini-3.5-flash-lite",
};
export const GEMINI_INLINE_AUDIO_LIMIT = 12 * 1024 * 1024;

export function normalizeGeminiModel(model: string | null | undefined): string {
  const raw = (model ?? "").trim();
  if (!raw) return DEFAULT_GEMINI_MODEL;
  const bare = raw.replace(/^models\//, "");
  return RETIRED[bare.toLowerCase()] ?? bare;
}

export function normalizeLanguageKey(raw: string | null | undefined): CanonicalMeetingLanguage {
  const s = (raw ?? "").trim().toLowerCase();
  if (!s) return "en";
  if (s === "hi" || s.startsWith("hi-") || s === "hindi" || s.includes("devanagari")) return "hi";
  if (s === "hinglish" || s.includes("hinglish")) return "hinglish";
  return "en";
}

export function geminiModelChain(requested: string | null | undefined): string[] {
  return Array.from(new Set([normalizeGeminiModel(requested), ...GEMINI_FALLBACK_MODELS]));
}

export function geminiSupportsThinkingConfig(model: string): boolean {
  const bare = model.replace(/^models\//, "").toLowerCase();
  if (!bare.startsWith("gemini-")) return false;
  if (/(transcribe|tts|image|decision|live|embedding|robotics|lyria)/i.test(bare)) return false;
  const m = /^gemini-(\d+)(?:\.(\d+))?/i.exec(bare);
  if (!m) return true;
  const major = Number(m[1]);
  const minor = Number(m[2] ?? 0);
  return major > 2 || (major === 2 && minor >= 5);
}

export function isGemini3Plus(model: string): boolean {
  const bare = model.replace(/^models\//, "").toLowerCase();
  const m = /^gemini-(\d+)/i.exec(bare);
  if (m) return Number(m[1]) >= 3;
  return bare.includes("-latest");
}

const THINKING_LEVEL_TO_BUDGET: Record<GeminiThinkingLevel, number> = {
  minimal: 0,
  low: 512,
  medium: 2048,
  high: 8192,
};

export function buildGeminiThinkingConfig(
  model: string,
  level?: GeminiThinkingLevel,
): { thinkingLevel?: GeminiThinkingLevel; thinkingBudget?: number; includeThoughts?: boolean } | undefined {
  if (!level || !geminiSupportsThinkingConfig(model)) return undefined;
  if (isGemini3Plus(model)) return { thinkingLevel: level, includeThoughts: false };
  return { thinkingBudget: THINKING_LEVEL_TO_BUDGET[level] };
}

const SDK_THINKING_LEVEL: Record<GeminiThinkingLevel, ThinkingLevel> = {
  minimal: ThinkingLevel.MINIMAL,
  low: ThinkingLevel.LOW,
  medium: ThinkingLevel.MEDIUM,
  high: ThinkingLevel.HIGH,
};

function toSdkThinkingConfig(model: string, level?: GeminiThinkingLevel): ThinkingConfig | undefined {
  const tc = buildGeminiThinkingConfig(model, level);
  if (!tc) return undefined;
  return {
    ...(tc.thinkingLevel ? { thinkingLevel: SDK_THINKING_LEVEL[tc.thinkingLevel] } : {}),
    ...(tc.thinkingBudget !== undefined ? { thinkingBudget: tc.thinkingBudget } : {}),
    ...(tc.includeThoughts !== undefined ? { includeThoughts: tc.includeThoughts } : {}),
  };
}

function acceptsTemperature(model: string): boolean {
  const m = /^gemini-(\d+)(?:\.(\d+))?/i.exec(model);
  if (!m) return true;
  const major = Number(m[1]);
  const minor = Number(m[2] ?? 0);
  return major < 3 || (major === 3 && minor < 6);
}

export function splitKeyList(raw: string | null | undefined): string[] {
  if (!raw) return [];
  return Array.from(new Set(raw.split(/[,\n]/).map((k) => k.trim()).filter(Boolean)));
}

export function geminiKeyChain(userKey?: string | null): string[] {
  const out: string[] = [];
  for (const k of [userKey ?? "", ...splitKeyList(process.env.GEMINI_API_KEY)]) {
    if (k && !out.includes(k)) out.push(k);
  }
  return out;
}

export function chunkItems<T>(items: ReadonlyArray<T>, batchSize: number): T[][] {
  if (!items.length || batchSize <= 0) return [];
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += batchSize) {
    out.push(items.slice(i, i + batchSize));
  }
  return out;
}

function isModelRejection(err: unknown): boolean {
  const e = err as { status?: number; message?: string } | null;
  const text = e?.message ?? "";
  if (/API_KEY|api key|billing|FAILED_PRECONDITION|PERMISSION_DENIED/i.test(text)) return false;
  if (e?.status === 404 || e?.status === 410) return true;
  return e?.status === 400 && /\bmodel\b|models\/|not (found|supported)|unsupported|INVALID_ARGUMENT/i.test(text);
}

function isThinkingConfigRejection(err: unknown): boolean {
  const e = err as { status?: number; message?: string; error?: { message?: string } } | null;
  if (e?.status !== 400) return false;
  const text = `${e?.error?.message ?? ""} ${e?.message ?? ""}`;
  return /thinking|thinkingLevel|thinkingBudget|includeThoughts/i.test(text);
}

export function isQuotaOrKeyError(err: unknown): boolean {
  const e = err as { status?: number; code?: number; message?: string; error?: { status?: string; message?: string } } | null;
  if (!e) return false;
  if (e.status === 429 || e.code === 429 || e.status === 401 || e.status === 403) return true;
  const text = `${e.error?.status ?? ""} ${e.error?.message ?? ""} ${e.message ?? ""}`;
  return /RESOURCE_EXHAUSTED|quota|rate limit|API_KEY_INVALID|API key not valid|PERMISSION_DENIED|UNAUTHENTICATED/i.test(text);
}

const clients = new Map<string, GoogleGenAI>();
export const clientFor = (key: string) => {
  let c = clients.get(key);
  if (!c) {
    c = new GoogleGenAI({ apiKey: key });
    clients.set(key, c);
  }
  return c;
};

export interface PreparedGeminiAudio {
  key: string;
  keyIndex: number;
  uri?: string;
  inlineBase64?: string;
  mimeType: string;
}

async function uploadAudioToFilesApi(
  client: GoogleGenAI,
  audio: { buffer: Buffer; mimeType: string; fileName: string },
): Promise<{ uri: string; mimeType: string; name: string }> {
  let file = await client.files.upload({
    file: new Blob([new Uint8Array(audio.buffer)], { type: audio.mimeType }),
    config: { mimeType: audio.mimeType, displayName: audio.fileName.slice(0, 120) },
  });
  for (let i = 0; i < 90 && file.state === "PROCESSING" && file.name; i++) {
    const delayMs = GEMINI_FILE_POLL_INTERVALS_MS[Math.min(i, GEMINI_FILE_POLL_INTERVALS_MS.length - 1)]!;
    await new Promise((r) => setTimeout(r, delayMs));
    file = await client.files.get({ name: file.name });
  }
  if (file.state === "FAILED" || !file.uri || !file.name) {
    throw new Error("Gemini could not process the audio file.");
  }
  return { uri: file.uri, mimeType: file.mimeType || audio.mimeType, name: file.name };
}

export async function withPreparedGeminiAudio<T>(
  opts: { keys: string[]; audio: { buffer: Buffer; mimeType: string; fileName: string } },
  fn: (prepared: PreparedGeminiAudio) => Promise<T>,
): Promise<T> {
  if (!opts.keys.length) throw new Error("No Gemini API key configured (user key or GEMINI_API_KEY).");
  const mimeType = (opts.audio.mimeType || "audio/webm").split(";")[0] || "audio/webm";
  const isInline = opts.audio.buffer.byteLength <= GEMINI_INLINE_AUDIO_LIMIT;
  const inlineBase64 = isInline ? opts.audio.buffer.toString("base64") : undefined;

  let last: unknown = null;
  for (const [keyIndex, key] of opts.keys.entries()) {
    const client = clientFor(key);
    let uploadedName: string | undefined;
    try {
      let uri: string | undefined;
      let resolvedMime = mimeType;
      if (!isInline) {
        const up = await uploadAudioToFilesApi(client, { ...opts.audio, mimeType });
        uri = up.uri;
        resolvedMime = up.mimeType;
        uploadedName = up.name;
      }
      return await fn({ key, keyIndex, uri, inlineBase64, mimeType: resolvedMime });
    } catch (err) {
      last = err;
    } finally {
      if (uploadedName) client.files.delete({ name: uploadedName }).catch(() => undefined);
    }
  }
  throw last instanceof Error ? last : new Error("Gemini audio preparation failed on every key.");
}

export async function geminiGenerate(opts: {
  keys: string[];
  model?: string | null;
  system: string;
  prompt: string;
  audio?: { buffer: Buffer; mimeType: string; fileName: string };
  preparedAudio?: { uri?: string; inlineBase64?: string; mimeType: string };
  responseSchema?: unknown;
  thinkingLevel?: GeminiThinkingLevel;
  temperature?: number;
}): Promise<{ text: string; model: string }> {
  if (!opts.keys.length) throw new Error("No Gemini API key configured (user key or GEMINI_API_KEY).");
  let last: unknown = null;
  for (const key of opts.keys) {
    const client = clientFor(key);
    let uploaded: string | undefined;
    try {
      let audioPart: Part | null = null;
      if (opts.preparedAudio?.uri) {
        audioPart = createPartFromUri(opts.preparedAudio.uri, opts.preparedAudio.mimeType);
      } else if (opts.preparedAudio?.inlineBase64) {
        audioPart = { inlineData: { mimeType: opts.preparedAudio.mimeType, data: opts.preparedAudio.inlineBase64 } };
      } else if (opts.audio) {
        if (opts.audio.buffer.byteLength <= GEMINI_INLINE_AUDIO_LIMIT) {
          audioPart = { inlineData: { mimeType: opts.audio.mimeType, data: opts.audio.buffer.toString("base64") } };
        } else {
          const up = await uploadAudioToFilesApi(client, opts.audio);
          uploaded = up.name;
          audioPart = createPartFromUri(up.uri, up.mimeType);
        }
      }
      const parts: Part[] = [...(audioPart ? [audioPart] : []), { text: opts.prompt }];
      for (const model of geminiModelChain(opts.model)) {
        const sdkThinking = toSdkThinkingConfig(model, opts.thinkingLevel);
        const runCall = async (withThinking: boolean) => {
          const res = await client.models.generateContent({
            model,
            contents: [{ role: "user", parts }],
            config: {
              systemInstruction: opts.system,
              responseMimeType: "application/json",
              ...(opts.responseSchema ? { responseSchema: opts.responseSchema as Schema } : {}),
              ...(withThinking && sdkThinking ? { thinkingConfig: sdkThinking } : {}),
              ...(acceptsTemperature(model) ? { temperature: opts.temperature ?? 0.2 } : {}),
            },
          });
          const text = (res.text ?? "").trim();
          if (!text) throw new Error("Gemini returned empty content.");
          return { text, model };
        };
        try {
          return await runCall(true);
        } catch (err) {
          last = err;
          if (sdkThinking && isThinkingConfigRejection(err)) {
            try {
              return await runCall(false);
            } catch (retryErr) {
              last = retryErr;
              if (isModelRejection(retryErr)) continue;
              throw retryErr;
            }
          }
          if (isModelRejection(err)) continue;
          throw err;
        }
      }
    } catch (err) {
      last = err;
    } finally {
      if (uploaded) client.files.delete({ name: uploaded }).catch(() => undefined);
    }
  }
  throw last instanceof Error ? last : new Error("Gemini request failed on every key.");
}

export const TRANSCRIPTION_SCHEMA = {
  type: "OBJECT",
  properties: {
    language: { type: "STRING" },
    speakers: { type: "ARRAY", items: { type: "STRING" } },
    segments: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: { start: { type: "STRING" }, end: { type: "STRING" }, speaker: { type: "STRING" }, text: { type: "STRING" } },
        required: ["start", "speaker", "text"],
      },
    },
    voiceAnalysis: {
      type: "OBJECT",
      properties: {
        overallMood: { type: "STRING" },
        energy: { type: "STRING" },
        speakers: {
          type: "ARRAY",
          items: {
            type: "OBJECT",
            properties: {
              speaker: { type: "STRING" },
              role: { type: "STRING" },
              tone: { type: "STRING" },
              talkSharePercent: { type: "NUMBER" },
              notes: { type: "STRING" },
            },
            required: ["speaker"],
          },
        },
        notes: { type: "STRING" },
      },
    },
  },
  required: ["segments"],
};

const S = { type: "STRING" };
const SA = { type: "ARRAY", items: S };
export const ANALYSIS_SCHEMA = {
  type: "OBJECT",
  properties: {
    title: S,
    summary: S,
    keyPoints: SA,
    sentiment: { type: "OBJECT", properties: { overall: S, clientTone: S, engagement: S, notes: S } },
    projectOverview: S,
    clientObjectives: SA,
    requirements: {
      type: "ARRAY",
      items: { type: "OBJECT", properties: { title: S, description: S, category: S, status: S, priority: S }, required: ["title"] },
    },
    designPreferences: SA,
    technologyStack: SA,
    integrations: SA,
    budget: { type: "OBJECT", properties: { discussed: { type: "BOOLEAN" }, amount: { type: "NUMBER" }, currency: S, notes: S } },
    timeline: { type: "OBJECT", properties: { notes: S, deadline: S } },
    deliverables: SA,
    decisions: SA,
    actionItems: { type: "ARRAY", items: { type: "OBJECT", properties: { task: S, owner: S, dueDate: S }, required: ["task"] } },
    pendingQuestions: SA,
    risks: SA,
    dependencies: SA,
    scopeChanges: SA,
  },
  required: ["title", "summary", "keyPoints", "requirements", "decisions", "actionItems", "pendingQuestions"],
};
