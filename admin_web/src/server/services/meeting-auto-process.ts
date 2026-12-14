/**
 * Pure helpers for starting meeting processing automatically on the server as soon as a
 * meeting's recording is uploaded, and for keeping that idempotent: one upload never starts
 * two runs, and a manual "Process" / "Transcribe" press while a run is in flight reuses it.
 */
import { createHash } from 'node:crypto';

/** A queued / processing job row with no update for this long is treated as dead (retryable). */
export const JOB_STALE_MS = 30 * 60 * 1000;

export interface JobLike {
  id: string;
  status: string;
  updatedAt?: string | null;
  createdAt?: string | null;
}

/** Idempotency key for the automatic run of one uploaded recording (same upload → same key). */
export function autoProcessKey(meetingId: string, storagePath: string): string {
  const h = createHash('sha256').update(storagePath).digest('hex').slice(0, 16);
  return `auto-${meetingId}-${h}`;
}

/** True while a job is queued or running and has not gone stale. */
export function isJobInFlight(job: Pick<JobLike, 'status' | 'updatedAt' | 'createdAt'> | null | undefined, now = Date.now()): boolean {
  if (!job || (job.status !== 'queued' && job.status !== 'processing')) return false;
  const t = Date.parse(job.updatedAt || job.createdAt || '') || 0;
  return now - t < JOB_STALE_MS;
}

export type EnqueuePlan<J extends JobLike> =
  | { action: 'reuse'; job: J }
  | { action: 'retry'; job: J }
  | { action: 'busy' }
  | { action: 'create' };

/**
 * Decides what an enqueue request does:
 * - another job for the meeting is in flight → reuse it (no double processing);
 * - a long-meeting chunked run is active without a job row → busy;
 * - the same key already ran: failed or stale → retry that row, completed → reuse it;
 * - otherwise create a new job.
 */
export function planEnqueue<J extends JobLike>(o: {
  byKey: J | null;
  recent: J[];
  chunkedActive: boolean;
  now?: number;
}): EnqueuePlan<J> {
  const now = o.now ?? Date.now();
  const inFlight = o.recent.find((j) => isJobInFlight(j, now));
  if (inFlight) return { action: 'reuse', job: inFlight };
  if (o.chunkedActive) return { action: 'busy' };
  if (o.byKey) {
    if (o.byKey.status === 'failed' || o.byKey.status === 'queued' || o.byKey.status === 'processing') {
      return { action: 'retry', job: o.byKey };
    }
    return { action: 'reuse', job: o.byKey };
  }
  return { action: 'create' };
}
