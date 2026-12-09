import { httpsCallable } from 'firebase/functions';

import { functions } from '@/app/firebase';
import {
  ANALYSIS_SYSTEM_PROMPT,
  buildAnalysisUserPrompt,
  buildOverviewUserPrompt,
  GEMINI_ANALYSIS_SCHEMA,
  GEMINI_TRANSCRIPTION_SCHEMA,
  OVERVIEW_SYSTEM_PROMPT,
  transcriptionSystemPrompt,
  transcriptRewriteSystemPrompt,
} from './prompts';
import { getActiveApiKey } from './settings';
import {
  AI_PROVIDERS,
  type AiSettingsState,
  type MeetingAnalysisData,
  type MeetingLanguage,
  type TranscriptData,
  type TranscriptSegment,
} from './types';

interface ProxyResponse {
  status: number;
  ok: boolean;
  data: unknown;
  text?: string;
}

const GEMINI_INLINE_LIMIT = 14 * 1024 * 1024;
const WHISPER_PROXY_LIMIT = 18 * 1024 * 1024;

async function blobToBase64(blob: Blob): Promise<string> {
  const buf = await blob.arrayBuffer();
  const bytes = new Uint8Array(buf);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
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

export function transcriptToPromptText(t: TranscriptData): string {
  if (t.segments.length > 0) {
    return t.segments.map((s) => `[${s.start}] ${s.speaker}: ${s.text}`).join('\n');
  }
  return t.fullText;
}

export function buildTranscriptFromText(text: string, language?: string): TranscriptData {
  const clean = text.trim();
  const lines = clean.split(/\r?\n/).filter((l) => l.trim().length > 0);
  const segments: TranscriptSegment[] = lines.map((line, idx) => ({
    start: `00:${String(Math.min(idx * 10, 59)).padStart(2, '0')}`,
    speaker: 'Transcript',
    text: line.trim(),
  }));
  return {
    language,
    speakers: ['Transcript'],
    segments,
    fullText: clean,
  };
}

async function callProxy(payload: Record<string, unknown>): Promise<ProxyResponse> {
  const fn = httpsCallable<Record<string, unknown>, ProxyResponse>(functions, 'proxyAiRequest');
  const res = await fn(payload);
  return res.data;
}

function requireKey(settings: AiSettingsState): string {
  const key = getActiveApiKey(settings);
  if (!key) {
    throw new Error(`Add your ${AI_PROVIDERS[settings.provider].label} API key in AI Providers (BYOK) settings first.`);
  }
  return key;
}

function compatBaseUrl(settings: AiSettingsState): string {
  const raw = (settings.baseUrl || AI_PROVIDERS[settings.provider].defaultBaseUrl).trim().replace(/\/+$/, '');
  if (!raw) throw new Error('Base URL is required for the selected custom provider.');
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
  const res = await fetch(url, {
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
  const json = (await res.json()) as Record<string, unknown>;
  if (!res.ok) {
    const errMsg = (json.error as { message?: string } | undefined)?.message || `Gemini HTTP ${res.status}`;
    throw new Error(errMsg);
  }
  const candidates = json.candidates as Array<{ content?: { parts?: Array<{ text?: string }> } }> | undefined;
  const text = candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';
  if (!text) throw new Error('Gemini returned an empty response.');
  return text;
}

async function geminiUploadAudio(apiKey: string, audioBlob: Blob, fileName: string, mimeType: string): Promise<string> {
  const startRes = await fetch(
    `https://generativelanguage.googleapis.com/upload/v1beta/files?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: {
        'X-Goog-Upload-Protocol': 'resumable',
        'X-Goog-Upload-Command': 'start',
        'X-Goog-Upload-Header-Content-Length': String(audioBlob.size),
        'X-Goog-Upload-Header-Content-Type': mimeType,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ file: { display_name: fileName } }),
    },
  );
  if (!startRes.ok) throw new Error(`Gemini file upload start failed (${startRes.status}).`);
  const uploadUrl = startRes.headers.get('x-goog-upload-url');
  if (!uploadUrl) throw new Error('Gemini did not return an upload URL.');

  const upRes = await fetch(uploadUrl, {
    method: 'POST',
    headers: {
      'Content-Length': String(audioBlob.size),
      'X-Goog-Upload-Offset': '0',
      'X-Goog-Upload-Command': 'upload, finalize',
    },
    body: audioBlob,
  });
  if (!upRes.ok) throw new Error(`Gemini file upload failed (${upRes.status}).`);
  const meta = (await upRes.json()) as { file?: { uri?: string; name?: string; state?: string } };
  let fileUri = meta.file?.uri;
  const fileNameId = meta.file?.name;
  let state = meta.file?.state;

  for (let i = 0; i < 20 && state === 'PROCESSING' && fileNameId; i++) {
    await new Promise((r) => setTimeout(r, 2000));
    const check = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/${fileNameId}?key=${encodeURIComponent(apiKey)}`,
    );
    if (check.ok) {
      const next = (await check.json()) as { uri?: string; state?: string };
      fileUri = next.uri ?? fileUri;
      state = next.state;
    }
  }
  if (!fileUri || state === 'FAILED') throw new Error('Gemini failed to process the uploaded audio.');
  return fileUri;
}

async function chatText(opts: {
  settings: AiSettingsState;
  model: string;
  system: string;
  user: string;
  jsonMode?: boolean;
  geminiSchema?: unknown;
}): Promise<string> {
  const { settings } = opts;
  const apiKey = requireKey(settings);

  if (settings.provider === 'gemini') {
    return geminiGenerate({
      apiKey,
      model: opts.model,
      system: opts.system,
      parts: [{ text: opts.user }],
      responseSchema: opts.geminiSchema,
    });
  }

  if (settings.provider === 'anthropic') {
    const base = compatBaseUrl(settings);
    const res = await callProxy({
      url: `${base}/v1/messages`,
      method: 'POST',
      headers: {
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: {
        model: opts.model,
        max_tokens: 4096,
        temperature: 0.2,
        system: opts.system,
        messages: [{ role: 'user', content: opts.user }],
      },
    });
    if (!res.ok) {
      const msg = (res.data as { error?: { message?: string } } | null)?.error?.message || res.text || `HTTP ${res.status}`;
      throw new Error(msg);
    }
    const content = (res.data as { content?: Array<{ text?: string }> } | null)?.content ?? [];
    const text = content.map((c) => c.text ?? '').join('').trim();
    if (!text) throw new Error('Anthropic returned an empty response.');
    return text;
  }

  const base = compatBaseUrl(settings);
  const res = await callProxy({
    url: `${base}/chat/completions`,
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}` },
    body: {
      model: opts.model,
      temperature: 0.2,
      ...(opts.jsonMode ? { response_format: { type: 'json_object' } } : {}),
      messages: [
        { role: 'system', content: opts.system },
        { role: 'user', content: opts.user },
      ],
    },
  });
  if (!res.ok) {
    const msg = (res.data as { error?: { message?: string } } | null)?.error?.message || res.text || `HTTP ${res.status}`;
    throw new Error(msg);
  }
  const choices = (res.data as { choices?: Array<{ message?: { content?: string } }> } | null)?.choices ?? [];
  const text = choices[0]?.message?.content?.trim() ?? '';
  if (!text) throw new Error('Provider returned an empty response.');
  return text;
}

export async function fetchProviderModels(settings: AiSettingsState): Promise<string[]> {
  const apiKey = getActiveApiKey(settings);
  const fallback = [...AI_PROVIDERS[settings.provider].fallbackModels];
  if (!apiKey) return fallback;

  try {
    if (settings.provider === 'gemini') {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`,
      );
      if (!res.ok) return fallback;
      const json = (await res.json()) as {
        models?: Array<{ name?: string; supportedGenerationMethods?: string[] }>;
      };
      const ids = (json.models ?? [])
        .filter((m) => (m.supportedGenerationMethods ?? []).includes('generateContent'))
        .map((m) => (m.name ?? '').replace(/^models\//, ''))
        .filter(Boolean);
      return ids.length ? ids : fallback;
    }

    if (settings.provider === 'anthropic') {
      const base = compatBaseUrl(settings);
      const res = await callProxy({
        url: `${base}/v1/models`,
        method: 'GET',
        headers: { 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' },
      });
      if (!res.ok) return fallback;
      const ids = ((res.data as { data?: Array<{ id?: string }> } | null)?.data ?? [])
        .map((m) => m.id ?? '')
        .filter(Boolean);
      return ids.length ? ids : fallback;
    }

    const base = compatBaseUrl(settings);
    const res = await callProxy({
      url: `${base}/models`,
      method: 'GET',
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    if (!res.ok) return fallback;
    const ids = ((res.data as { data?: Array<{ id?: string }> } | null)?.data ?? [])
      .map((m) => m.id ?? '')
      .filter(Boolean)
      .sort();
    return ids.length ? ids : fallback;
  } catch {
    return fallback;
  }
}

export async function testAiConnection(settings: AiSettingsState): Promise<string> {
  const reply = await chatText({
    settings,
    model: settings.analysisModel || AI_PROVIDERS[settings.provider].defaultModel,
    system: 'You are a connectivity probe.',
    user: 'Reply with the single word OK.',
  });
  return reply.slice(0, 60);
}

export async function transcribeAudioWithAi(opts: {
  settings: AiSettingsState;
  audioBlob: Blob;
  fileName: string;
  mimeType: string;
  language: MeetingLanguage;
  onProgress?: (label: string) => void;
}): Promise<TranscriptData> {
  const { settings, audioBlob, fileName, mimeType, language, onProgress } = opts;
  const apiKey = requireKey(settings);
  const meta = AI_PROVIDERS[settings.provider];

  if (!meta.supportsAudioTranscription) {
    throw new Error(`${meta.label} does not support audio transcription. Select Gemini, OpenAI, or Groq.`);
  }

  if (settings.provider === 'gemini') {
    const model = settings.transcriptionModel || meta.defaultModel;
    let audioPart: unknown;
    if (audioBlob.size <= GEMINI_INLINE_LIMIT) {
      onProgress?.('Encoding audio for Gemini…');
      const b64 = await blobToBase64(audioBlob);
      audioPart = { inlineData: { mimeType, data: b64 } };
    } else {
      onProgress?.('Uploading audio to Gemini Files API…');
      const fileUri = await geminiUploadAudio(apiKey, audioBlob, fileName, mimeType);
      audioPart = { fileData: { mimeType, fileUri } };
    }
    onProgress?.('Transcribing audio with Gemini…');
    const raw = await geminiGenerate({
      apiKey,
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

  // OpenAI / Groq / Custom Whisper endpoint via proxy
  if (audioBlob.size > WHISPER_PROXY_LIMIT) {
    throw new Error('Audio exceeds 18 MB proxy limit for Whisper. Use Gemini for large recordings up to 100 MB.');
  }
  const sttModel = meta.speechToTextModel ?? 'whisper-1';
  const base = compatBaseUrl(settings);
  onProgress?.(`Transcribing audio with ${sttModel}…`);
  const fileBase64 = await blobToBase64(audioBlob);
  const sttRes = await callProxy({
    url: `${base}/audio/transcriptions`,
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}` },
    multipartAudio: {
      fileBase64,
      fileName,
      mimeType,
      fields: {
        model: sttModel,
        response_format: 'verbose_json',
      },
    },
  });
  if (!sttRes.ok) {
    const msg = (sttRes.data as { error?: { message?: string } } | null)?.error?.message || sttRes.text || `HTTP ${sttRes.status}`;
    throw new Error(msg);
  }
  const sttJson = sttRes.data as {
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
    onProgress?.('Converting transcript language/script…');
    try {
      const rewrittenRaw = await chatText({
        settings,
        model: settings.analysisModel || meta.defaultModel,
        system: transcriptRewriteSystemPrompt(language),
        user: JSON.stringify(segments.map((s, i) => ({ i, text: s.text }))),
        jsonMode: true,
      });
      const rewritten = parseJsonObject<{ segments?: Array<{ i: number; text: string }> }>(rewrittenRaw);
      const map = new Map((rewritten.segments ?? []).map((item) => [item.i, item.text]));
      segments = segments.map((s, i) => ({ ...s, text: map.get(i) ?? s.text }));
    } catch {
      // Keep original Whisper segments if rewrite fails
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

export async function analyzeTranscriptWithAi(opts: {
  settings: AiSettingsState;
  transcript: TranscriptData;
  language: MeetingLanguage;
  context?: {
    projectName?: string;
    projectDescription?: string;
    leadName?: string;
    existingOverview?: string;
  };
}): Promise<MeetingAnalysisData> {
  const raw = await chatText({
    settings: opts.settings,
    model: opts.settings.analysisModel || AI_PROVIDERS[opts.settings.provider].defaultModel,
    system: ANALYSIS_SYSTEM_PROMPT,
    user: buildAnalysisUserPrompt({
      transcript: transcriptToPromptText(opts.transcript),
      language: opts.language,
      ...opts.context,
    }),
    jsonMode: opts.settings.provider !== 'anthropic',
    geminiSchema: opts.settings.provider === 'gemini' ? GEMINI_ANALYSIS_SCHEMA : undefined,
  });
  return parseJsonObject<MeetingAnalysisData>(raw);
}

export async function generateProjectOverviewWithAi(opts: {
  settings: AiSettingsState;
  project: Record<string, unknown>;
  analyses: Array<Record<string, unknown>>;
}): Promise<string> {
  return chatText({
    settings: opts.settings,
    model: opts.settings.analysisModel || AI_PROVIDERS[opts.settings.provider].defaultModel,
    system: OVERVIEW_SYSTEM_PROMPT,
    user: buildOverviewUserPrompt(JSON.stringify(opts.project), JSON.stringify(opts.analyses)),
  });
}
