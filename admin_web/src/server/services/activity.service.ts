import 'server-only';
import type { AuthContext } from '../auth/context.ts';
import { requireOrgPermission } from '../authorization/tenant.ts';
import { gqlRead, gqlWrite } from '../firebase/admin.ts';

export interface ActivityEntryInput {
  action: string;
  entityType:
    | 'organization'
    | 'member'
    | 'invitation'
    | 'lead'
    | 'project'
    | 'meeting'
    | 'role'
    | 'analysis'
    | 'plan';
  entityId?: string | null;
  leadId?: string | null;
  projectId?: string | null;
  actorId?: string | null;
  actorName?: string;
  summary: string;
}

export async function recordActivity(
  organizationId: string,
  entry: ActivityEntryInput,
): Promise<void> {
  await gqlWrite(
    `mutation ServerInsertActivity(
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
      organizationId,
      action: entry.action,
      entityType: entry.entityType,
      entityId: entry.entityId ?? null,
      leadId: entry.leadId ?? null,
      projectId: entry.projectId ?? null,
      actorId: entry.actorId ?? null,
      actorName: entry.actorName ?? '',
      summary: entry.summary,
    },
  );
}

export async function listOrgActivity(
  ctx: AuthContext,
  organizationId: string,
  opts: { limit?: number; offset?: number } = {},
) {
  await requireOrgPermission(ctx, organizationId, 'activity.view');
  const limit = Math.min(Math.max(opts.limit ?? 50, 1), 200);
  const offset = Math.max(opts.offset ?? 0, 0);

  const res = await gqlRead<{
    activityLogs: Array<{
      id: string;
      organizationId: string;
      action: string;
      entityType: string;
      entityId: string | null;
      leadId: string | null;
      projectId: string | null;
      actorId: string | null;
      actorName: string;
      summary: string;
      createdAt: string;
    }>;
  }>(
    `query ServerListActivity($orgId: UUID!, $limit: Int!, $offset: Int!) {
      activityLogs(
        where: { organizationId: { eq: $orgId } }
        orderBy: [{ createdAt: DESC }]
        limit: $limit
        offset: $offset
      ) {
        id
        organizationId
        action
        entityType
        entityId
        leadId
        projectId
        actorId
        actorName
        summary
        createdAt
      }
    }`,
    { orgId: organizationId, limit: limit + 1, offset },
  );

  const rows = res.activityLogs ?? [];
  const hasMore = rows.length > limit;
  const items = hasMore ? rows.slice(0, limit) : rows;
  return {
    items,
    nextCursor: hasMore ? String(offset + limit) : null,
  };
}
