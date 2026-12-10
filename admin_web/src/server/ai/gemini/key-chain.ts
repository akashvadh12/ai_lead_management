/**
 * Key-chain helpers (pure). Mirrors SkillMark's `src/lib/ai/key-chain.ts`:
 * every comma-separated key in an env var becomes its own failover entry, and
 * quota failures are reported as such once the whole chain is exhausted.
 */

/** Split "k1, k2,k1" into ["k1","k2"]: trimmed, de-duplicated, empties dropped. */
export function splitKeyList(raw: string | null | undefined): string[] {
  if (!raw) return [];
  return Array.from(
    new Set(
      raw
        .split(/[,\n]/)
        .map((k) => k.trim())
        .filter(Boolean),
    ),
  );
}

/** Ordered, de-duplicated key chain: user BYOK key first, then platform env keys. */
export function buildKeyChain(...sources: Array<string | string[] | null | undefined>): string[] {
  const out: string[] = [];
  for (const source of sources) {
    const keys = Array.isArray(source) ? source : splitKeyList(source);
    for (const k of keys) {
      const key = k.trim();
      if (key && !out.includes(key)) out.push(key);
    }
  }
  return out;
}

/** 429 / RESOURCE_EXHAUSTED / quota text from any SDK error shape. */
export function isQuotaError(err: unknown): boolean {
  const e = err as { status?: number; code?: number; message?: string; error?: { status?: string; message?: string } } | null;
  if (!e) return false;
  if (e.status === 429 || e.code === 429) return true;
  const text = `${e.error?.status ?? ''} ${e.error?.message ?? ''} ${e.message ?? ''}`;
  return /RESOURCE_EXHAUSTED|quota|rate limit|too many requests|\b429\b/i.test(text);
}

/** Key itself is bad (invalid / revoked / unauthorised): try the next key. */
export function isKeyError(err: unknown): boolean {
  const e = err as { status?: number; message?: string } | null;
  if (!e) return false;
  if (e.status === 401 || e.status === 403) return true;
  return /API_KEY_INVALID|API key not valid|PERMISSION_DENIED|UNAUTHENTICATED|billing/i.test(e.message ?? '');
}

export class AiChainExhaustedError extends Error {
  readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export function keyChainExhaustedError(lastError: unknown, sawQuota: boolean): AiChainExhaustedError {
  const last = lastError instanceof Error ? lastError.message : String(lastError ?? 'unknown error');
  if (sawQuota) {
    return new AiChainExhaustedError(`AI quota exhausted: every configured Gemini key hit its limit (${last})`, 429);
  }
  return new AiChainExhaustedError(`Gemini request failed on every configured key/model: ${last}`, 502);
}
