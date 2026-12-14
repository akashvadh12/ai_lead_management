import type { Decisions } from '@google/genai';
import {
  GEMINI_DECISION_MODEL,
  type CanonicalMeetingLanguage,
  type GeminiThinkingLevel,
} from '../../../lib/ai/gemini-models.ts';
import { isKeyError, isQuotaError } from './key-chain.ts';

export type DecisionCaller = (
  apiKey: string,
  params: Decisions.CreateDecisionRequest & { api_version?: string },
  options?: { timeout?: number; signal?: AbortSignal },
) => Promise<Decisions.CreateDecisionResponse>;

export interface AudioPreFlightDecision {
  hasSpeech: boolean;
  spokenLanguage: CanonicalMeetingLanguage;
  complexity: 'light' | 'standard' | 'dense';
  usedDecisionModel: boolean;
}

export interface TranscriptRoutingDecision {
  hasSubstance: boolean;
  complexity: 'light' | 'standard' | 'dense';
  useFastModel: boolean;
  thinkingLevel: GeminiThinkingLevel;
  detectedLanguage: CanonicalMeetingLanguage;
  usedDecisionModel: boolean;
}

export interface PlanTierDecision {
  scope: 'compact' | 'standard' | 'comprehensive';
  thinkingLevel: GeminiThinkingLevel;
  maxOutputTokens: number;
  useFastModel: boolean;
  usedDecisionModel: boolean;
}

export interface OverviewRefreshDecision {
  needsUpdate: boolean;
  usedDecisionModel: boolean;
}

const DEFAULT_DECISION_TIMEOUT_MS = 4000;

function readNoul(answer: Decisions.Answer | undefined): { value: boolean; confidence: number } | null {
  if (!answer || answer.type !== 'noul') return null;
  return { value: answer.noul >= 0.5, confidence: answer.confidence };
}

function readChoice<T extends string>(answer: Decisions.Answer | undefined, allowed: ReadonlyArray<T>): T | null {
  if (!answer || answer.type !== 'choice') return null;
  return (allowed as ReadonlyArray<string>).includes(answer.choice) ? (answer.choice as T) : null;
}

/**
 * Evaluates a structured decision batch against `gemini-decision-1` with key-chain
 * failover and a hard latency timeout. Returns `null` if unavailable so callers fall
 * back silently to deterministic heuristics.
 */
export async function runDecisionBatch(opts: {
  keys: string[];
  caller: DecisionCaller;
  input: Decisions.CreateDecisionRequest['input'];
  questions: Decisions.CreateDecisionRequest['questions'];
  timeoutMs?: number;
}): Promise<Decisions.CreateDecisionResponse | null> {
  const keys = opts.keys.filter(Boolean);
  if (!keys.length) return null;

  const timeoutMs = opts.timeoutMs ?? DEFAULT_DECISION_TIMEOUT_MS;
  for (const key of keys) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await opts.caller(
        key,
        {
          api_version: 'v1beta',
          model: GEMINI_DECISION_MODEL,
          input: opts.input,
          questions: opts.questions,
        },
        { timeout: timeoutMs, signal: controller.signal },
      );
      if (res?.answers) return res;
    } catch (err) {
      if (isQuotaError(err) || isKeyError(err)) {
        continue; // try next key in chain
      }
      // Decisions API unavailable on this key/endpoint or timed out: fail open.
      return null;
    } finally {
      clearTimeout(timer);
    }
  }
  return null;
}

export async function decideAudioPreFlightCore(opts: {
  keys: string[];
  caller: DecisionCaller;
  audioUri?: string;
  audioBase64?: string;
  mimeType: string;
  requestedLanguage?: 'auto' | CanonicalMeetingLanguage;
  timeoutMs?: number;
}): Promise<AudioPreFlightDecision> {
  const requested = opts.requestedLanguage ?? 'auto';
  const fallbackLanguage: CanonicalMeetingLanguage = requested === 'auto' ? 'en' : requested;
  const fallback: AudioPreFlightDecision = {
    hasSpeech: true,
    spokenLanguage: fallbackLanguage,
    complexity: 'standard',
    usedDecisionModel: false,
  };

  if (!opts.audioUri && !opts.audioBase64) return fallback;

  const audioBlock: Decisions.DecisionInputContent = opts.audioUri
    ? { type: 'audio', uri: opts.audioUri, mime_type: opts.mimeType }
    : { type: 'audio', data: opts.audioBase64, mime_type: opts.mimeType };

  const res = await runDecisionBatch({
    keys: opts.keys,
    caller: opts.caller,
    input: [audioBlock],
    timeoutMs: opts.timeoutMs,
    questions: {
      has_speech: {
        type: 'noul',
        instructions: 'Does this recording contain intelligible human speech (words or conversation)?',
        criteria: {
          true_description: 'Contains intelligible spoken words, dialogue, or dictation.',
          false_description: 'Only silence, static, background noise, or accidental mic tap.',
        },
      },
      spoken_language: {
        type: 'choice',
        instructions: 'Which language or script best represents the primary spoken audio?',
        criteria: {
          en: 'Primarily English.',
          hi: 'Pure or predominantly Hindi.',
          hinglish: 'Mixed Hindi and English spoken together (Hinglish).',
        },
      },
      complexity: {
        type: 'choice',
        instructions: 'Classify the information density of this meeting recording.',
        criteria: {
          light: 'Short casual greeting, brief status check-in, or minimal project details.',
          standard: 'Normal project discussion with a moderate set of requirements or updates.',
          dense: 'Long or highly technical call with many requirements, integrations, or pricing details.',
        },
      },
    },
  });

  if (!res?.answers) return fallback;

  const speech = readNoul(res.answers.has_speech);
  // Only short-circuit when the decision model is highly confident there is no speech.
  const hasSpeech = speech && !speech.value && speech.confidence >= 0.75 ? false : true;
  const detectedLang = readChoice(res.answers.spoken_language, ['en', 'hi', 'hinglish']) ?? fallbackLanguage;
  const complexity = readChoice(res.answers.complexity, ['light', 'standard', 'dense']) ?? 'standard';

  return {
    hasSpeech,
    spokenLanguage: requested === 'auto' ? detectedLang : requested,
    complexity,
    usedDecisionModel: true,
  };
}

export async function decideTranscriptRoutingCore(opts: {
  keys: string[];
  caller: DecisionCaller;
  transcriptText: string;
  requestedLanguage?: 'auto' | CanonicalMeetingLanguage;
  timeoutMs?: number;
}): Promise<TranscriptRoutingDecision> {
  const requested = opts.requestedLanguage ?? 'auto';
  const fallbackLang: CanonicalMeetingLanguage = requested === 'auto' ? 'en' : requested;
  const approxLength = opts.transcriptText.trim().length;
  const fallback: TranscriptRoutingDecision = {
    hasSubstance: approxLength > 0,
    complexity: approxLength < 1200 ? 'light' : approxLength > 8000 ? 'dense' : 'standard',
    useFastModel: approxLength < 1200,
    thinkingLevel: approxLength < 1200 ? 'minimal' : 'low',
    detectedLanguage: fallbackLang,
    usedDecisionModel: false,
  };

  if (approxLength < 20) return fallback;

  const sample = opts.transcriptText.length > 24000 ? opts.transcriptText.slice(0, 24000) : opts.transcriptText;
  const res = await runDecisionBatch({
    keys: opts.keys,
    caller: opts.caller,
    input: sample,
    timeoutMs: opts.timeoutMs,
    questions: {
      has_substance: {
        type: 'noul',
        instructions: 'Does this transcript contain actionable project discussion, requirements, decisions, or client notes?',
      },
      complexity: {
        type: 'choice',
        instructions: 'How complex is the project intelligence extraction required for this transcript?',
        criteria: {
          light: 'Short sync, brief notes, or very few requirements/decisions.',
          standard: 'Typical client or team meeting with clear points, requirements, and action items.',
          dense: 'Detailed discovery/architecture call with extensive requirements, risks, or scope changes.',
        },
      },
      primary_script: {
        type: 'choice',
        instructions: 'Which language/script is this transcript written in?',
        criteria: {
          en: 'English.',
          hi: 'Hindi in Devanagari script.',
          hinglish: 'Mixed Hindi and English in Roman/Latin script.',
          other: 'Another language or mixed unreadable text.',
        },
      },
    },
  });

  if (!res?.answers) return fallback;

  const substance = readNoul(res.answers.has_substance);
  const hasSubstance = substance && !substance.value && substance.confidence >= 0.8 ? false : true;
  const complexity = readChoice(res.answers.complexity, ['light', 'standard', 'dense']) ?? fallback.complexity;
  const scriptChoice = readChoice(res.answers.primary_script, ['en', 'hi', 'hinglish', 'other']);
  const detectedLanguage: CanonicalMeetingLanguage =
    scriptChoice && scriptChoice !== 'other' ? scriptChoice : fallbackLang;

  return {
    hasSubstance,
    complexity,
    useFastModel: complexity === 'light',
    thinkingLevel: complexity === 'light' ? 'minimal' : 'low',
    detectedLanguage,
    usedDecisionModel: true,
  };
}

export async function decidePlanTierCore(opts: {
  keys: string[];
  caller: DecisionCaller;
  payloadSummary: string;
  hasPreviousPlan: boolean;
  timeoutMs?: number;
}): Promise<PlanTierDecision> {
  const fallback: PlanTierDecision = {
    scope: 'standard',
    thinkingLevel: 'medium',
    maxOutputTokens: 32768,
    useFastModel: false,
    usedDecisionModel: false,
  };

  const sample = opts.payloadSummary.slice(0, 24000);
  const res = await runDecisionBatch({
    keys: opts.keys,
    caller: opts.caller,
    input: `${opts.hasPreviousPlan ? 'MODE: revision\n' : 'MODE: fresh\n'}${sample}`,
    timeoutMs: opts.timeoutMs,
    questions: {
      plan_scope: {
        type: 'choice',
        instructions: 'Classify the scope and planning depth required from these project analyses.',
        criteria: {
          compact: 'Small project, 1-2 brief meetings, or minor revision with simple deliverables.',
          standard: 'Typical multi-phase agency project with clear features, team, and milestones.',
          comprehensive: 'Large multi-module system across many meetings with complex integrations and dependencies.',
        },
      },
    },
  });

  if (!res?.answers) return fallback;

  const scope = readChoice(res.answers.plan_scope, ['compact', 'standard', 'comprehensive']) ?? 'standard';
  if (scope === 'compact') {
    // Detailed plans need room even for small projects (the compact tier used to cap at 8192 tokens on the fast model).
    return { scope, thinkingLevel: 'medium', maxOutputTokens: 32768, useFastModel: false, usedDecisionModel: true };
  }
  if (scope === 'comprehensive') {
    return { scope, thinkingLevel: 'medium', maxOutputTokens: 65536, useFastModel: false, usedDecisionModel: true };
  }
  return { scope, thinkingLevel: 'medium', maxOutputTokens: 32768, useFastModel: false, usedDecisionModel: true };
}

export async function decideOverviewRefreshCore(opts: {
  keys: string[];
  caller: DecisionCaller;
  existingOverview: string;
  newAnalysisSummary: string;
  timeoutMs?: number;
}): Promise<OverviewRefreshDecision> {
  if (!opts.existingOverview.trim()) {
    return { needsUpdate: true, usedDecisionModel: false };
  }
  const res = await runDecisionBatch({
    keys: opts.keys,
    caller: opts.caller,
    input: `EXISTING OVERVIEW:\n${opts.existingOverview.slice(0, 8000)}\n\nNEW MEETING SUMMARY:\n${opts.newAnalysisSummary.slice(0, 8000)}`,
    timeoutMs: opts.timeoutMs,
    questions: {
      needs_update: {
        type: 'noul',
        instructions:
          'Does the new meeting introduce new requirements, scope changes, budget/timeline updates, or decisions missing from the existing overview?',
      },
    },
  });
  if (!res?.answers) return { needsUpdate: true, usedDecisionModel: false };
  const ans = readNoul(res.answers.needs_update);
  const needsUpdate = ans && !ans.value && ans.confidence >= 0.78 ? false : true;
  return { needsUpdate, usedDecisionModel: true };
}
