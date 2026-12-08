import { db, FieldValue } from "./firebase";

export interface ActivityEntry {
  action: string;
  entityType: "organization" | "member" | "invitation" | "lead" | "project";
  entityId?: string | null;
  leadId?: string | null;
  projectId?: string | null;
  actorId?: string | null;
  actorName?: string;
  summary: string;
}

export function activityRef(orgId: string) {
  return db.collection("organizations").doc(orgId).collection("activityLogs").doc();
}

export function activityData(orgId: string, entry: ActivityEntry) {
  return {
    organizationId: orgId,
    action: entry.action,
    entityType: entry.entityType,
    entityId: entry.entityId ?? null,
    leadId: entry.leadId ?? null,
    projectId: entry.projectId ?? null,
    actorId: entry.actorId ?? null,
    actorName: entry.actorName ?? "",
    summary: entry.summary,
    createdAt: FieldValue.serverTimestamp(),
  };
}

export async function logActivity(orgId: string, entry: ActivityEntry): Promise<void> {
  await activityRef(orgId).set(activityData(orgId, entry));
}
