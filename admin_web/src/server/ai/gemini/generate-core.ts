import {
  buildGeminiThinkingConfig,
  isModelRejection,
  isThinkingConfigRejection,
  isTransientModelOverload,
  type GeminiThinkingLevel,
} from '../../../lib/ai/gemini-models.ts';

export type ThinkingConfigValue = {
  thinkingLevel?: GeminiThinkingLevel;
  thinkingBudget?: number;
  includeThoughts?: boolean;
};

export interface ModelInvocationOutput {
  text: string;
  usage?: { promptTokens: number; completionTokens: number; totalTokens: number };
}

export function chunkItems<T>(items: ReadonlyArray<T>, batchSize: number): T[][] {
  if (!items.length || batchSize <= 0) return [];
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += batchSize) {
    out.push(items.slice(i, i + batchSize));
  }
  return out;
}

const OVERLOAD_COOLDOWN_MS = 5 * 60 * 1000;
const overloadedUntil = new Map<string, number>();

export function markModelOverloaded(model: string, now: number = Date.now()): void {
  overloadedUntil.set(model, now + OVERLOAD_COOLDOWN_MS);
}

export function resetOverloadedModelsForTest(): void {
  overloadedUntil.clear();
}

function orderModelsByHealth(models: ReadonlyArray<string>, now: number = Date.now()): string[] {
  const healthy: string[] = [];
  const cooling: string[] = [];
  for (const m of models) {
    const until = overloadedUntil.get(m);
    if (until && until > now) {
      cooling.push(m);
    } else {
      if (until) overloadedUntil.delete(m);
      healthy.push(m);
    }
  }
  return [...healthy, ...cooling];
}

export async function generateAcrossModelsWithThinkingFallback(opts: {
  models: ReadonlyArray<string>;
  thinkingLevel?: GeminiThinkingLevel;
  thinkingBudget?: number;
  invoke: (
    model: string,
    thinkingConfig: ThinkingConfigValue | undefined,
    meta: { hasFallback: boolean },
  ) => Promise<ModelInvocationOutput>;
}): Promise<ModelInvocationOutput & { model: string }> {
  const ordered = orderModelsByHealth(opts.models);
  let lastError: unknown = null;
  for (let i = 0; i < ordered.length; i++) {
    const model = ordered[i]!;
    const hasFallback = i < ordered.length - 1;
    const thinkingConfig = buildGeminiThinkingConfig(model, {
      thinkingLevel: opts.thinkingLevel,
      thinkingBudget: opts.thinkingBudget,
    });
    try {
      const res = await opts.invoke(model, thinkingConfig, { hasFallback });
      return { ...res, model };
    } catch (err) {
      lastError = err;
      if (thinkingConfig && isThinkingConfigRejection(err)) {
        try {
          const retryRes = await opts.invoke(model, undefined, { hasFallback });
          return { ...retryRes, model };
        } catch (retryErr) {
          lastError = retryErr;
          if (isTransientModelOverload(retryErr)) {
            markModelOverloaded(model);
            continue;
          }
          if (isModelRejection(retryErr)) continue;
          throw retryErr;
        }
      }
      if (isTransientModelOverload(err)) {
        markModelOverloaded(model);
        continue;
      }
      if (isModelRejection(err)) continue;
      throw err;
    }
  }
  throw lastError instanceof Error ? lastError : new Error('All configured Gemini models rejected the request.');
}
