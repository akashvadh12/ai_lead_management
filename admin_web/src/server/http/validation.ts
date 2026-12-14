import { z } from 'zod';

/**
 * Accepts both standard hyphenated UUIDs (36 chars) and Firebase Data Connect's
 * compact lowercase hex UUID format (32 chars without hyphens).
 */
const DC_UUID_RE =
  /^[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}$/i;

export const dcUuidSchema = z.string().trim().regex(DC_UUID_RE, 'Invalid UUID.');

export function findRecentDuplicateOrg<T extends { id: string; name: string; createdAt: string }>(
  ownedOrgs: readonly T[],
  requestedName: string,
  nowMs = Date.now(),
  windowMs = 30_000,
): T | null {
  const target = requestedName.trim().toLowerCase();
  if (!target) return null;
  for (const org of ownedOrgs) {
    if (org.name.trim().toLowerCase() !== target) continue;
    const createdMs = Date.parse(org.createdAt);
    if (Number.isFinite(createdMs) && Math.abs(nowMs - createdMs) <= windowMs) {
      return org;
    }
  }
  return null;
}
