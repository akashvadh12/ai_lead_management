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

export async function generateAcrossModelsWithThinkingFallback(opts: {
  models: ReadonlyArray<string>;
  thinkingLevel?: GeminiThinkingLevel;
  thinkingBudget?: number;
  invoke: (model: string, thinkingConfig: ThinkingConfigValue | undefined) => Promise<ModelInvocationOutput>;
}): Promise<ModelInvocationOutput & { model: string }> {
  let lastError: unknown = null;
  for (const model of opts.models) {
    const thinkingConfig = buildGeminiThinkingConfig(model, {
      thinkingLevel: opts.thinkingLevel,
      thinkingBudget: opts.thinkingBudget,
    });
    try {
      const res = await opts.invoke(model, thinkingConfig);
      return { ...res, model };
    } catch (err) {
      lastError = err;
      if (thinkingConfig && isThinkingConfigRejection(err)) {
        try {
          const retryRes = await opts.invoke(model, undefined);
          return { ...retryRes, model };
        } catch (retryErr) {
          lastError = retryErr;
          if (isModelRejection(retryErr) || isTransientModelOverload(retryErr)) continue;
          throw retryErr;
        }
      }
      if (isModelRejection(err) || isTransientModelOverload(err)) continue;
      throw err;
    }
  }
  throw lastError instanceof Error ? lastError : new Error('All configured Gemini models rejected the request.');
}
