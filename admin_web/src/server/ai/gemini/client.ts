import 'server-only';
import { GoogleGenAI, createPartFromUri, type Part, type Schema } from '@google/genai';
import {
  DEFAULT_GEMINI_MODEL,
  geminiAcceptsTemperature,
  geminiModelChain,
  isModelRejection,
} from '../../../lib/ai/gemini-models.ts';
import { ApiError } from '../../http/errors.ts';
import { extractJson } from './extract-json.ts';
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

function clientFor(apiKey: string): GoogleGenAI {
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

export interface GeminiGenerateOptions {
  keys: string[];
  model?: string | null;
  system?: string;
  /** Text prompt (appended after any audio part). */
  prompt: string;
  audio?: GeminiAudioInput;
  /** OpenAPI-style schema (`type: 'OBJECT'`). Enables JSON mode. */
  responseSchema?: unknown;
  /** Ask for JSON without a schema. */
  jsonMode?: boolean;
  temperature?: number;
  maxOutputTokens?: number;
  signal?: AbortSignal;
}

export interface GeminiGenerateResult {
  text: string;
  model: string;
  keyIndex: number;
  usage?: { promptTokens: number; completionTokens: number; totalTokens: number };
}

async function uploadAudio(client: GoogleGenAI, audio: GeminiAudioInput, signal?: AbortSignal): Promise<{ part: Part; name?: string }> {
  const blob = new Blob([new Uint8Array(audio.buffer)], { type: audio.mimeType });
  let file = await client.files.upload({
    file: blob,
    config: { mimeType: audio.mimeType, displayName: audio.fileName.slice(0, 120), abortSignal: signal },
  });
  for (let i = 0; i < 60 && file.state === 'PROCESSING' && file.name; i++) {
    await new Promise((r) => setTimeout(r, 2000));
    file = await client.files.get({ name: file.name });
  }
  if (file.state === 'FAILED' || !file.uri) {
    throw new ApiError(502, 'INTERNAL_ERROR', 'Gemini could not process the uploaded audio file.');
  }
  return { part: createPartFromUri(file.uri, file.mimeType || audio.mimeType), name: file.name };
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

  for (const [keyIndex, key] of keys.entries()) {
    const client = clientFor(key);
    let uploadedName: string | undefined;
    try {
      let audioPart: Part | null = null;
      if (opts.audio) {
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

      for (const model of geminiModelChain(opts.model || DEFAULT_GEMINI_MODEL)) {
        try {
          const res = await client.models.generateContent({
            model,
            contents: [{ role: 'user', parts }],
            config: {
              ...(opts.system ? { systemInstruction: opts.system } : {}),
              ...(geminiAcceptsTemperature(model) ? { temperature: opts.temperature ?? 0.2 } : {}),
              ...(opts.maxOutputTokens ? { maxOutputTokens: opts.maxOutputTokens } : {}),
              ...(wantsJson ? { responseMimeType: 'application/json' } : {}),
              ...(opts.responseSchema ? { responseSchema: opts.responseSchema as Schema } : {}),
              ...(opts.signal ? { abortSignal: opts.signal } : {}),
            },
          });
          const text = (res.text ?? '').trim();
          if (!text) throw new Error('Gemini returned an empty response.');
          const u = res.usageMetadata;
          return {
            text,
            model,
            keyIndex,
            usage: u
              ? {
                  promptTokens: u.promptTokenCount ?? 0,
                  completionTokens: u.candidatesTokenCount ?? 0,
                  totalTokens: u.totalTokenCount ?? 0,
                }
              : undefined,
          };
        } catch (err) {
          lastError = err;
          if (isModelRejection(err)) continue; // same key, next model id
          throw err; // decide at key level
        }
      }
    } catch (err) {
      lastError = err;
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
  const pager = await clientFor(apiKey).models.list({ config: { pageSize: 100 } });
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
