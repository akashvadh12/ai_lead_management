/**
 * Pure failover helpers for the multi-provider layer (no I/O, unit-testable):
 * try the primary (Gemini: every key and model), and only when it is exhausted or
 * unavailable move on to the other configured providers, in order.
 */
import { isQuotaError } from './gemini/key-chain.ts';

/** True when another provider could plausibly succeed (quota, overload, outage, timeout). */
export function isFallbackWorthy(err: unknown): boolean {
  if (isQuotaError(err)) return true;
  const e = err as { status?: number; code?: number; name?: string; message?: string } | null;
  if (!e) return false;
  const status = e.status ?? e.code;
  if (typeof status === 'number' && (status === 429 || status >= 500)) return true;
  if (e.name === 'TimeoutError' || e.name === 'AbortError') return true;
  return /quota|every configured|overload|unavailable|high demand|timed out|rate.?limit|malformed JSON|empty response/i.test(
    e.message ?? '',
  );
}

export interface ProviderAttempt<T> {
  name: string;
  run: () => Promise<T>;
}

/**
 * Runs `primary`; on a fallback-worthy error tries each fallback in order. When everything
 * fails, the PRIMARY error is rethrown (it carries the quota wording the UI keys on).
 */
export async function runWithProviders<T>(
  primary: () => Promise<T>,
  fallbacks: ReadonlyArray<ProviderAttempt<T>>,
  onFallback?: (name: string, err: unknown) => void,
): Promise<T> {
  try {
    return await primary();
  } catch (primaryErr) {
    if (!isFallbackWorthy(primaryErr)) throw primaryErr;
    for (const f of fallbacks) {
      try {
        return await f.run();
      } catch (err) {
        onFallback?.(f.name, err);
      }
    }
    throw primaryErr;
  }
}

/** Appends the response schema to the prompt for providers without native schema support. */
export function withSchemaInstruction(prompt: string, schema: unknown): string {
  if (!schema) return `${prompt}\n\nReturn ONLY a valid JSON object, no markdown.`;
  return `${prompt}\n\nReturn ONLY a valid JSON object (no markdown) that matches this schema (types are OpenAPI style):\n${JSON.stringify(schema)}`;
}
