import 'server-only';
import {
  ANALYSIS_SYSTEM_PROMPT,
  GEMINI_ANALYSIS_SCHEMA,
  GEMINI_TRANSCRIPTION_SCHEMA,
  OVERVIEW_SYSTEM_PROMPT,
  buildAnalysisUserPrompt,
  buildOverviewUserPrompt,
  transcriptionSystemPrompt,
  transcriptRewriteSystemPrompt,
} from '../../lib/ai/prompts';
import {
  AI_PROVIDERS,
  type AiProviderKey,
  type MeetingAnalysisData,
  type MeetingLanguage,
  type TranscriptData,
  type TranscriptSegment,
} from '../../lib/ai/types';
import { ApiError } from '../http/errors.ts';
import { assertSafeExternalUrl } from './ssrf.ts';

const MAX_RESPONSE_BYTES = 8 * 1024 * 1024;
const GEMINI_INLINE_LIMIT = 14 * 1024 * 1024;
const WHISPER_MAX_BYTES = 24 * 1024 * 1024;

export interface ResolvedAiExecutionConfig {
  provider: AiProviderKey;
  apiKey: string;
  baseUrl: string;
  transcriptionModel: string;
  analysisModel: string;
}

function stripJsonFences(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith('```')) {
    return trimmed.replace(/^```(?:json)?\s*/i, '').replace(/```$/, '').trim();
  }
  return trimmed;
}

function parseJsonObject<T>(raw: string): T {
  return JSON.parse(stripJsonFences(raw)) as T;
}

async function safeExternalFetch(url: string, init: RequestInit): Promise<{ status: number; ok: boolean; text: string; json: unknown }> {
  const allowLocalhost =
    process.env.NODE_ENV === 'development' || process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATOR === 'true';
  let parsed: URL;
  try {
    parsed = await assertSafeExternalUrl(url, { allowLocalhost });
  } catch (err) {
    throw new ApiError(400, 'BAD_REQUEST', err instanceof Error ? err.message : 'Disallowed AI URL.');
  }

  const res = await fetch(parsed.toString(), {
    ...init,
    redirect: 'error',
    signal: AbortSignal.timeout(120_000),
  });
  const buf = await res.arrayBuffer();
  if (buf.byteLength > MAX_RESPONSE_BYTES) {
    throw new ApiError(502, 'INTERNAL_ERROR', 'AI provider response exceeded 8 MB limit.');
  }
  const text = Buffer.from(buf).toString('utf8');
  let json: unknown = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }
  return { status: res.status, ok: res.ok, text, json };
}

function resolveCompatBase(cfg: ResolvedAiExecutionConfig): string {
  const raw = (cfg.baseUrl || AI_PROVIDERS[cfg.provider].defaultBaseUrl).trim().replace(/\/+$/, '');
  if (!raw) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Base URL is required for custom provider.');
  }
  return raw;
}

async function geminiGenerate(opts: {
  apiKey: string;
  model: string;
  system: string;
  parts: unknown[];
  responseSchema?: unknown;
}): Promise<string> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(opts.model)}:generateContent?key=${encodeURIComponent(opts.apiKey)}`;
  const res = await safeExternalFetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: opts.system }] },
      contents: [{ role: 'user', parts: opts.parts }],
      generationConfig: {
        temperature: 0.2,
        ...(opts.responseSchema
          ? { responseMimeType: 'application/json', responseSchema: opts.responseSchema }
          : {}),
      },
    }),
  });
  const json = (res.json ?? {}) as Record<string, unknown>;
  if (!res.ok) {
    const errMsg = (json.error as { message?: string } | undefined)?.message || res.text || `Gemini HTTP ${res.status}`;
    throw new ApiError(502, 'BAD_REQUEST', errMsg);
  }
  const candidates = json.candidates as Array<{ content?: { parts?: Array<{ text?: string }> } }> | undefined;
  const text = candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';
  if (!text) throw new ApiError(502, 'INTERNAL_ERROR', 'Gemini returned an empty response.');
  return text;
}

async function geminiUploadBuffer(
  apiKey: string,
  buffer: Buffer,
  fileName: string,
  mimeType: string,
): Promise<string> {
  const startRes = await fetch(
    `https://generativelanguage.googleapis.com/upload/v1beta/files?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: {
        'X-Goog-Upload-Protocol': 'resumable',
        'X-Goog-Upload-Command': 'start',
        'X-Goog-Upload-Header-Content-Length': String(buffer.byteLength),
        'X-Goog-Upload-Header-Content-Type': mimeType,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ file: { display_name: fileName } }),
      redirect: 'error',
    },
  );
  if (!startRes.ok) {
    throw new ApiError(502, 'INTERNAL_ERROR', `Gemini file upload start failed (${startRes.status}).`);
  }
  const uploadUrl = startRes.headers.get('x-goog-upload-url');
  if (!uploadUrl) throw new ApiError(502, 'INTERNAL_ERROR', 'Gemini did not return upload URL.');
  await assertSafeExternalUrl(uploadUrl);

  const upRes = await fetch(uploadUrl, {
    method: 'POST',
    headers: {
      'Content-Length': String(buffer.byteLength),
      'X-Goog-Upload-Offset': '0',
      'X-Goog-Upload-Command': 'upload, finalize',
    },
    body: new Uint8Array(buffer),
    redirect: 'error',
  });
  if (!upRes.ok) throw new ApiError(502, 'INTERNAL_ERROR', `Gemini upload finalize failed (${upRes.status}).`);
  const meta = (await upRes.json()) as { file?: { uri?: string; name?: string; state?: string } };
  let fileUri = meta.file?.uri;
  const fileNameId = meta.file?.name;
  let state = meta.file?.state;

  for (let i = 0; i < 20 && state === 'PROCESSING' && fileNameId; i++) {
    await new Promise((r) => setTimeout(r, 2000));
    const check = await safeExternalFetch(
      `https://generativelanguage.googleapis.com/v1beta/${fileNameId}?key=${encodeURIComponent(apiKey)}`,
      { method: 'GET' },
    );
    if (check.ok && check.json && typeof check.json === 'object') {
      const next = check.json as { uri?: string; state?: string };
      fileUri = next.uri ?? fileUri;
      state = next.state;
    }
  }
  if (!fileUri || state === 'FAILED') {
    throw new ApiError(502, 'INTERNAL_ERROR', 'Gemini failed to process audio.');
  }
  return fileUri;
}

export async function chatWithProvider(opts: {
  cfg: ResolvedAiExecutionConfig;
  model: string;
  system: string;
  user: string;
  jsonMode?: boolean;
  geminiSchema?: unknown;
}): Promise<string> {
  const { cfg } = opts;
  if (cfg.provider === 'gemini') {
    return geminiGenerate({
      apiKey: cfg.apiKey,
      model: opts.model,
      system: opts.system,
      parts: [{ text: opts.user }],
      responseSchema: opts.geminiSchema,
    });
  }

  if (cfg.provider === 'anthropic') {
    const base = resolveCompatBase(cfg);
    const res = await safeExternalFetch(`${base}/v1/messages`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': cfg.apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: opts.model,
        max_tokens: 4096,
        temperature: 0.2,
        system: opts.system,
        messages: [{ role: 'user', content: opts.user }],
      }),
    });
    if (!res.ok) {
      const msg = (res.json as { error?: { message?: string } } | null)?.error?.message || res.text || `HTTP ${res.status}`;
      throw new ApiError(502, 'BAD_REQUEST', msg);
    }
    const content = (res.json as { content?: Array<{ text?: string }> } | null)?.content ?? [];
    const text = content.map((c) => c.text ?? '').join('').trim();
    if (!text) throw new ApiError(502, 'INTERNAL_ERROR', 'Anthropic returned an empty response.');
    return text;
  }

  const base = resolveCompatBase(cfg);
  const res = await safeExternalFetch(`${base}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${cfg.apiKey}`,
    },
    body: JSON.stringify({
      model: opts.model,
      temperature: 0.2,
      ...(opts.jsonMode ? { response_format: { type: 'json_object' } } : {}),
      messages: [
        { role: 'system', content: opts.system },
        { role: 'user', content: opts.user },
      ],
    }),
  });
  if (!res.ok) {
    const msg = (res.json as { error?: { message?: string } } | null)?.error?.message || res.text || `HTTP ${res.status}`;
    throw new ApiError(502, 'BAD_REQUEST', msg);
  }
  const choices = (res.json as { choices?: Array<{ message?: { content?: string } }> } | null)?.choices ?? [];
  const text = choices[0]?.message?.content?.trim() ?? '';
  if (!text) throw new ApiError(502, 'INTERNAL_ERROR', 'Provider returned an empty response.');
  return text;
}

export async function listProviderModelsServer(cfg: ResolvedAiExecutionConfig): Promise<string[]> {
  const fallback = [...AI_PROVIDERS[cfg.provider].fallbackModels];
  if (!cfg.apiKey) return fallback;

  try {
    if (cfg.provider === 'gemini') {
      const res = await safeExternalFetch(
        `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(cfg.apiKey)}`,
        { method: 'GET' },
      );
      if (!res.ok) return fallback;
      const json = (res.json ?? {}) as {
        models?: Array<{ name?: string; supportedGenerationMethods?: string[] }>;
      };
      const ids = (json.models ?? [])
        .filter((m) => (m.supportedGenerationMethods ?? []).includes('generateContent'))
        .map((m) => (m.name ?? '').replace(/^models\//, ''))
        .filter(Boolean);
      return ids.length ? ids : fallback;
    }

    if (cfg.provider === 'anthropic') {
      const base = resolveCompatBase(cfg);
      const res = await safeExternalFetch(`${base}/v1/models`, {
        method: 'GET',
        headers: { 'x-api-key': cfg.apiKey, 'anthropic-version': '2023-06-01' },
      });
      if (!res.ok) return fallback;
      const ids = ((res.json as { data?: Array<{ id?: string }> } | null)?.data ?? [])
        .map((m) => m.id ?? '')
        .filter(Boolean);
      return ids.length ? ids : fallback;
    }

    const base = resolveCompatBase(cfg);
    const res = await safeExternalFetch(`${base}/models`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${cfg.apiKey}` },
    });
    if (!res.ok) return fallback;
    const ids = ((res.json as { data?: Array<{ id?: string }> } | null)?.data ?? [])
      .map((m) => m.id ?? '')
      .filter(Boolean)
      .sort();
    return ids.length ? ids : fallback;
  } catch {
    return fallback;
  }
}

export async function transcribeBufferServer(opts: {
  cfg: ResolvedAiExecutionConfig;
  audioBuffer: Buffer;
  fileName: string;
  mimeType: string;
  language: MeetingLanguage;
}): Promise<TranscriptData> {
  const { cfg, audioBuffer, fileName, mimeType, language } = opts;
  const meta = AI_PROVIDERS[cfg.provider];
  if (!meta.supportsAudioTranscription) {
    throw new ApiError(400, 'BAD_REQUEST', `${meta.label} does not support audio transcription.`);
  }

  if (cfg.provider === 'gemini') {
    const model = cfg.transcriptionModel || meta.defaultModel;
    let audioPart: unknown;
    if (audioBuffer.byteLength <= GEMINI_INLINE_LIMIT) {
      audioPart = { inlineData: { mimeType, data: audioBuffer.toString('base64') } };
    } else {
      const fileUri = await geminiUploadBuffer(cfg.apiKey, audioBuffer, fileName, mimeType);
      audioPart = { fileData: { mimeType, fileUri } };
    }
    const raw = await geminiGenerate({
      apiKey: cfg.apiKey,
      model,
      system: transcriptionSystemPrompt(language),
      parts: [audioPart, { text: 'Transcribe this meeting recording.' }],
      responseSchema: GEMINI_TRANSCRIPTION_SCHEMA,
    });
    const parsed = parseJsonObject<Omit<TranscriptData, 'fullText'>>(raw);
    const segments = Array.isArray(parsed.segments) ? parsed.segments : [];
    const fullText = segments.map((s) => `[${s.start}] ${s.speaker}: ${s.text}`).join('\n');
    return {
      language: parsed.language ?? language,
      speakers: parsed.speakers ?? [],
      segments,
      fullText: fullText || 'No speech detected.',
      voiceAnalysis: parsed.voiceAnalysis,
    };
  }

  if (audioBuffer.byteLength > WHISPER_MAX_BYTES) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Audio exceeds 24 MB Whisper limit. Use Gemini for larger audio files.');
  }

  const sttModel = meta.speechToTextModel ?? 'whisper-1';
  const base = resolveCompatBase(cfg);
  const form = new FormData();
  form.append('file', new Blob([new Uint8Array(audioBuffer)], { type: mimeType }), fileName);
  form.append('model', sttModel);
  form.append('response_format', 'verbose_json');

  const sttRes = await safeExternalFetch(`${base}/audio/transcriptions`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${cfg.apiKey}` },
    body: form,
  });
  if (!sttRes.ok) {
    const msg = (sttRes.json as { error?: { message?: string } } | null)?.error?.message || sttRes.text || `HTTP ${sttRes.status}`;
    throw new ApiError(502, 'BAD_REQUEST', msg);
  }
  const sttJson = (sttRes.json ?? {}) as {
    text?: string;
    language?: string;
    segments?: Array<{ start?: number; end?: number; text?: string }>;
  };
  let segments: TranscriptSegment[] = (sttJson.segments ?? []).map((s) => {
    const fmt = (sec = 0) => {
      const m = Math.floor(sec / 60);
      const r = Math.floor(sec % 60);
      return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
    };
    return {
      start: fmt(s.start),
      end: s.end != null ? fmt(s.end) : undefined,
      speaker: 'Speaker 1',
      text: (s.text ?? '').trim(),
    };
  });
  if (segments.length === 0 && sttJson.text) {
    segments = [{ start: '00:00', speaker: 'Speaker 1', text: sttJson.text.trim() }];
  }

  if (language !== 'auto' && segments.length > 0) {
    try {
      const rewrittenRaw = await chatWithProvider({
        cfg,
        model: cfg.analysisModel || meta.defaultModel,
        system: transcriptRewriteSystemPrompt(language),
        user: JSON.stringify(segments.map((s, i) => ({ i, text: s.text }))),
        jsonMode: true,
      });
      const rewritten = parseJsonObject<{ segments?: Array<{ i: number; text: string }> }>(rewrittenRaw);
      const map = new Map((rewritten.segments ?? []).map((item) => [item.i, item.text]));
      segments = segments.map((s, i) => ({ ...s, text: map.get(i) ?? s.text }));
    } catch {
      // Keep original segments
    }
  }

  const fullText = segments.map((s) => `[${s.start}] ${s.speaker}: ${s.text}`).join('\n');
  return {
    language: sttJson.language ?? language,
    speakers: ['Speaker 1'],
    segments,
    fullText: fullText || sttJson.text || 'No speech detected.',
  };
}

export async function analyzeTranscriptServer(opts: {
  cfg: ResolvedAiExecutionConfig;
  transcriptText: string;
  language: MeetingLanguage;
  context?: {
    projectName?: string;
    projectDescription?: string;
    leadName?: string;
    existingOverview?: string;
  };
}): Promise<MeetingAnalysisData> {
  const raw = await chatWithProvider({
    cfg: opts.cfg,
    model: opts.cfg.analysisModel || AI_PROVIDERS[opts.cfg.provider].defaultModel,
    system: ANALYSIS_SYSTEM_PROMPT,
    user: buildAnalysisUserPrompt({
      transcript: opts.transcriptText,
      language: opts.language,
      ...opts.context,
    }),
    jsonMode: opts.cfg.provider !== 'anthropic',
    geminiSchema: opts.cfg.provider === 'gemini' ? GEMINI_ANALYSIS_SCHEMA : undefined,
  });
  return parseJsonObject<MeetingAnalysisData>(raw);
}

export async function generateProjectOverviewServer(opts: {
  cfg: ResolvedAiExecutionConfig;
  project: Record<string, unknown>;
  analyses: Array<Record<string, unknown>>;
}): Promise<string> {
  return chatWithProvider({
    cfg: opts.cfg,
    model: opts.cfg.analysisModel || AI_PROVIDERS[opts.cfg.provider].defaultModel,
    system: OVERVIEW_SYSTEM_PROMPT,
    user: buildOverviewUserPrompt(JSON.stringify(opts.project), JSON.stringify(opts.analyses)),
  });
}

export async function convertTranscriptLanguageServer(opts: {
  cfg: ResolvedAiExecutionConfig;
  segments: TranscriptSegment[];
  targetLanguage: MeetingLanguage;
}): Promise<TranscriptSegment[]> {
  if (!opts.segments.length) return [];
  const raw = await chatWithProvider({
    cfg: opts.cfg,
    model: opts.cfg.analysisModel || AI_PROVIDERS[opts.cfg.provider].defaultModel,
    system: transcriptRewriteSystemPrompt(opts.targetLanguage),
    user: JSON.stringify(opts.segments.map((s, i) => ({ i, text: s.text }))),
    jsonMode: opts.cfg.provider !== 'anthropic',
  });
  const parsed = parseJsonObject<{ segments?: Array<{ i: number; text: string }> }>(raw);
  const map = new Map((parsed.segments ?? []).map((item) => [item.i, item.text]));
  return opts.segments.map((s, i) => ({ ...s, text: map.get(i) ?? s.text }));
}
