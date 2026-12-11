import 'server-only';
import { GoogleGenAI, ThinkingLevel, createPartFromUri, type Part, type Schema, type ThinkingConfig } from '@google/genai';
import {
  DEFAULT_GEMINI_MODEL,
  GEMINI_FILE_POLL_INTERVALS_MS,
  geminiAcceptsTemperature,
  geminiModelChain,
  type GeminiThinkingLevel,
} from '../../../lib/ai/gemini-models.ts';
import { ApiError } from '../../http/errors.ts';
import { extractJson } from './extract-json.ts';
import { generateAcrossModelsWithThinkingFallback } from './generate-core.ts';
import { buildKeyChain, isKeyError, isQuotaError, keyChainExhaustedError, splitKeyList } from './key-chain.ts';

/**
 * Gemini on the official `@google/genai` SDK, organised the way SkillMark's AI
 * layer is (registry → key chain → model chain → JSON call):
 *
 *  - one cached SDK client per API key;
 *  - a key chain (user BYOK key first, then every comma-separated key in
 *    GEMINI_API_KEY) walked silently on quota / key errors;
 *  - per key, a model chain (requested id normalised for retired ids, then the
 *    GA fallbacks) walked when Google rejects the model id itself;
 *  - structured output through `responseSchema` + `responseMimeType`, parsed
 *    with a lenient extractor as a last resort;
 *  - audio sent inline when small and through the Files API when large.
 */

/** Inline request bodies are capped at ~20 MB; base64 adds a third, so stay well below. */
export const GEMINI_INLINE_AUDIO_LIMIT = 12 * 1024 * 1024;

const clients = new Map<string, GoogleGenAI>();

export function getGeminiClient(apiKey: string): GoogleGenAI {
  let client = clients.get(apiKey);
  if (!client) {
    client = new GoogleGenAI({ apiKey });
    clients.set(apiKey, client);
  }
  return client;
}

/** Platform keys from env (GEMINI_API_KEY may hold several, comma-separated). */
export function envGeminiKeys(): string[] {
  return splitKeyList(process.env.GEMINI_API_KEY);
}

/** User key first, then platform keys, de-duplicated. */
export function geminiKeyChain(userKey?: string | null): string[] {
  return buildKeyChain(userKey ?? '', envGeminiKeys());
}

export interface GeminiAudioInput {
  buffer: Buffer;
  mimeType: string;
  fileName: string;
}

export interface PreparedGeminiAudio {
  key: string;
  keyIndex: number;
  uri?: string;
  inlineBase64?: string;
  mimeType: string;
}

export interface GeminiGenerateOptions {
  keys: string[];
  onKeyOutcome?: (key: string, outcome: 'used' | 'rate_limited') => void;
  model?: string | null;
  system?: string;
  /** Text prompt (appended after any audio part). */
  prompt: string;
  audio?: GeminiAudioInput;
  /** Pre-uploaded audio URI (skips duplicate Files API upload across pre-flight + ASR). */
  preparedAudio?: { uri?: string; inlineBase64?: string; mimeType: string };
  /** OpenAPI-style schema (`type: 'OBJECT'`). Enables JSON mode. */
  responseSchema?: unknown;
  /** Ask for JSON without a schema. */
  jsonMode?: boolean;
  temperature?: number;
  maxOutputTokens?: number;
  thinkingLevel?: GeminiThinkingLevel;
  thinkingBudget?: number;
  signal?: AbortSignal;
  /** Per-attempt timeout (default: 15s when a fallback model exists, else 90s). */
  attemptTimeoutMs?: number;
}

export interface GeminiGenerateResult {
  text: string;
  model: string;
  keyIndex: number;
  usage?: { promptTokens: number; completionTokens: number; totalTokens: number };
}

async function uploadAudio(client: GoogleGenAI, audio: GeminiAudioInput, signal?: AbortSignal): Promise<{ part: Part; uri: string; mimeType: string; name?: string }> {
  const blob = new Blob([new Uint8Array(audio.buffer)], { type: audio.mimeType });
  let file = await client.files.upload({
    file: blob,
    config: { mimeType: audio.mimeType, displayName: audio.fileName.slice(0, 120), abortSignal: signal },
  });
  for (let i = 0; i < 60 && file.state === 'PROCESSING' && file.name; i++) {
    const delayMs = GEMINI_FILE_POLL_INTERVALS_MS[Math.min(i, GEMINI_FILE_POLL_INTERVALS_MS.length - 1)]!;
    await new Promise((r) => setTimeout(r, delayMs));
    file = await client.files.get({ name: file.name });
  }
  if (file.state === 'FAILED' || !file.uri) {
    throw new ApiError(502, 'INTERNAL_ERROR', 'Gemini could not process the uploaded audio file.');
  }
  const mimeType = file.mimeType || audio.mimeType;
  return { part: createPartFromUri(file.uri, mimeType), uri: file.uri, mimeType, name: file.name };
}

/**
 * Prepares audio once per working key (inline base64 if <=12 MB, Files API upload if larger),
 * passes it to `fn` (e.g., decision pre-flight + primary transcription), and guarantees cleanup.
 */
export async function withPreparedGeminiAudio<T>(
  opts: { keys: string[]; audio: GeminiAudioInput; signal?: AbortSignal; onKeyOutcome?: (key: string, outcome: 'used' | 'rate_limited') => void },
  fn: (prepared: PreparedGeminiAudio) => Promise<T>,
): Promise<T> {
  const keys = opts.keys.filter(Boolean);
  if (!keys.length) {
    throw new ApiError(
      400,
      'VALIDATION_ERROR',
      'No Gemini API key configured. Add your key in AI settings or set GEMINI_API_KEY on the server.',
    );
  }
  const mimeType = (opts.audio.mimeType || 'audio/webm').split(';')[0]!.trim() || 'audio/webm';
  const isInline = opts.audio.buffer.byteLength <= GEMINI_INLINE_AUDIO_LIMIT;
  const inlineBase64 = isInline ? opts.audio.buffer.toString('base64') : undefined;

  let lastError: unknown = null;
  let sawQuota = false;

  for (const [keyIndex, key] of keys.entries()) {
    const client = getGeminiClient(key);
    let uploadedName: string | undefined;
    try {
      let uri: string | undefined;
      let resolvedMime = mimeType;
      if (!isInline) {
        const uploaded = await uploadAudio(client, { ...opts.audio, mimeType }, opts.signal);
        uri = uploaded.uri;
        resolvedMime = uploaded.mimeType;
        uploadedName = uploaded.name;
      }
      const result = await fn({ key, keyIndex, uri, inlineBase64, mimeType: resolvedMime });
      opts.onKeyOutcome?.(key, 'used');
      return result;
    } catch (err) {
      lastError = err;
      opts.onKeyOutcome?.(key, isQuotaError(err) ? 'rate_limited' : 'used');
      if (err instanceof ApiError && err.status < 500) throw err;
      if (isQuotaError(err)) sawQuota = true;
      else if (!isKeyError(err)) {
        // transient/server error: fall over to next key
      }
    } finally {
      if (uploadedName) {
        client.files.delete({ name: uploadedName }).catch(() => undefined);
      }
    }
  }

  const exhausted = keyChainExhaustedError(lastError, sawQuota);
  throw new ApiError(exhausted.status, exhausted.status === 429 ? 'RATE_LIMITED' : 'INTERNAL_ERROR', exhausted.message);
}

const SDK_THINKING_LEVEL: Record<GeminiThinkingLevel, ThinkingLevel> = {
  minimal: ThinkingLevel.MINIMAL,
  low: ThinkingLevel.LOW,
  medium: ThinkingLevel.MEDIUM,
  high: ThinkingLevel.HIGH,
};

function toSdkThinkingConfig(tc: { thinkingLevel?: GeminiThinkingLevel; thinkingBudget?: number; includeThoughts?: boolean } | undefined): ThinkingConfig | undefined {
  if (!tc) return undefined;
  return {
    ...(tc.thinkingLevel ? { thinkingLevel: SDK_THINKING_LEVEL[tc.thinkingLevel] } : {}),
    ...(tc.thinkingBudget !== undefined ? { thinkingBudget: tc.thinkingBudget } : {}),
    ...(tc.includeThoughts !== undefined ? { includeThoughts: tc.includeThoughts } : {}),
  };
}

/** One Gemini call with key-chain and model-chain failover. */
export async function geminiGenerate(opts: GeminiGenerateOptions): Promise<GeminiGenerateResult> {
  const keys = opts.keys.filter(Boolean);
  if (!keys.length) {
    throw new ApiError(
      400,
      'VALIDATION_ERROR',
      'No Gemini API key configured. Add your key in AI settings or set GEMINI_API_KEY on the server.',
    );
  }

  let lastError: unknown = null;
  let sawQuota = false;

  // Walk the preferred models on every key first, and only then the last (lite) fallback model,
  // so one exhausted key/model never blocks the rest and quality only drops as a last resort.
  const modelChain = geminiModelChain(opts.model || DEFAULT_GEMINI_MODEL);
  const passes = modelChain.length > 2 ? [modelChain.slice(0, -1), modelChain.slice(-1)] : [modelChain];
  const attempts = passes.flatMap((models) => keys.map((key, keyIndex) => ({ models, key, keyIndex })));

  for (const { models, key, keyIndex } of attempts) {
    const client = getGeminiClient(key);
    let uploadedName: string | undefined;
    try {
      let audioPart: Part | null = null;
      if (opts.preparedAudio?.uri) {
        audioPart = createPartFromUri(opts.preparedAudio.uri, opts.preparedAudio.mimeType);
      } else if (opts.preparedAudio?.inlineBase64) {
        audioPart = { inlineData: { mimeType: opts.preparedAudio.mimeType, data: opts.preparedAudio.inlineBase64 } };
      } else if (opts.audio) {
        if (opts.audio.buffer.byteLength <= GEMINI_INLINE_AUDIO_LIMIT) {
          audioPart = { inlineData: { mimeType: opts.audio.mimeType, data: opts.audio.buffer.toString('base64') } };
        } else {
          const uploaded = await uploadAudio(client, opts.audio, opts.signal);
          audioPart = uploaded.part;
          uploadedName = uploaded.name;
        }
      }
      const parts: Part[] = [...(audioPart ? [audioPart] : []), { text: opts.prompt }];
      const wantsJson = Boolean(opts.responseSchema) || Boolean(opts.jsonMode);

      const res = await generateAcrossModelsWithThinkingFallback({
        scope: key.slice(-10),
        models,
        thinkingLevel: opts.thinkingLevel,
        thinkingBudget: opts.thinkingBudget,
        invoke: async (model, thinkingConfig, { hasFallback }) => {
          const sdkThinking = toSdkThinkingConfig(thinkingConfig);
          // When another fallback model is available, cap each attempt at 15s
          // so an overloaded model (e.g. 503 stall) fails over fast instead of
          // burning 30-60s of the user's request budget.
          const attemptTimeoutMs = opts.attemptTimeoutMs ?? (hasFallback ? 15_000 : 90_000);
          const timeoutSignal = AbortSignal.timeout(attemptTimeoutMs);
          const signal = opts.signal ? AbortSignal.any([opts.signal, timeoutSignal]) : timeoutSignal;
          const out = await client.models.generateContent({
            model,
            contents: [{ role: 'user', parts }],
            config: {
              ...(opts.system ? { systemInstruction: opts.system } : {}),
              ...(geminiAcceptsTemperature(model) ? { temperature: opts.temperature ?? 0.2 } : {}),
              ...(opts.maxOutputTokens ? { maxOutputTokens: opts.maxOutputTokens } : {}),
              ...(sdkThinking ? { thinkingConfig: sdkThinking } : {}),
              ...(wantsJson ? { responseMimeType: 'application/json' } : {}),
              ...(opts.responseSchema ? { responseSchema: opts.responseSchema as Schema } : {}),
              abortSignal: signal,
            },
          });
          const text = (out.text ?? '').trim();
          if (!text) throw new Error('Gemini returned an empty response.');
          const u = out.usageMetadata;
          return {
            text,
            usage: u
              ? {
                  promptTokens: u.promptTokenCount ?? 0,
                  completionTokens: u.candidatesTokenCount ?? 0,
                  totalTokens: u.totalTokenCount ?? 0,
                }
              : undefined,
          };
        },
      });
      opts.onKeyOutcome?.(key, 'used');
      return { text: res.text, model: res.model, keyIndex, usage: res.usage };
    } catch (err) {
      lastError = err;
      opts.onKeyOutcome?.(key, isQuotaError(err) ? 'rate_limited' : 'used');
      if (err instanceof ApiError && err.status < 500) throw err;
      if (isQuotaError(err)) sawQuota = true;
      else if (!isKeyError(err)) {
        // transient/server error: still worth trying the next key
      }
    } finally {
      if (uploadedName) {
        client.files.delete({ name: uploadedName }).catch(() => undefined);
      }
    }
  }

  const exhausted = keyChainExhaustedError(lastError, sawQuota);
  throw new ApiError(exhausted.status, exhausted.status === 429 ? 'RATE_LIMITED' : 'INTERNAL_ERROR', exhausted.message);
}

/** JSON call: structured output when a schema is given, lenient parse as a fallback. */
export async function geminiCallJson<T>(opts: GeminiGenerateOptions): Promise<{ data: T; model: string; raw: string }> {
  const res = await geminiGenerate({ ...opts, jsonMode: true });
  try {
    return { data: extractJson<T>(res.text), model: res.model, raw: res.text };
  } catch {
    throw new ApiError(502, 'INTERNAL_ERROR', 'Gemini returned malformed JSON. Try again.');
  }
}

/** Live model list for a key (generateContent-capable models only). */
export async function listGeminiModels(apiKey: string): Promise<string[]> {
  const pager = await getGeminiClient(apiKey).models.list({ config: { pageSize: 100 } });
  const ids: string[] = [];
  for await (const m of pager) {
    const actions = (m as { supportedActions?: string[] }).supportedActions ?? [];
    if (actions.length && !actions.includes('generateContent')) continue;
    const id = (m.name ?? '').replace(/^models\//, '');
    if (id.startsWith('gemini')) ids.push(id);
    if (ids.length >= 200) break;
  }
  return ids;
}
