/**
 * Pure helpers for the "wait and retry automatically" queue used by the chunked meeting
 * runner and the progressive plan runner. A step that hits an AI quota / overload after
 * every key, model and provider was tried is queued and retried with backoff, instead of
 * failing.
 */
export const QUEUE_MAX_MS = 6 * 60 * 60 * 1000;
export const QUEUE_BACKOFF_SEC = [30, 60, 120, 300];

export function isQuotaText(text: string | undefined): boolean {
  return /quota|429|rate.?limit|RESOURCE_EXHAUSTED/i.test(text ?? '');
}

/** Errors that are worth waiting out (quota, overload, outage), not permanent failures. */
export function isRetryLater(text: string | undefined): boolean {
  return isQuotaText(text) || /\b50[0234]\b|UNAVAILABLE|overload|high demand|every configured|timed out|DEADLINE_EXCEEDED|try again later/i.test(text ?? '');
}

/** Gemini's own hint: `"retryDelay": "33s"` or "Please retry in 33.5s". */
export function parseRetryDelayMs(text: string | undefined): number | null {
  const m = /retryDelay["'\s:]*"?(\d+(?:\.\d+)?)s|retry in (\d+(?:\.\d+)?)s/i.exec(text ?? '');
  const sec = m ? Number(m[1] ?? m[2]) : NaN;
  return Number.isFinite(sec) ? Math.round(sec * 1000) : null;
}

/** 30 s, 60 s, 2 min, then 5 min; never shorter than Gemini's retryDelay when it gave one. */
export function nextDelayMs(waits: number, errorText?: string): number {
  const base = QUEUE_BACKOFF_SEC[Math.min(waits, QUEUE_BACKOFF_SEC.length - 1)]! * 1000;
  const hint = parseRetryDelayMs(errorText);
  return Math.max(base, hint != null ? hint + 1000 : 0);
}

export interface WaitDeps {
  sleep: (ms: number) => Promise<void>;
  clock: () => number;
  wake?: () => boolean;
  /** Called about every 15 s while waiting (heartbeat). */
  tick?: () => void | Promise<void>;
}

/** Sleeps in short slices so a "retry now" request or a heartbeat can get through. */
export async function waitSliced(ms: number, d: WaitDeps): Promise<void> {
  let left = ms;
  let sinceTick = 0;
  while (left > 0) {
    if (d.wake?.()) return;
    const step = Math.min(2000, left);
    await d.sleep(step);
    left -= step;
    sinceTick += step;
    if (sinceTick >= 15_000) {
      sinceTick = 0;
      await d.tick?.();
    }
  }
}

/** Runs `fn`, and while it fails with a wait-it-out error keeps retrying with backoff for up to maxMs. */
export async function retryWhileLimited<T>(
  fn: () => Promise<T>,
  o: WaitDeps & {
    maxMs?: number;
    onWait?: (info: { delayMs: number; nextAt: string; error: string; waits: number }) => void | Promise<void>;
    onResume?: () => void | Promise<void>;
  },
): Promise<T> {
  const start = o.clock();
  const maxMs = o.maxMs ?? QUEUE_MAX_MS;
  for (let waits = 0; ; waits++) {
    try {
      return await fn();
    } catch (err) {
      const text = err instanceof Error ? err.message : String(err);
      if (!isRetryLater(text) || o.clock() - start > maxMs) throw err;
      const delayMs = nextDelayMs(waits, text);
      await o.onWait?.({ delayMs, nextAt: new Date(o.clock() + delayMs).toISOString(), error: text.slice(0, 500), waits });
      await waitSliced(delayMs, o);
      await o.onResume?.();
    }
  }
}

// "Retry now" requests, shared across hot reloads. A running job consumes its flag.
const wg = globalThis as unknown as { __brieflyWake?: Set<string> };
const wakeSet = (wg.__brieflyWake ??= new Set<string>());
export const requestWake = (id: string) => void wakeSet.add(id);
export const consumeWake = (id: string) => wakeSet.delete(id);
export const hasWake = (id: string) => wakeSet.has(id);
