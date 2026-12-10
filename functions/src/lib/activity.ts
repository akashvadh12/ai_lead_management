import { gqlWrite } from "./dataconnect";

export interface ActivityEntry {
  action: string;
  entityType: "organization" | "member" | "invitation" | "lead" | "project" | "meeting" | "analysis" | "plan";
  entityId?: string | null;
  leadId?: string | null;
  projectId?: string | null;
  actorId?: string | null;
  actorName?: string;
  summary: string;
}

export async function logActivity(orgId: string, entry: ActivityEntry): Promise<void> {
  await gqlWrite(
    `mutation InsertActivity(
      $organizationId: UUID!
      $action: String!
      $entityType: String!
      $entityId: String
      $leadId: String
      $projectId: String
      $actorId: String
      $actorName: String!
      $summary: String!
    ) {
      activityLog_insert(
        data: {
          organizationId: $organizationId
          action: $action
          entityType: $entityType
          entityId: $entityId
          leadId: $leadId
          projectId: $projectId
          actorId: $actorId
          actorName: $actorName
          summary: $summary
        }
      )
    }`,
    {
      organizationId: orgId,
      action: entry.action,
      entityType: entry.entityType,
      entityId: entry.entityId ?? null,
      leadId: entry.leadId ?? null,
      projectId: entry.projectId ?? null,
      actorId: entry.actorId ?? null,
      actorName: entry.actorName ?? "",
      summary: entry.summary,
    },
  );
}

/** Describes a lead change for the activity log; null when not worth logging. */
export function describeLeadChange(
  before: Record<string, unknown> | undefined,
  after: Record<string, unknown>,
): { action: string; summary: string } | null {
  const name = String(after.name ?? "lead");
  if (!before) return { action: "lead.created", summary: `created lead ${name}` };
  if (before.archived !== after.archived) {
    return after.archived
      ? { action: "lead.archived", summary: `archived ${name}` }
      : { action: "lead.restored", summary: `restored ${name}` };
  }
  if (before.status !== after.status) {
    return { action: "lead.status_changed", summary: `moved ${name} to ${String(after.status)}` };
  }
  const beforeAssignee = before.assignedToUid ?? before.assignedTo;
  const afterAssignee = after.assignedToUid ?? after.assignedTo;
  if (beforeAssignee !== afterAssignee) {
    return afterAssignee
      ? { action: "lead.assigned", summary: `assigned ${name} to ${String(after.assignedToName ?? "a member")}` }
      : { action: "lead.unassigned", summary: `unassigned ${name}` };
  }
  if (before.lastContactedAt !== after.lastContactedAt && after.lastContactedAt) {
    return { action: "lead.contacted", summary: `logged contact with ${name}` };
  }
  const fields = ["name", "companyName", "contactPerson", "email", "phone", "whatsapp", "source", "priority", "description", "tagsJson", "tags"];
  const changed = fields.some((f) => JSON.stringify(before[f]) !== JSON.stringify(after[f]));
  return changed ? { action: "lead.updated", summary: `updated ${name}` } : null;
}
