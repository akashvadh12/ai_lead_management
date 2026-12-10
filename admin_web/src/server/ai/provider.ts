import 'server-only';
import { GoogleGenAI, type Part, type Schema } from '@google/genai';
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
  type MeetingAnalysisData,
  type MeetingLanguage,
  type TranscriptData,
  type TranscriptSegment,
} from '../../lib/ai/types';
import { ApiError } from '../http/errors.ts';

export interface ResolvedAiExecutionConfig {
  provider: 'gemini';
  apiKey: string;
  baseUrl: '';
  transcriptionModel: string;
  analysisModel: string;
}

const GEMINI_MODELS = [
  AI_PROVIDERS.gemini.transcriptionModel,
  ...AI_PROVIDERS.gemini.fallbackModels,
];

function client(apiKey: string): GoogleGenAI {
  return new GoogleGenAI({ apiKey });
}

async function waitForUploadedFile(ai: GoogleGenAI, file: { name?: string; uri?: string; mimeType?: string; state?: string }) {
  if (!file.name || !file.uri) throw new ApiError(502, 'INTERNAL_ERROR', 'Gemini did not return an uploaded audio file.');
  let current = file;
  for (let attempt = 0; current.state === 'PROCESSING' && attempt < 60; attempt++) {
    await new Promise((resolve) => setTimeout(resolve, 2_000));
    current = await ai.files.get({ name: file.name });
  }
  if (current.state === 'FAILED') throw new ApiError(502, 'INTERNAL_ERROR', 'Gemini failed to process the uploaded audio.');
  if (current.state === 'PROCESSING') throw new ApiError(504, 'INTERNAL_ERROR', 'Gemini audio processing timed out.');
  return current;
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

async function geminiGenerate(opts: {
  apiKey: string;
  model: string;
  system?: string;
  parts: Part[];
  responseSchema?: unknown;
  temperature?: number;
}): Promise<string> {
  try {
    const response = await client(opts.apiKey).models.generateContent({
      model: opts.model,
      contents: [{ role: 'user', parts: opts.parts }],
      config: {
        ...(opts.system ? { systemInstruction: opts.system } : {}),
        temperature: opts.temperature ?? 0.2,
        ...(opts.responseSchema
          ? { responseMimeType: 'application/json', responseSchema: opts.responseSchema as Schema }
          : {}),
      },
    });
    const text = response.text?.trim() ?? '';
    if (!text) throw new ApiError(502, 'INTERNAL_ERROR', 'Gemini returned an empty response.');
    return text;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    throw new ApiError(502, 'BAD_REQUEST', err instanceof Error ? err.message : 'Gemini request failed.');
  }
}

export async function listProviderModelsServer(cfg: ResolvedAiExecutionConfig): Promise<string[]> {
  if (!cfg.apiKey) return [];
  return [...new Set(GEMINI_MODELS)];
}

export async function verifyGeminiKey(apiKey: string, model: string = AI_PROVIDERS.gemini.defaultModel): Promise<string> {
  return geminiGenerate({
    apiKey,
    model,
    system: 'You are a connectivity probe.',
    parts: [{ text: 'Reply with the single word OK.' }],
    temperature: 0,
  });
}

export async function transcribeBufferServer(opts: {
  cfg: ResolvedAiExecutionConfig;
  audioBuffer: Buffer;
  fileName: string;
  mimeType: string;
  language: MeetingLanguage;
}): Promise<TranscriptData> {
  const { cfg, audioBuffer, fileName, mimeType, language } = opts;
  const ai = client(cfg.apiKey);
  let fileNameOnGemini: string | undefined;
  let audioPart: Part;

  if (audioBuffer.byteLength <= 14 * 1024 * 1024) {
    audioPart = { inlineData: { mimeType, data: audioBuffer.toString('base64') } };
  } else {
    const upload = await ai.files.upload({
      file: new Blob([new Uint8Array(audioBuffer)], { type: mimeType }),
      config: { mimeType, displayName: fileName },
    });
    const file = await waitForUploadedFile(ai, upload);
    fileNameOnGemini = file.name;
    audioPart = { fileData: { mimeType: file.mimeType || mimeType, fileUri: file.uri! } };
  }

  try {
    const raw = await geminiGenerate({
      apiKey: cfg.apiKey,
      model: cfg.transcriptionModel || AI_PROVIDERS.gemini.transcriptionModel,
      system: transcriptionSystemPrompt(language),
      parts: [audioPart, { text: 'Transcribe this meeting recording.' }],
      responseSchema: GEMINI_TRANSCRIPTION_SCHEMA,
      temperature: 0,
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
  } finally {
    if (fileNameOnGemini) await ai.files.delete({ name: fileNameOnGemini }).catch(() => {});
  }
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
  const raw = await geminiGenerate({
    apiKey: opts.cfg.apiKey,
    model: opts.cfg.analysisModel || AI_PROVIDERS.gemini.defaultModel,
    system: ANALYSIS_SYSTEM_PROMPT,
    parts: [{
      text: buildAnalysisUserPrompt({
        transcript: opts.transcriptText,
        language: opts.language,
        ...opts.context,
      }),
    }],
    responseSchema: GEMINI_ANALYSIS_SCHEMA,
  });
  return parseJsonObject<MeetingAnalysisData>(raw);
}

export async function generateProjectOverviewServer(opts: {
  cfg: ResolvedAiExecutionConfig;
  project: Record<string, unknown>;
  analyses: Array<Record<string, unknown>>;
}): Promise<string> {
  return geminiGenerate({
    apiKey: opts.cfg.apiKey,
    model: opts.cfg.analysisModel || AI_PROVIDERS.gemini.defaultModel,
    system: OVERVIEW_SYSTEM_PROMPT,
    parts: [{ text: buildOverviewUserPrompt(JSON.stringify(opts.project), JSON.stringify(opts.analyses)) }],
  });
}

export async function convertTranscriptLanguageServer(opts: {
  cfg: ResolvedAiExecutionConfig;
  segments: TranscriptSegment[];
  targetLanguage: MeetingLanguage;
}): Promise<TranscriptSegment[]> {
  if (!opts.segments.length) return [];
  const raw = await geminiGenerate({
    apiKey: opts.cfg.apiKey,
    model: opts.cfg.analysisModel || AI_PROVIDERS.gemini.defaultModel,
    system: transcriptRewriteSystemPrompt(opts.targetLanguage),
    parts: [{ text: JSON.stringify(opts.segments.map((s, i) => ({ i, text: s.text }))) }],
    responseSchema: {
      type: 'OBJECT',
      properties: {
        segments: {
          type: 'ARRAY',
          items: {
            type: 'OBJECT',
            properties: { i: { type: 'INTEGER' }, text: { type: 'STRING' } },
            required: ['i', 'text'],
          },
        },
      },
      required: ['segments'],
    },
  });
  const parsed = parseJsonObject<{ segments?: Array<{ i: number; text: string }> }>(raw);
  const map = new Map((parsed.segments ?? []).map((item) => [item.i, item.text]));
  return opts.segments.map((s, i) => ({ ...s, text: map.get(i) ?? s.text }));
}
