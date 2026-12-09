import { gqlWrite } from "./dataconnect";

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
