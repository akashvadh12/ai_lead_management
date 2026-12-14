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

export function shortId(id: string): string {
  const clean = id.replace(/[^a-zA-Z0-9]/g, "").toLowerCase();
  return clean.slice(0, 6) || "item";
}

/** Extracts `<folder>` from `<folder>/audio/<file>` when using the human-readable layout. */
export function extractMeetingFolderFromAudioPath(storagePath: string | null | undefined): string | null {
  if (!storagePath || storagePath.startsWith("organizations/")) return null;
  const parts = storagePath.split("/");
  if (parts.length < 5) return null;
  if (parts[parts.length - 2] !== "audio") return null;
  return parts.slice(0, -2).join("/");
}

/**
 * Server-side guard: the audio object must live under this org's + meeting's prefix.
 * Accepts both legacy `organizations/{orgId}/meetings/{meetingId}/{file}` and the
 * human-readable `<Org (orgShort)>/[clients/<Client>|projects/<Project>]/meetings/<Date - Title (meetShort)>/audio/<file>` layout.
 */
export function isOrgMeetingAudioPath(
  storagePath: string | null | undefined,
  organizationId: string,
  meetingId: string,
): boolean {
  if (!storagePath || !organizationId || !meetingId) return false;
  if (storagePath.includes("..") || storagePath.includes("\\") || storagePath.startsWith("/")) return false;

  const legacyPrefix = `organizations/${organizationId}/meetings/${meetingId}/`;
  if (storagePath.startsWith(legacyPrefix)) {
    const rest = storagePath.slice(legacyPrefix.length);
    return rest.length > 0 && !rest.includes("/");
  }

  const parts = storagePath.split("/");
  if (parts.some((p) => !p)) return false;

  const orgSuffix = ` (${shortId(organizationId)})`;
  if (!parts[0]!.endsWith(orgSuffix)) return false;

  let meetingSeg: string | undefined;
  let audioDir: string | undefined;
  let fileSeg: string | undefined;

  if (parts.length === 5 && parts[1] === "meetings") {
    [, , meetingSeg, audioDir, fileSeg] = parts;
  } else if (
    parts.length === 7 &&
    (parts[1] === "clients" || parts[1] === "projects") &&
    parts[3] === "meetings"
  ) {
    [, , , , meetingSeg, audioDir, fileSeg] = parts;
  } else {
    return false;
  }

  if (audioDir !== "audio" || !fileSeg || !meetingSeg) return false;
  return meetingSeg.endsWith(` (${shortId(meetingId)})`);
}
