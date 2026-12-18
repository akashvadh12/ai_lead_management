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
import { chunkTexts } from '../../lib/pdf/translate.ts';
import {
  TRANSLATE_TEXTS_SCHEMA,
  documentTranslateSystemPrompt,
} from '../../lib/pdf/prompts.ts';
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
import { GEMINI_FAST_MODEL, type GeminiThinkingLevel } from '../../lib/ai/gemini-models.ts';
import { ApiError } from '../http/errors.ts';
import { recordAiKeyUsage } from './key-usage.ts';
import { geminiCallJson, geminiGenerate as geminiGenerateWithFailover, type GeminiAudioInput } from './gemini/client.ts';
import { extractJson } from './gemini/extract-json.ts';
import { chunkItems } from './gemini/generate-core.ts';
import { formatTranscriptFullText, normalizeTranscriptSpeakers } from '../../lib/speakers.ts';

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
  /** User-owned key chain only; environment keys are intentionally not reported in user settings. */
  userUid?: string;
  userGeminiKeys?: string[];
  /** Maps each BYOK Gemini key to its owning userUid for accurate usage tracking. */
  keyOwners?: Record<string, string>;
}

function keyUsageObserver(cfg: Pick<ResolvedAiExecutionConfig, 'userUid' | 'userGeminiKeys' | 'keyOwners'>) {
  const eventsByOwner = new Map<string, Map<string, 'used' | 'rate_limited'>>();
  return {
    onKeyOutcome(key: string, status: 'used' | 'rate_limited') {
      const ownerUid = cfg.keyOwners?.[key] ?? (cfg.userGeminiKeys?.includes(key) ? cfg.userUid : undefined);
      if (!ownerUid) return;
      let events = eventsByOwner.get(ownerUid);
      if (!events) {
        events = new Map();
        eventsByOwner.set(ownerUid, events);
      }
      events.set(key, status);
    },
    async flush() {
      if (!eventsByOwner.size) return;
      await Promise.all(
        [...eventsByOwner.entries()].map(([uid, events]) =>
          recordAiKeyUsage(uid, [...events].map(([key, status]) => ({ key, status }))).catch(() => undefined),
        ),
      );
    },
  };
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
  cfg: Pick<ResolvedAiExecutionConfig, 'apiKey' | 'geminiKeys' | 'userUid' | 'userGeminiKeys' | 'keyOwners'>;
  model: string;
  system?: string;
  prompt: string;
  audio?: GeminiAudioInput;
  preparedAudio?: { uri?: string; inlineBase64?: string; mimeType: string };
  responseSchema?: unknown;
  temperature?: number;
  thinkingLevel?: GeminiThinkingLevel;
  maxOutputTokens?: number;
  attemptTimeoutMs?: number;
}): Promise<{ text: string; model: string }> {
  const usage = keyUsageObserver(opts.cfg);
  let res;
  try {
    res = await geminiGenerateWithFailover({
      keys: keysFor(opts.cfg),
      onKeyOutcome: usage.onKeyOutcome,
      model: opts.model,
      system: opts.system ?? '',
      prompt: opts.prompt,
      audio: opts.audio,
      preparedAudio: opts.preparedAudio,
      responseSchema: opts.responseSchema,
      temperature: opts.temperature,
      thinkingLevel: opts.thinkingLevel,
      maxOutputTokens: opts.maxOutputTokens,
      attemptTimeoutMs: opts.attemptTimeoutMs,
    });
  } finally {
    await usage.flush();
  }
  const text = res.text.trim();
  if (!text) throw new ApiError(502, 'INTERNAL_ERROR', 'Gemini returned an empty response.');
  return { text, model: res.model };
}

export async function listProviderModelsServer(cfg: ResolvedAiExecutionConfig): Promise<string[]> {
  if (!cfg.apiKey) return [];
  return [...new Set(GEMINI_MODELS)];
}

export async function verifyGeminiKey(
  apiKeyOrKeys: string | string[],
  model: string = AI_PROVIDERS.gemini.defaultModel,
  userKeyOwner?: Pick<ResolvedAiExecutionConfig, 'userUid' | 'userGeminiKeys'>,
): Promise<string> {
  const keys = Array.isArray(apiKeyOrKeys) ? apiKeyOrKeys.filter(Boolean) : [apiKeyOrKeys].filter(Boolean);
  const res = await geminiGenerate({
    cfg: { apiKey: keys[0] ?? '', geminiKeys: keys, ...userKeyOwner },
    model,
    system: 'You are a connectivity probe.',
    prompt: 'Reply with the single word OK.',
    temperature: 0,
    thinkingLevel: 'minimal',
  });
  return res.text;
}

export async function transcribeBufferServer(opts: {
  cfg: ResolvedAiExecutionConfig;
  audioBuffer?: Buffer;
  preparedAudio?: { uri?: string; inlineBase64?: string; mimeType: string };
  fileName: string;
  mimeType: string;
  language: MeetingLanguage;
  keyOverride?: string;
  attendeesBlock?: string;
}): Promise<TranscriptData> {
  const { cfg, audioBuffer, preparedAudio, fileName, mimeType, language, keyOverride, attendeesBlock } = opts;
  const scopedCfg = keyOverride
    ? { ...cfg, apiKey: keyOverride, geminiKeys: [keyOverride, ...keysFor(cfg).filter((k) => k !== keyOverride)] }
    : cfg;
  const res = await geminiGenerate({
    cfg: scopedCfg,
    model: cfg.transcriptionModel || AI_PROVIDERS.gemini.transcriptionModel,
    system: transcriptionSystemPrompt(language, attendeesBlock ?? ''),
    prompt: 'Transcribe this meeting recording.',
    audio: !preparedAudio && audioBuffer
      ? { buffer: audioBuffer, mimeType: mimeType.split(';')[0] || mimeType, fileName }
      : undefined,
    preparedAudio,
    responseSchema: GEMINI_TRANSCRIPTION_SCHEMA,
    temperature: 0,
    thinkingLevel: 'minimal',
    maxOutputTokens: 65_536,
    attemptTimeoutMs: 120_000,
  });
  const parsed = parseJsonObject<Omit<TranscriptData, 'fullText'>>(res.text);
  const segments = Array.isArray(parsed.segments) ? parsed.segments : [];
  const normalized = normalizeTranscriptSpeakers({
    segments,
    speakers: parsed.speakers ?? [],
  });
  const fullText = formatTranscriptFullText(normalized.segments, normalized.speakerMap);
  return {
    language: parsed.language ?? language,
    speakers: normalized.speakers,
    segments: normalized.segments,
    fullText: fullText || 'No speech detected.',
    voiceAnalysis: parsed.voiceAnalysis,
    speakerMap: normalized.speakerMap,
  };
}

export async function analyzeTranscriptServer(opts: {
  cfg: ResolvedAiExecutionConfig;
  transcriptText: string;
  language: MeetingLanguage;
  modelOverride?: string;
  thinkingLevel?: GeminiThinkingLevel;
  context?: {
    projectName?: string;
    projectDescription?: string;
    leadName?: string;
    existingOverview?: string;
  };
}): Promise<MeetingAnalysisData> {
  const res = await geminiGenerate({
    cfg: opts.cfg,
    model: opts.modelOverride || opts.cfg.analysisModel || AI_PROVIDERS.gemini.defaultModel,
    system: ANALYSIS_SYSTEM_PROMPT,
    prompt: buildAnalysisUserPrompt({
      transcript: opts.transcriptText,
      language: opts.language,
      ...opts.context,
    }),
    responseSchema: GEMINI_ANALYSIS_SCHEMA,
    thinkingLevel: opts.thinkingLevel ?? 'low',
    attemptTimeoutMs: 45_000,
  });
  return parseJsonObject<MeetingAnalysisData>(res.text);
}

export async function generateProjectOverviewServer(opts: {
  cfg: ResolvedAiExecutionConfig;
  project: Record<string, unknown>;
  analyses: Array<Record<string, unknown>>;
  modelOverride?: string;
  thinkingLevel?: GeminiThinkingLevel;
}): Promise<string> {
  const res = await geminiGenerate({
    cfg: opts.cfg,
    model: opts.modelOverride || opts.cfg.analysisModel || AI_PROVIDERS.gemini.defaultModel,
    system: OVERVIEW_SYSTEM_PROMPT,
    prompt: buildOverviewUserPrompt(JSON.stringify(opts.project), JSON.stringify(opts.analyses)),
    thinkingLevel: opts.thinkingLevel ?? 'low',
  });
  return res.text;
}

const CONVERT_BATCH_SIZE = 60;

export async function convertTranscriptLanguageServer(opts: {
  cfg: ResolvedAiExecutionConfig;
  segments: TranscriptSegment[];
  targetLanguage: MeetingLanguage;
}): Promise<TranscriptSegment[]> {
  if (!opts.segments.length) return [];
  const indexed = opts.segments.map((s, i) => ({ i, text: s.text }));
  const batches = chunkItems(indexed, CONVERT_BATCH_SIZE);
  const schema = {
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
  };

  const translatedMaps = await Promise.all(
    batches.map(async (batch) => {
      const res = await geminiGenerate({
        cfg: opts.cfg,
        model: GEMINI_FAST_MODEL,
        system: transcriptRewriteSystemPrompt(opts.targetLanguage),
        prompt: JSON.stringify(batch),
        responseSchema: schema,
        temperature: 0.1,
        thinkingLevel: 'minimal',
      });
      const parsed = parseJsonObject<{ segments?: Array<{ i: number; text: string }> }>(res.text);
      return parsed.segments ?? [];
    }),
  );

  const map = new Map<number, string>();
  for (const list of translatedMaps) {
    for (const item of list) map.set(item.i, item.text);
  }
  return opts.segments.map((s, i) => ({ ...s, text: map.get(i) ?? s.text }));
}

const translationCache = new Map<string, string>();
const TRANSLATION_CACHE_MAX = 3000;

/**
 * Translates document text snippets (PDF content) into [targetLanguage], batched, in JSON mode.
 * Results are cached in memory per (language, text), so exporting the same document again is free.
 * A snippet the model fails to return keeps its original text.
 */
/** Free-text rewrite of a document passage (editor "AI rewrite"); returns the model's plain text. */
export async function rewriteTextServer(opts: { cfg: ResolvedAiExecutionConfig; system: string; prompt: string }): Promise<{ text: string; model: string }> {
  return geminiGenerate({
    cfg: opts.cfg,
    model: opts.cfg.analysisModel || AI_PROVIDERS.gemini.defaultModel,
    system: opts.system,
    prompt: opts.prompt,
    temperature: 0.3,
    thinkingLevel: 'minimal',
    maxOutputTokens: 8192,
  });
}

export async function translateTextsServer(opts: {
  cfg: ResolvedAiExecutionConfig;
  items: Array<{ id: string; text: string }>;
  targetLanguage: 'en' | 'hi' | 'hinglish';
}): Promise<Array<{ id: string; text: string }>> {
  const cacheKey = (text: string) => `${opts.targetLanguage}\u0000${text}`;
  const result = new Map<string, string>();
  const todo: Array<{ id: string; text: string }> = [];
  for (const item of opts.items) {
    if (!item.text.trim()) {
      result.set(item.id, item.text);
      continue;
    }
    const hit = translationCache.get(cacheKey(item.text));
    if (hit !== undefined) result.set(item.id, hit);
    else todo.push(item);
  }

  // Output (especially Devanagari) is generated token by token, so one big batch
  // takes as long as its whole output. Several small batches run in parallel and
  // finish in the time of the slowest one.
  const batches = chunkTexts(todo, 2500, 30);
  await Promise.all(
    batches.map(async (batch) => {
      const res = await geminiGenerate({
        cfg: opts.cfg,
        model: opts.cfg.analysisModel || AI_PROVIDERS.gemini.defaultModel,
        system: documentTranslateSystemPrompt(opts.targetLanguage),
        prompt: JSON.stringify(batch),
        responseSchema: TRANSLATE_TEXTS_SCHEMA,
        temperature: 0.1,
        thinkingLevel: 'minimal',
        // Devanagari needs about 3x the tokens of the English source.
        maxOutputTokens: 32768,
      });
      const parsed = parseJsonObject<{ items?: Array<{ id: string; text: string }> }>(res.text);
      const byId = new Map((parsed.items ?? []).map((x) => [x.id, x.text]));
      for (const item of batch) {
        const t = byId.get(item.id);
        if (typeof t === 'string' && t.trim()) {
          result.set(item.id, t);
          if (translationCache.size >= TRANSLATION_CACHE_MAX) translationCache.clear();
          translationCache.set(cacheKey(item.text), t);
        }
      }
    }),
  );
  return opts.items.map((i) => ({ id: i.id, text: result.get(i.id) ?? i.text }));
}

/** Structured, versionable project plan from a project's analyses (Gemini structured output). */
export async function generateProjectPlanServer(opts: {
  cfg: ResolvedAiExecutionConfig;
  input: PlanPromptInput;
  modelOverride?: string;
  thinkingLevel?: GeminiThinkingLevel;
  maxOutputTokens?: number;
}): Promise<{ plan: ProjectPlanData; model: string }> {
  const usage = keyUsageObserver(opts.cfg);
  let res;
  try {
    res = await geminiCallJson<unknown>({
      keys: keysFor(opts.cfg),
      onKeyOutcome: usage.onKeyOutcome,
      model: opts.modelOverride || opts.cfg.analysisModel || AI_PROVIDERS.gemini.defaultModel,
      system: PLAN_SYSTEM_PROMPT,
      prompt: buildPlanUserPrompt(opts.input),
      responseSchema: GEMINI_PLAN_SCHEMA,
      thinkingLevel: opts.thinkingLevel ?? 'medium',
      maxOutputTokens: opts.maxOutputTokens ?? 32768,
    });
  } finally {
    await usage.flush();
  }
  const plan = normalizeProjectPlan(res.data, `${opts.input.project.name} plan`);
  return { plan: { ...plan, language: opts.input.language ?? 'en' }, model: res.model };
}
