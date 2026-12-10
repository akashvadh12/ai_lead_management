/**
 * Gemini model ids (pure, no I/O, client-safe).
 *
 * Mirrors SkillMark's `src/lib/ai/gemini-models.ts`: Google retires Flash ids
 * every few months and routes the old id to its replacement, so the default
 * stays on a current GA id, retired ids are mapped forward (a stale
 * GEMINI_MODEL or a value saved in the user's profile keeps working), and a
 * short fallback chain is tried on the same key when Google rejects the id.
 */

/** Current GA Flash model used when nothing is configured. */
export const DEFAULT_GEMINI_MODEL = 'gemini-3.6-flash';

/** Ultra-fast prefill decision model (zero output tokens, v1beta decisions endpoint). */
export const GEMINI_DECISION_MODEL = 'gemini-decision-1';

/** Low-latency Flash-Lite model for transcript translation and lightweight extraction. */
export const GEMINI_FAST_MODEL = 'gemini-3.5-flash-lite';

/** Progressive polling backoff (ms) when waiting for Gemini Files API audio processing. */
export const GEMINI_FILE_POLL_INTERVALS_MS = [400, 700, 1000, 1500, 2000] as const;

export type GeminiThinkingLevel = 'minimal' | 'low' | 'medium' | 'high';
export type CanonicalMeetingLanguage = 'en' | 'hi' | 'hinglish';

/** Tried in order (same key) when Google rejects the model id itself. */
export const GEMINI_FALLBACK_MODELS = ['gemini-3.5-flash-lite', 'gemini-3.6-flash', 'gemini-3.8-flash'] as const;

/** Deprecated id → the replacement Google documents for it. */
const RETIRED_GEMINI_MODELS: Record<string, string> = {
  'gemini-3.5-transcribe': 'gemini-3.5-flash-lite',
  'gemini-3.5-flash': 'gemini-3.6-flash',
  'gemini-3.7-flash': 'gemini-3.8-flash',
  'gemini-2.5-flash': 'gemini-3.5-flash-lite',
  'gemini-2.5-flash-lite': 'gemini-3.5-flash-lite',
  'gemini-2.5-pro': 'gemini-3.8-flash',
  'gemini-2.0-flash': 'gemini-3.5-flash-lite',
  'gemini-1.5-flash': 'gemini-3.5-flash-lite',
  'gemini-1.5-pro': 'gemini-3.8-flash',
  'gemini-3-pro-preview': 'gemini-3.1-pro-preview',
  'gemini-3.1-flash-lite-preview': 'gemini-3.1-flash-lite',
};

/** `models/gemini-2.5-flash` / `gemini-2.5-flash` → current replacement; unknown ids pass through. */
export function normalizeGeminiModel(model: string | null | undefined): string {
  const raw = (model ?? '').trim();
  if (!raw) return DEFAULT_GEMINI_MODEL;
  const bare = raw.replace(/^models\//, '');
  return RETIRED_GEMINI_MODELS[bare.toLowerCase()] ?? bare;
}

/** Normalize human labels ("English", "Hindi", "Hinglish") or BCP-47 tags to canonical keys. */
export function normalizeLanguageKey(raw: string | null | undefined): CanonicalMeetingLanguage {
  const s = (raw ?? '').trim().toLowerCase();
  if (!s) return 'en';
  if (s === 'hi' || s.startsWith('hi-') || s === 'hindi' || s.includes('devanagari')) return 'hi';
  if (s === 'hinglish' || s.includes('hinglish')) return 'hinglish';
  return 'en';
}

/** Whether the model supports `thinkingConfig` (excludes ASR, TTS, image, decision, Gemma models). */
export function geminiSupportsThinkingConfig(model: string): boolean {
  const bare = model.replace(/^models\//, '').toLowerCase();
  if (!bare.startsWith('gemini-')) return false;
  if (/(transcribe|tts|image|decision|live|embedding|robotics|lyria)/i.test(bare)) return false;
  const m = /^gemini-(\d+)(?:\.(\d+))?/i.exec(bare);
  if (!m) return true; // e.g. gemini-flash-latest, gemini-pro-latest
  const major = Number(m[1]);
  const minor = Number(m[2] ?? 0);
  return major > 2 || (major === 2 && minor >= 5);
}

/** Whether the model belongs to the Gemini 3+ family (uses `thinkingLevel` rather than `thinkingBudget`). */
export function isGemini3Plus(model: string): boolean {
  const bare = model.replace(/^models\//, '').toLowerCase();
  const m = /^gemini-(\d+)/i.exec(bare);
  if (m) return Number(m[1]) >= 3;
  return bare.includes('-latest');
}

const THINKING_LEVEL_TO_BUDGET: Record<GeminiThinkingLevel, number> = {
  minimal: 0,
  low: 512,
  medium: 2048,
  high: 8192,
};

export function buildGeminiThinkingConfig(
  model: string,
  opts: { thinkingLevel?: GeminiThinkingLevel; thinkingBudget?: number },
): { thinkingLevel?: GeminiThinkingLevel; thinkingBudget?: number; includeThoughts?: boolean } | undefined {
  if (!geminiSupportsThinkingConfig(model)) return undefined;
  if (opts.thinkingLevel === undefined && opts.thinkingBudget === undefined) return undefined;
  if (isGemini3Plus(model)) {
    const level = opts.thinkingLevel ?? (opts.thinkingBudget === 0 ? 'minimal' : 'low');
    return { thinkingLevel: level, includeThoughts: false };
  }
  const budget =
    opts.thinkingBudget !== undefined
      ? opts.thinkingBudget
      : opts.thinkingLevel
        ? THINKING_LEVEL_TO_BUDGET[opts.thinkingLevel]
        : 0;
  return { thinkingBudget: budget };
}

export function isThinkingConfigRejection(err: unknown): boolean {
  const e = err as { status?: number; message?: string; error?: { message?: string } } | null;
  if (e?.status !== 400) return false;
  const text = `${e?.error?.message ?? ''} ${e?.message ?? ''}`;
  return /thinking|thinkingLevel|thinkingBudget|includeThoughts/i.test(text);
}

/** GEMINI_MODEL (normalized) or the default. */
export function configuredGeminiModel(envValue?: string | null): string {
  const value = envValue === undefined && typeof process !== 'undefined' ? process.env.GEMINI_MODEL : envValue;
  return normalizeGeminiModel(value);
}

/** Requested model first, then the fallbacks, no duplicates. */
export function geminiModelChain(requested: string | null | undefined): string[] {
  return Array.from(new Set([normalizeGeminiModel(requested), ...GEMINI_FALLBACK_MODELS]));
}

/** Models shown in the settings UI before the user's key has listed live models. */
export function geminiSuggestedModels(): string[] {
  return Array.from(new Set([DEFAULT_GEMINI_MODEL, ...GEMINI_FALLBACK_MODELS, 'gemini-flash-latest']));
}

/**
 * Gemini 3.6+ ignores temperature/top_p/top_k (deprecated, 400 in future
 * generations). Only send temperature to models that still use it.
 */
export function geminiAcceptsTemperature(model: string): boolean {
  const m = /^gemini-(\d+)(?:\.(\d+))?/i.exec(model.replace(/^models\//, ''));
  if (!m) return true;
  const major = Number(m[1]);
  const minor = Number(m[2] ?? 0);
  return major < 3 || (major === 3 && minor < 6);
}

/** Google error status (INVALID_ARGUMENT, FAILED_PRECONDITION, NOT_FOUND …) from an SDK error, if any. */
export function googleErrorStatus(err: unknown): string | null {
  const e = err as { error?: { status?: unknown }; message?: string } | null;
  const s = e?.error?.status;
  if (typeof s === 'string' && s) return s;
  const m =
    /\b(INVALID_ARGUMENT|FAILED_PRECONDITION|NOT_FOUND|PERMISSION_DENIED|RESOURCE_EXHAUSTED|UNAUTHENTICATED)\b/.exec(
      e?.message ?? '',
    );
  return m ? m[1]! : null;
}

/**
 * The model id itself was refused (unknown / retired / not supported for this
 * method): worth retrying the same key with another model. Billing, region and
 * key problems are not, because another model id fails the same way.
 */
export function isModelRejection(err: unknown): boolean {
  const e = err as { status?: number; message?: string; error?: { message?: string } } | null;
  const status = e?.status;
  const text = `${e?.error?.message ?? ''} ${e?.message ?? ''}`;
  if (/API_KEY|api key|billing|free tier|location is not supported|FAILED_PRECONDITION|PERMISSION_DENIED/i.test(text)) {
    return false;
  }
  if (status === 404 || status === 410) return true;
  if (status !== 400) return false;
  return /\bmodel\b|models\/|not (found|supported)|unsupported|is not available|unknown name|invalid argument|INVALID_ARGUMENT|no body/i.test(
    text,
  );
}

/**
 * Transient server-side model overload (e.g. 503 UNAVAILABLE / high demand):
 * worth failing over to the next model in the chain on the same key.
 */
export function isTransientModelOverload(err: unknown): boolean {
  const e = err as { name?: string; status?: number; code?: number; message?: string; error?: { status?: string; message?: string } } | null;
  if (!e) return false;
  if (e.name === 'TimeoutError' || e.name === 'AbortError') return true;
  const status = e.status ?? e.code;
  if (status === 500 || status === 502 || status === 503 || status === 504) return true;
  const text = `${e.error?.status ?? ''} ${e.error?.message ?? ''} ${e.message ?? ''}`;
  return /\b(UNAVAILABLE|OVERLOADED|DEADLINE_EXCEEDED|INTERNAL)\b|high demand|temporarily unavailable|try again later|timed out|aborted/i.test(
    text,
  );
}
