export interface JobStatusRecord {
  id: string;
  status: string;
}

/**
 * How long a "processing" job owns its lease. The worker timeout is 540s, so a
 * job still marked processing after this window belongs to a crashed/timed-out
 * attempt and must be picked up again by the Cloud Tasks retry.
 */
export const PROCESSING_LEASE_MS = 12 * 60 * 1000;

/**
 * Prevents duplicate work: completed jobs are skipped, and jobs currently being
 * processed by a live attempt are skipped. A job stuck in "processing" beyond
 * the lease (worker crashed / timed out) is NOT skipped, so retries recover it.
 * Failed and queued jobs always run.
 */
export function shouldSkipJobExecution(
  status: string,
  startedAt?: string | null,
  now: number = Date.now(),
  leaseMs: number = PROCESSING_LEASE_MS,
): boolean {
  if (status === "completed") return true;
  if (status !== "processing") return false;
  if (!startedAt) return false;
  const started = Date.parse(startedAt);
  if (Number.isNaN(started)) return false;
  return now - started < leaseMs;
}

export function stripMarkdownCodeFences(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith("```")) {
    return trimmed.replace(/^```(?:json)?\s*/i, "").replace(/```$/, "").trim();
  }
  return trimmed;
}

/** Server-side guard: the audio object must live under this org's (and meeting's) prefix. */
export function isOrgMeetingAudioPath(
  storagePath: string | null | undefined,
  organizationId: string,
  meetingId: string,
): boolean {
  if (!storagePath || !organizationId || !meetingId) return false;
  if (storagePath.includes("..") || storagePath.includes("\\") || storagePath.startsWith("/")) return false;
  const prefix = `organizations/${organizationId}/meetings/${meetingId}/`;
  if (!storagePath.startsWith(prefix)) return false;
  const rest = storagePath.slice(prefix.length);
  return rest.length > 0 && !rest.includes("/");
}
