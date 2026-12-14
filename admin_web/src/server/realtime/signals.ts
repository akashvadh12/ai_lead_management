import 'server-only';
import { randomUUID } from 'node:crypto';
import { after } from 'next/server';
import {
  publishRealtimeSignalCore,
  type PublishRealtimeSignalInput,
} from '../../lib/realtime/signals-core.ts';
import { adminFirestore, gqlRead } from '../firebase/admin.ts';

const MEMBER_UID_CACHE_TTL_MS = 15_000;
const memberUidCache = new Map<string, { uids: string[]; expiresAt: number }>();
let warnedOnce = false;

async function listActiveOrgMemberUids(organizationId: string): Promise<string[]> {
  const now = Date.now();
  const cached = memberUidCache.get(organizationId);
  if (cached && cached.expiresAt > now) {
    return cached.uids;
  }
  const res = await gqlRead<{
    organizationMembers: Array<{ userUid: string; status: string }>;
  }>(
    `query RealtimeOrgMemberUids($orgId: UUID!) {
      organizationMembers(where: { organizationId: { eq: $orgId } }) {
        userUid
        status
      }
    }`,
    { orgId: organizationId },
  );
  const uids = Array.from(
    new Set(
      (res.organizationMembers ?? [])
        .filter((m) => m.status === 'active' && m.userUid)
        .map((m) => m.userUid),
    ),
  );
  memberUidCache.set(organizationId, { uids, expiresAt: now + MEMBER_UID_CACHE_TTL_MS });
  return uids;
}

export async function publishRealtimeSignal(input: PublishRealtimeSignalInput): Promise<void> {
  if (
    input.organizationId &&
    (input.channels.includes('team') || input.channels.includes('organizations'))
  ) {
    memberUidCache.delete(input.organizationId);
  }
  await publishRealtimeSignalCore(input, {
    listOrgMemberUids: listActiveOrgMemberUids,
    makeRev: () => randomUUID().slice(0, 12),
    writeBatch: async (items) => {
      const batch = adminFirestore.batch();
      for (const { uid, payload } of items) {
        batch.set(adminFirestore.collection('sync_users').doc(uid), payload, { merge: true });
      }
      await batch.commit();
    },
    logWarn: (message, detail) => {
      if (!warnedOnce) {
        warnedOnce = true;
        console.warn(message, detail);
      }
    },
  });
}

/**
 * Schedules a non-blocking real-time invalidation signal after the HTTP response flushes.
 * Safe in unit tests / scripts outside Next.js request scope.
 */
export function scheduleRealtimeSignal(input: PublishRealtimeSignalInput): void {
  const task = () => publishRealtimeSignal(input);
  try {
    after(task);
  } catch {
    void task();
  }
}
