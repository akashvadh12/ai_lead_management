import type { ClientAsksData } from './types.ts';

export const ASKS_STALE_MS = 10 * 60 * 1000;

/** True while cards are being written. A run older than 10 minutes is treated as dead. */
export function isAsksGenerating(data: ClientAsksData | null | undefined, now = Date.now()): boolean {
  return data?.status === 'generating' && now - (Date.parse(data.startedAt ?? '') || 0) < ASKS_STALE_MS;
}
