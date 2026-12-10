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
import { normalizeProjectPlan } from '../../lib/plans/normalize.ts';
import { GEMINI_PLAN_SCHEMA, PLAN_SYSTEM_PROMPT, buildPlanUserPrompt, type PlanPromptInput } from '../../lib/plans/prompt.ts';
import type { ProjectPlanData } from '../../lib/plans/types.ts';
import {
  AI_PROVIDERS,
  type MeetingAnalysisData,
  type MeetingLanguage,
  type TranscriptData,
  type TranscriptSegment,
} from '../../lib/ai/types';
import { ApiError } from '../http/errors.ts';
import { geminiCallJson, geminiGenerate as geminiGenerateWithFailover, type GeminiAudioInput } from './gemini/client.ts';
import { extractJson } from './gemini/extract-json.ts';

export interface ResolvedAiExecutionConfig {
  provider: 'gemini';
  apiKey: string;
  baseUrl: '';
  transcriptionModel: string;
  analysisModel: string;
  /**
   * Ordered key chain: the user's own Gemini key first, then each
   * comma-separated GEMINI_API_KEY entry. Calls fail over across keys and models.
   */
  geminiKeys?: string[];
}

const GEMINI_MODELS = [
  AI_PROVIDERS.gemini.transcriptionModel,
  ...AI_PROVIDERS.gemini.fallbackModels,
];

function keysFor(cfg: Pick<ResolvedAiExecutionConfig, 'apiKey' | 'geminiKeys'>): string[] {
  const chain = cfg.geminiKeys?.filter(Boolean) ?? [];
  if (cfg.apiKey && !chain.includes(cfg.apiKey)) return [cfg.apiKey, ...chain];
  return chain;
}

function parseJsonObject<T>(raw: string): T {
  return extractJson<T>(raw);
}

/**
 * Gemini call through the shared SDK client: key × model failover, Files API
 * for large audio (with cleanup), structured output via responseSchema.
 */
async function geminiGenerate(opts: {
  cfg: Pick<ResolvedAiExecutionConfig, 'apiKey' | 'geminiKeys'>;
  model: string;
  system?: string;
  prompt: string;
  audio?: GeminiAudioInput;
  responseSchema?: unknown;
  temperature?: number;
}): Promise<string> {
  const res = await geminiGenerateWithFailover({
    keys: keysFor(opts.cfg),
    model: opts.model,
    system: opts.system ?? '',
    prompt: opts.prompt,
    audio: opts.audio,
    responseSchema: opts.responseSchema,
    temperature: opts.temperature,
  });
  const text = res.text.trim();
  if (!text) throw new ApiError(502, 'INTERNAL_ERROR', 'Gemini returned an empty response.');
  return text;
}

export async function listProviderModelsServer(cfg: ResolvedAiExecutionConfig): Promise<string[]> {
  if (!cfg.apiKey) return [];
  return [...new Set(GEMINI_MODELS)];
}

export async function verifyGeminiKey(apiKey: string, model: string = AI_PROVIDERS.gemini.defaultModel): Promise<string> {
  return geminiGenerate({
    cfg: { apiKey, geminiKeys: [] },
    model,
    system: 'You are a connectivity probe.',
    prompt: 'Reply with the single word OK.',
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
  const raw = await geminiGenerate({
    cfg,
    model: cfg.transcriptionModel || AI_PROVIDERS.gemini.transcriptionModel,
    system: transcriptionSystemPrompt(language),
    prompt: 'Transcribe this meeting recording.',
    audio: { buffer: audioBuffer, mimeType: mimeType.split(';')[0] || mimeType, fileName },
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
    cfg: opts.cfg,
    model: opts.cfg.analysisModel || AI_PROVIDERS.gemini.defaultModel,
    system: ANALYSIS_SYSTEM_PROMPT,
    prompt: buildAnalysisUserPrompt({
      transcript: opts.transcriptText,
      language: opts.language,
      ...opts.context,
    }),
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
    cfg: opts.cfg,
    model: opts.cfg.analysisModel || AI_PROVIDERS.gemini.defaultModel,
    system: OVERVIEW_SYSTEM_PROMPT,
    prompt: buildOverviewUserPrompt(JSON.stringify(opts.project), JSON.stringify(opts.analyses)),
  });
}

export async function convertTranscriptLanguageServer(opts: {
  cfg: ResolvedAiExecutionConfig;
  segments: TranscriptSegment[];
  targetLanguage: MeetingLanguage;
}): Promise<TranscriptSegment[]> {
  if (!opts.segments.length) return [];
  const raw = await geminiGenerate({
    cfg: opts.cfg,
    model: opts.cfg.analysisModel || AI_PROVIDERS.gemini.defaultModel,
    system: transcriptRewriteSystemPrompt(opts.targetLanguage),
    prompt: JSON.stringify(opts.segments.map((s, i) => ({ i, text: s.text }))),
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

/** Structured, versionable project plan from a project's analyses (Gemini structured output). */
export async function generateProjectPlanServer(opts: {
  cfg: ResolvedAiExecutionConfig;
  input: PlanPromptInput;
}): Promise<{ plan: ProjectPlanData; model: string }> {
  const res = await geminiCallJson<unknown>({
    keys: keysFor(opts.cfg),
    model: opts.cfg.analysisModel || AI_PROVIDERS.gemini.defaultModel,
    system: PLAN_SYSTEM_PROMPT,
    prompt: buildPlanUserPrompt(opts.input),
    responseSchema: GEMINI_PLAN_SCHEMA,
    maxOutputTokens: 32768,
  });
  return { plan: normalizeProjectPlan(res.data, `${opts.input.project.name} plan`), model: res.model };
}
