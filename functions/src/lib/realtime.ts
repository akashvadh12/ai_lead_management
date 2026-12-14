import { randomUUID } from "node:crypto";
import { gqlRead } from "./dataconnect";
import { firestore } from "./firebase";

let lastTs = 0;
let warned = false;

export type WorkerRealtimeChannel =
  | "meetings"
  | "analyses"
  | "projects"
  | "activity"
  | "dashboard";

export async function publishWorkerRealtimeSignal(input: {
  organizationId: string;
  channels: WorkerRealtimeChannel[];
  entityType?: string;
  entityId?: string;
  projectId?: string | null;
  actorUid?: string | null;
}): Promise<void> {
  if (!input.organizationId || !input.channels.length) return;
  try {
    const res = await gqlRead<{
      organizationMembers: Array<{ userUid: string; status: string }>;
    }>(
      `query WorkerRealtimeOrgUids($orgId: UUID!) {
        organizationMembers(where: { organizationId: { eq: $orgId } }) {
          userUid
          status
        }
      }`,
      { orgId: input.organizationId },
    );
    const uids = Array.from(
      new Set(
        (res.organizationMembers ?? [])
          .filter((m) => m.status === "active" && m.userUid)
          .map((m) => m.userUid),
      ),
    );
    if (!uids.length) return;

    lastTs = Math.max(Date.now(), lastTs + 1);
    const ts = lastTs;
    const rev = randomUUID().slice(0, 12);
    const orgChannels: Record<string, number> = {};
    for (const ch of new Set(input.channels)) {
      orgChannels[ch] = ts;
    }

    const payload = {
      updatedAt: ts,
      orgs: { [input.organizationId]: orgChannels },
      latest: {
        rev,
        ts,
        orgId: input.organizationId,
        channels: [...new Set(input.channels)],
        entityType: input.entityType ?? null,
        entityId: input.entityId ?? null,
        projectId: input.projectId ?? null,
        actorUid: input.actorUid ?? null,
        source: "worker",
      },
    };

    for (let i = 0; i < uids.length; i += 450) {
      const batch = firestore.batch();
      for (const uid of uids.slice(i, i + 450)) {
        batch.set(firestore.collection("sync_users").doc(uid), payload, { merge: true });
      }
      await batch.commit();
    }
  } catch (err) {
    if (!warned) {
      warned = true;
      console.warn("Worker realtime signal skipped", err instanceof Error ? err.message : err);
    }
  }
}
