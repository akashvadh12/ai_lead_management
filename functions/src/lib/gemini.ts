import { GoogleGenAI, createPartFromUri, type Part, type Schema } from "@google/genai";

/**
 * Worker-side Gemini client on the official @google/genai SDK, same approach as
 * the web layer (admin_web/src/server/ai/gemini) and SkillMark: key chain
 * (user key, then GEMINI_API_KEY entries) × model chain (retired ids mapped
 * forward, then GA fallbacks), structured output, Files API for large audio.
 */

export const DEFAULT_GEMINI_MODEL = "gemini-3.6-flash";
export const GEMINI_FALLBACK_MODELS = ["gemini-3.6-flash", "gemini-3.8-flash", "gemini-3.5-flash-lite"];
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

export function geminiModelChain(requested: string | null | undefined): string[] {
  return Array.from(new Set([normalizeGeminiModel(requested), ...GEMINI_FALLBACK_MODELS]));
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

function isModelRejection(err: unknown): boolean {
  const e = err as { status?: number; message?: string } | null;
  const text = e?.message ?? "";
  if (/API_KEY|api key|billing|FAILED_PRECONDITION|PERMISSION_DENIED/i.test(text)) return false;
  if (e?.status === 404 || e?.status === 410) return true;
  return e?.status === 400 && /\bmodel\b|models\/|not (found|supported)|unsupported|INVALID_ARGUMENT/i.test(text);
}

const clients = new Map<string, GoogleGenAI>();
const clientFor = (key: string) => {
  let c = clients.get(key);
  if (!c) {
    c = new GoogleGenAI({ apiKey: key });
    clients.set(key, c);
  }
  return c;
};

export async function geminiGenerate(opts: {
  keys: string[];
  model?: string | null;
  system: string;
  prompt: string;
  audio?: { buffer: Buffer; mimeType: string; fileName: string };
  responseSchema?: unknown;
}): Promise<{ text: string; model: string }> {
  if (!opts.keys.length) throw new Error("No Gemini API key configured (user key or GEMINI_API_KEY).");
  let last: unknown = null;
  for (const key of opts.keys) {
    const client = clientFor(key);
    let uploaded: string | undefined;
    try {
      let audioPart: Part | null = null;
      if (opts.audio) {
        if (opts.audio.buffer.byteLength <= GEMINI_INLINE_AUDIO_LIMIT) {
          audioPart = { inlineData: { mimeType: opts.audio.mimeType, data: opts.audio.buffer.toString("base64") } };
        } else {
          let file = await client.files.upload({
            file: new Blob([new Uint8Array(opts.audio.buffer)], { type: opts.audio.mimeType }),
            config: { mimeType: opts.audio.mimeType, displayName: opts.audio.fileName.slice(0, 120) },
          });
          for (let i = 0; i < 90 && file.state === "PROCESSING" && file.name; i++) {
            await new Promise((r) => setTimeout(r, 2000));
            file = await client.files.get({ name: file.name });
          }
          if (file.state === "FAILED" || !file.uri) throw new Error("Gemini could not process the audio file.");
          uploaded = file.name;
          audioPart = createPartFromUri(file.uri, file.mimeType || opts.audio.mimeType);
        }
      }
      const parts: Part[] = [...(audioPart ? [audioPart] : []), { text: opts.prompt }];
      for (const model of geminiModelChain(opts.model)) {
        try {
          const res = await client.models.generateContent({
            model,
            contents: [{ role: "user", parts }],
            config: {
              systemInstruction: opts.system,
              responseMimeType: "application/json",
              ...(opts.responseSchema ? { responseSchema: opts.responseSchema as Schema } : {}),
              ...(acceptsTemperature(model) ? { temperature: 0.2 } : {}),
            },
          });
          const text = (res.text ?? "").trim();
          if (!text) throw new Error("Gemini returned empty content.");
          return { text, model };
        } catch (err) {
          last = err;
          if (isModelRejection(err)) continue;
          throw err;
        }
      }
    } catch (err) {
      last = err;
      // try the next key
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
      properties: { overallMood: { type: "STRING" }, energy: { type: "STRING" }, notes: { type: "STRING" } },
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
