/**
 * Shared LangChain Google GenAI runner with automatic multi-key failover,
 * model fallback, per-attempt timeout, and thinking/temperature guards.
 */
import { HumanMessage, SystemMessage } from '@langchain/core/messages';
import { ChatGoogleGenerativeAI } from '@langchain/google-genai';
import type { ZodType } from 'zod';
import {
  GEMINI_FAST_MODEL,
  geminiAcceptsTemperature,
  geminiSupportsThinkingConfig,
  isGemini3Plus,
  isThinkingConfigRejection,
  isTransientModelOverload,
  normalizeGeminiModel,
  type GeminiThinkingLevel,
} from '../../../lib/ai/gemini-models.ts';
import {
  isQuotaLimited,
  markModelOverloaded,
  markQuotaLimited,
} from '../gemini/generate-core.ts';
import {
  buildKeyChain,
  isKeyError,
  isQuotaError,
  keyChainExhaustedError,
} from '../gemini/key-chain.ts';
import type { AiTraceHandle } from './langfuse.ts';

const DEFAULT_LANGCHAIN_ATTEMPT_TIMEOUT_MS = 25_000;

export interface LangChainJsonOptions<T> {
  keys: string[];
  model?: string;
  fallbackModels?: string[];
  system: string;
  prompt: string;
  schema: ZodType<T>;
  temperature?: number;
  maxOutputTokens?: number;
  thinkingLevel?: GeminiThinkingLevel;
  attemptTimeoutMs?: number;
  trace?: AiTraceHandle;
  traceName?: string;
}

type LangChainThinkingConfig = {
  includeThoughts?: boolean;
  thinkingBudget?: number;
  thinkingLevel?: 'LOW' | 'MEDIUM' | 'HIGH';
};

export function buildLangChainThinkingConfig(
  modelName: string,
  thinkingLevel?: GeminiThinkingLevel,
): LangChainThinkingConfig | undefined {
  if (!thinkingLevel || !geminiSupportsThinkingConfig(modelName)) return undefined;
  if (isGemini3Plus(modelName)) {
    const mapped = thinkingLevel === 'high' ? 'HIGH' : thinkingLevel === 'medium' ? 'MEDIUM' : 'LOW';
    return { thinkingLevel: mapped, includeThoughts: false };
  }
  const budget =
    thinkingLevel === 'minimal' ? 0 : thinkingLevel === 'low' ? 512 : thinkingLevel === 'medium' ? 2048 : 8192;
  return { thinkingBudget: budget };
}

export function buildLangChainModelParams(opts: {
  apiKey: string;
  modelName: string;
  temperature?: number;
  maxOutputTokens?: number;
  thinkingLevel?: GeminiThinkingLevel;
  includeThinkingConfig?: boolean;
}) {
  const thinkingConfig =
    opts.includeThinkingConfig === false ? undefined : buildLangChainThinkingConfig(opts.modelName, opts.thinkingLevel);
  return {
    apiKey: opts.apiKey,
    model: opts.modelName,
    maxRetries: 0,
    ...(geminiAcceptsTemperature(opts.modelName) ? { temperature: opts.temperature ?? 0.2 } : {}),
    maxOutputTokens: opts.maxOutputTokens ?? 8192,
    ...(thinkingConfig ? { thinkingConfig } : {}),
  };
}

function withAttemptTimeout<T>(promise: Promise<T>, timeoutMs: number, controller: AbortController): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      const err = new Error(`LangChain request timed out after ${timeoutMs}ms`);
      err.name = 'TimeoutError';
      reject(err);
    }, timeoutMs);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => {
    if (timer) clearTimeout(timer);
  });
}

export async function runLangChainAttempts<T>(opts: {
  keys: string[];
  models: string[];
  attemptTimeoutMs?: number;
  trace?: AiTraceHandle;
  traceName?: string;
  inputCharSummary?: { systemChars: number; promptChars: number };
  invoke: (ctx: { apiKey: string; modelName: string; signal: AbortSignal; omitThinking?: boolean }) => Promise<T>;
}): Promise<{ data: T; model: string }> {
  const chain = buildKeyChain(opts.keys);
  if (!chain.length) {
    throw new Error('No Gemini API key configured for LangChain runner.');
  }
  const timeoutMs = opts.attemptTimeoutMs ?? DEFAULT_LANGCHAIN_ATTEMPT_TIMEOUT_MS;
  let lastError: unknown = null;
  let sawQuota = false;

  for (const apiKey of chain) {
    const scope = apiKey.slice(-10);
    const orderedModels = [
      ...opts.models.filter((m) => !isQuotaLimited(scope, m)),
      ...opts.models.filter((m) => isQuotaLimited(scope, m)),
    ];
    for (const modelName of orderedModels) {
      const startTime = new Date();
      let omitThinking = false;
      for (let attempt = 0; attempt < 2; attempt++) {
        const controller = new AbortController();
        try {
          const result = await withAttemptTimeout(
            opts.invoke({ apiKey, modelName, signal: controller.signal, omitThinking }),
            timeoutMs,
            controller,
          );
          opts.trace?.generation({
            name: opts.traceName ?? 'langchain.structured',
            model: modelName,
            input: opts.inputCharSummary,
            output: result,
            startTime,
            endTime: new Date(),
          });
          return { data: result, model: modelName };
        } catch (err) {
          if (attempt === 0 && !omitThinking && isThinkingConfigRejection(err)) {
            omitThinking = true;
            continue;
          }
          opts.trace?.generation({
            name: opts.traceName ?? 'langchain.structured',
            model: modelName,
            level: 'WARNING',
            statusMessage: err instanceof Error ? err.message : String(err),
            startTime,
            endTime: new Date(),
          });
          lastError = err;
          if (isQuotaError(err)) {
            sawQuota = true;
            markQuotaLimited(scope, modelName, err);
            break;
          }
          if (isKeyError(err)) {
            // Key itself is invalid/revoked: jump straight to the next key.
            break;
          }
          if (isTransientModelOverload(err)) {
            markModelOverloaded(modelName);
          }
          break;
        }
      }
      if (lastError && isKeyError(lastError)) break;
    }
  }

  throw keyChainExhaustedError(lastError, sawQuota);
}

export async function invokeLangChainJson<T>(
  opts: LangChainJsonOptions<T>,
): Promise<{ data: T; model: string }> {
  const primaryModel = normalizeGeminiModel(opts.model?.trim() || GEMINI_FAST_MODEL);
  const models = Array.from(
    new Set([primaryModel, ...(opts.fallbackModels ?? [GEMINI_FAST_MODEL]).map((m) => normalizeGeminiModel(m))].filter(Boolean)),
  );

  return runLangChainAttempts<T>({
    keys: opts.keys,
    models,
    attemptTimeoutMs: opts.attemptTimeoutMs,
    trace: opts.trace,
    traceName: opts.traceName,
    inputCharSummary: { systemChars: opts.system.length, promptChars: opts.prompt.length },
    invoke: async ({ apiKey, modelName, signal, omitThinking }) => {
      const llm = new ChatGoogleGenerativeAI(
        buildLangChainModelParams({
          apiKey,
          modelName,
          temperature: opts.temperature,
          maxOutputTokens: opts.maxOutputTokens,
          thinkingLevel: opts.thinkingLevel ?? 'minimal',
          includeThinkingConfig: !omitThinking,
        }),
      );
      const structured = llm.withStructuredOutput(opts.schema);
      const result = await structured.invoke(
        [new SystemMessage(opts.system), new HumanMessage(opts.prompt)],
        { signal },
      );
      return result as T;
    },
  });
}
