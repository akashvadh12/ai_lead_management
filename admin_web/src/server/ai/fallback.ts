import 'server-only';
/**
 * Optional non-Gemini providers, used only after every Gemini key and model is exhausted.
 *  - Text steps (part notes, merge, plan sections): OpenAI and Anthropic.
 *  - Audio parts: OpenAI transcription (whisper-1) only; Anthropic has no audio input.
 * Configure with env: OPENAI_API_KEY / ANTHROPIC_API_KEY (comma-separated lists allowed),
 * optional OPENAI_MODEL, ANTHROPIC_MODEL, OPENAI_BASE_URL, OPENAI_TRANSCRIBE_MODEL.
 */
import { ApiError } from '../http/errors.ts';
import { splitKeyList } from './gemini/key-chain.ts';
import { extractJson } from './gemini/extract-json.ts';
import { geminiCallJson, type GeminiGenerateOptions } from './gemini/client.ts';
import { runWithProviders, withSchemaInstruction, type ProviderAttempt } from './fallback-core.ts';
import { formatTimestamp } from '../../lib/ai/chunking.ts';
import type { TranscriptData } from '../../lib/ai/types.ts';
import { normalizeTranscriptSpeakers } from '../../lib/speakers.ts';

const OPENAI_BASE = () => (process.env.OPENAI_BASE_URL?.trim() || 'https://api.openai.com/v1').replace(/\/+$/, '');
const openaiKeys = () => splitKeyList(process.env.OPENAI_API_KEY);
const anthropicKeys = () => splitKeyList(process.env.ANTHROPIC_API_KEY);

export function fallbackProvidersConfigured(): { openai: boolean; anthropic: boolean } {
  return { openai: openaiKeys().length > 0, anthropic: anthropicKeys().length > 0 };
}

interface TextReq {
  system: string;
  prompt: string;
  schema?: unknown;
  maxOutputTokens?: number;
  timeoutMs: number;
}

async function httpJson(url: string, init: RequestInit, timeoutMs: number): Promise<any> {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(timeoutMs) });
  const body = await res.text();
  if (!res.ok) {
    const err = new Error(`${res.status} ${body.slice(0, 300)}`) as Error & { status: number };
    err.status = res.status;
    throw err;
  }
  return JSON.parse(body);
}

async function openaiText(req: TextReq): Promise<string> {
  let last: unknown = new Error('OpenAI is not configured.');
  for (const key of openaiKeys()) {
    try {
      const out = await httpJson(
        `${OPENAI_BASE()}/chat/completions`,
        {
          method: 'POST',
          headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
          body: JSON.stringify({
            model: process.env.OPENAI_MODEL?.trim() || 'gpt-4o-mini',
            messages: [
              { role: 'system', content: req.system },
              { role: 'user', content: withSchemaInstruction(req.prompt, req.schema) },
            ],
            response_format: { type: 'json_object' },
            ...(req.maxOutputTokens ? { max_completion_tokens: Math.min(req.maxOutputTokens, 16_384) } : {}),
          }),
        },
        req.timeoutMs,
      );
      const text = String(out?.choices?.[0]?.message?.content ?? '').trim();
      if (text) return text;
      last = new Error('OpenAI returned an empty response.');
    } catch (err) {
      last = err;
    }
  }
  throw last;
}

async function anthropicText(req: TextReq): Promise<string> {
  let last: unknown = new Error('Anthropic is not configured.');
  for (const key of anthropicKeys()) {
    try {
      const out = await httpJson(
        'https://api.anthropic.com/v1/messages',
        {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
          body: JSON.stringify({
            model: process.env.ANTHROPIC_MODEL?.trim() || 'claude-3-5-haiku-latest',
            max_tokens: Math.min(req.maxOutputTokens ?? 8192, 8192),
            system: req.system,
            messages: [{ role: 'user', content: withSchemaInstruction(req.prompt, req.schema) }],
          }),
        },
        req.timeoutMs,
      );
      const text = String((out?.content ?? []).map((c: { text?: string }) => c?.text ?? '').join('')).trim();
      if (text) return text;
      last = new Error('Anthropic returned an empty response.');
    } catch (err) {
      last = err;
    }
  }
  throw last;
}

/** Gemini first (all keys and models); then OpenAI / Anthropic when configured. Text-only calls. */
export async function callJsonWithFallback<T>(
  opts: GeminiGenerateOptions,
): Promise<{ data: T; model: string; raw: string }> {
  const req: TextReq = {
    system: opts.system ?? '',
    prompt: opts.prompt,
    schema: opts.responseSchema,
    maxOutputTokens: opts.maxOutputTokens,
    timeoutMs: Math.max(30_000, opts.attemptTimeoutMs ?? 90_000),
  };
  const attempts: Array<ProviderAttempt<{ data: T; model: string; raw: string }>> = [];
  const parse = (name: string, run: () => Promise<string>) => async () => {
    const raw = await run();
    try {
      return { data: extractJson<T>(raw), model: name, raw };
    } catch {
      throw new ApiError(502, 'INTERNAL_ERROR', `${name} returned malformed JSON.`);
    }
  };
  if (openaiKeys().length) attempts.push({ name: 'openai', run: parse(`openai:${process.env.OPENAI_MODEL?.trim() || 'gpt-4o-mini'}`, () => openaiText(req)) });
  if (anthropicKeys().length) attempts.push({ name: 'anthropic', run: parse(`anthropic:${process.env.ANTHROPIC_MODEL?.trim() || 'claude-3-5-haiku-latest'}`, () => anthropicText(req)) });
  return runWithProviders(() => geminiCallJson<T>(opts), attempts);
}

/** OpenAI transcription of one audio part (mp3 buffer). Returns chunk-relative segments. */
export async function openaiTranscribePart(buf: Buffer, language: string): Promise<TranscriptData> {
  let last: unknown = new Error('OpenAI is not configured.');
  for (const key of openaiKeys()) {
    try {
      const form = new FormData();
      form.append('file', new Blob([new Uint8Array(buf)], { type: 'audio/mpeg' }), 'part.mp3');
      form.append('model', process.env.OPENAI_TRANSCRIBE_MODEL?.trim() || 'whisper-1');
      form.append('response_format', 'verbose_json');
      if (language === 'en' || language === 'hi') form.append('language', language);
      const res = await fetch(`${OPENAI_BASE()}/audio/transcriptions`, {
        method: 'POST',
        headers: { authorization: `Bearer ${key}` },
        body: form,
        signal: AbortSignal.timeout(150_000),
      });
      const body = await res.text();
      if (!res.ok) {
        const err = new Error(`${res.status} ${body.slice(0, 300)}`) as Error & { status: number };
        err.status = res.status;
        throw err;
      }
      const out = JSON.parse(body) as { segments?: Array<{ start: number; end: number; text: string }> };
      const segments = (out.segments ?? [])
        .filter((s) => s.text?.trim())
        .map((s) => ({ start: formatTimestamp(s.start), end: formatTimestamp(s.end), speaker: 'Speaker 1', text: s.text.trim() }));
      const normalized = normalizeTranscriptSpeakers({ segments, speakers: ['Speaker 1'] });
      return {
        language,
        speakers: normalized.speakers,
        segments: normalized.segments as TranscriptData['segments'],
        fullText: '',
        speakerMap: normalized.speakerMap,
      };
    } catch (err) {
      last = err;
    }
  }
  throw last;
}

/** Gemini part transcription (all keys/models) with the OpenAI audio fallback when configured. */
export function transcribeJsonWithFallback<R extends { data: Omit<TranscriptData, 'fullText'> }>(
  primary: () => Promise<R>,
  buf: Buffer,
  language: string,
): Promise<{ data: Omit<TranscriptData, 'fullText'> }> {
  const attempts: Array<ProviderAttempt<{ data: Omit<TranscriptData, 'fullText'> }>> = openaiKeys().length
    ? [{ name: 'openai', run: async () => ({ data: await openaiTranscribePart(buf, language) }) }]
    : [];
  return runWithProviders(primary, attempts);
}
