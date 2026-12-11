import { isQuotaError } from './key-chain.ts';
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

/**
 * Free-tier quotas are per key AND per model (e.g. 20 requests/day on one model while a
 * sibling model on the same key is untouched), so a 429 must move on to the next model
 * instead of failing the whole key. Pairs that hit a quota are remembered for a while so
 * later calls try the healthy ones first.
 */
const QUOTA_COOLDOWN_DAILY_MS = 15 * 60 * 1000;
const QUOTA_COOLDOWN_RATE_MS = 60 * 1000;
const quotaUntil = new Map<string, number>();

export function quotaCooldownMs(err: unknown): number {
  const e = err as { message?: string; error?: { message?: string } } | null;
  const text = `${e?.error?.message ?? ''} ${e?.message ?? ''}`;
  return /PerDay|per day|daily|free_tier_requests/i.test(text) ? QUOTA_COOLDOWN_DAILY_MS : QUOTA_COOLDOWN_RATE_MS;
}

export function markQuotaLimited(scope: string, model: string, err: unknown, now: number = Date.now()): void {
  quotaUntil.set(`${scope}|${model}`, now + quotaCooldownMs(err));
}

export function isQuotaLimited(scope: string, model: string, now: number = Date.now()): boolean {
  const key = `${scope}|${model}`;
  const until = quotaUntil.get(key);
  if (!until) return false;
  if (until > now) return true;
  quotaUntil.delete(key);
  return false;
}

export function resetQuotaLimitsForTest(): void {
  quotaUntil.clear();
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
  /** Identifies the key, so quota cooldowns are tracked per (key, model). */
  scope?: string;
  thinkingLevel?: GeminiThinkingLevel;
  thinkingBudget?: number;
  invoke: (
    model: string,
    thinkingConfig: ThinkingConfigValue | undefined,
    meta: { hasFallback: boolean },
  ) => Promise<ModelInvocationOutput>;
}): Promise<ModelInvocationOutput & { model: string }> {
  const scope = opts.scope ?? '';
  const byHealth = orderModelsByHealth(opts.models);
  // Models whose quota on this key is used up go last (still tried when nothing else is left).
  const ordered = [
    ...byHealth.filter((m) => !isQuotaLimited(scope, m)),
    ...byHealth.filter((m) => isQuotaLimited(scope, m)),
  ];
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
      if (isQuotaError(err)) {
        markQuotaLimited(scope, model, err);
        continue;
      }
      if (thinkingConfig && isThinkingConfigRejection(err)) {
        try {
          const retryRes = await opts.invoke(model, undefined, { hasFallback });
          return { ...retryRes, model };
        } catch (retryErr) {
          lastError = retryErr;
          if (isQuotaError(retryErr)) {
            markQuotaLimited(scope, model, retryErr);
            continue;
          }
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
