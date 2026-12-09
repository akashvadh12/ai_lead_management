import 'server-only';
import { z } from 'zod';
import type { AuthContext } from '../auth/context.ts';
import { requireOrgMembership, requireOrgPermission } from '../authorization/tenant.ts';
import { gqlRead, gqlWrite } from '../firebase/admin.ts';
import { ApiError } from '../http/errors.ts';
import { recordActivity } from './activity.service.ts';

export const createProjectSchema = z.object({
  leadId: z.string().uuid(),
  name: z.string().trim().min(1).max(160),
  description: z.string().trim().max(4000).optional().default(''),
  category: z.string().trim().max(40).optional().default('other'),
  status: z.string().trim().max(40).optional().default('discovery'),
  objectives: z.string().trim().max(4000).optional().default(''),
  scope: z.string().trim().max(4000).optional().default(''),
  deliverables: z.string().trim().max(4000).optional().default(''),
  budget: z.number().nonnegative().nullable().optional(),
  currency: z.string().trim().max(10).optional().default('INR'),
  timeline: z.string().trim().max(200).optional().default(''),
  technologies: z.array(z.string().trim().max(60)).max(30).optional().default([]),
});

export const updateProjectSchema = z.object({
  name: z.string().trim().min(1).max(160).optional(),
  description: z.string().trim().max(4000).optional(),
  category: z.string().trim().max(40).optional(),
  status: z.string().trim().max(40).optional(),
  objectives: z.string().trim().max(4000).optional(),
  scope: z.string().trim().max(4000).optional(),
  deliverables: z.string().trim().max(4000).optional(),
  budget: z.number().nonnegative().nullable().optional(),
  currency: z.string().trim().max(10).optional(),
  timeline: z.string().trim().max(200).optional(),
  technologies: z.array(z.string().trim().max(60)).max(30).optional(),
  assignedTeam: z.array(z.string().min(1)).max(50).optional(),
  overview: z.string().max(32000).optional(),
  overviewVersion: z.number().int().nonnegative().optional(),
});

interface SqlProject {
  id: string;
  organizationId: string;
  leadId: string;
  leadName: string;
  name: string;
  description: string;
  category: string;
  status: string;
  objectives: string;
  scope: string;
  deliverables: string;
  budget: number | null;
  currency: string;
  timeline: string;
  technologiesJson: string;
  assignedTeamJson: string;
  overview: string;
  overviewVersion: number;
  createdBy: string;
  createdAt: string;
  updatedBy: string;
  updatedAt: string;
}

function parseJsonArray<T>(raw: string | null | undefined): T[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function serializeProject(row: SqlProject) {
  const rawTeam = parseJsonArray<unknown>(row.assignedTeamJson);
  const assignedTeam = rawTeam
    .map((entry) =>
      typeof entry === 'string'
        ? entry
        : entry && typeof entry === 'object' && typeof (entry as { userId?: unknown }).userId === 'string'
          ? (entry as { userId: string }).userId
          : '',
    )
    .filter(Boolean);
  return {
    ...row,
    technologies: parseJsonArray<string>(row.technologiesJson),
    assignedTeam,
  };
}

function isAssignedToProject(project: ReturnType<typeof serializeProject>, uid: string): boolean {
  return project.createdBy === uid || project.assignedTeam.includes(uid);
}

export async function listProjects(
  ctx: AuthContext,
  organizationId: string,
  opts: { leadId?: string; limit?: number; offset?: number } = {},
) {
  const member = await requireOrgMembership(ctx, organizationId);
  const canViewAll = member.permissions.includes('projects.view');
  const limit = Math.min(Math.max(opts.limit ?? 50, 1), 200);
  const offset = Math.max(opts.offset ?? 0, 0);

  const res = await gqlRead<{ projects: SqlProject[] }>(
    `query ServerListProjects($orgId: UUID!, $limit: Int!, $offset: Int!) {
      projects(
        where: { organizationId: { eq: $orgId } }
        orderBy: [{ updatedAt: DESC }]
        limit: $limit
        offset: $offset
      ) {
        id organizationId leadId leadName name description category status objectives
        scope deliverables budget currency timeline technologiesJson assignedTeamJson
        overview overviewVersion createdBy createdAt updatedBy updatedAt
      }
    }`,
    { orgId: organizationId, limit: limit + 1, offset },
  );

  let rows = (res.projects ?? []).map(serializeProject);
  const hasMore = rows.length > limit;
  if (hasMore) rows = rows.slice(0, limit);
  if (opts.leadId) rows = rows.filter((p) => p.leadId === opts.leadId);
  if (!canViewAll) rows = rows.filter((p) => isAssignedToProject(p, ctx.uid));

  return {
    items: rows,
    nextCursor: hasMore ? String(offset + limit) : null,
  };
}

export async function getProjectDetail(ctx: AuthContext, organizationId: string, projectId: string) {
  const member = await requireOrgMembership(ctx, organizationId);
  const canViewAll = member.permissions.includes('projects.view');

  const res = await gqlRead<{
    project: SqlProject | null;
    aiAnalyses: Array<{
      id: string;
      title: string;
      sourceType: string;
      sourceFileName: string;
      language: string;
      provider: string;
      transcriptionModel: string | null;
      analysisModel: string;
      transcriptJson: string;
      analysisJson: string;
      createdBy: string;
      createdByName: string;
      createdAt: string;
    }>;
  }>(
    `query ServerGetProject($id: UUID!) {
      project(id: $id) {
        id organizationId leadId leadName name description category status objectives
        scope deliverables budget currency timeline technologiesJson assignedTeamJson
        overview overviewVersion createdBy createdAt updatedBy updatedAt
      }
      aiAnalyses(where: { projectId: { eq: $id } }, orderBy: [{ createdAt: DESC }]) {
        id title sourceType sourceFileName language provider transcriptionModel
        analysisModel transcriptJson analysisJson createdBy createdByName createdAt
      }
    }`,
    { id: projectId },
  );

  if (!res.project || res.project.organizationId !== organizationId) {
    throw new ApiError(404, 'NOT_FOUND', 'Project not found.');
  }

  const serialized = serializeProject(res.project);
  if (!canViewAll && !isAssignedToProject(serialized, ctx.uid)) {
    throw new ApiError(403, 'FORBIDDEN', 'You do not have access to this project.');
  }

  return {
    ...serialized,
    analyses: res.aiAnalyses ?? [],
  };
}

export async function createProject(
  ctx: AuthContext,
  organizationId: string,
  input: z.infer<typeof createProjectSchema>,
) {
  await requireOrgPermission(ctx, organizationId, 'projects.create');

  const leadRes = await gqlRead<{ lead: { id: string; organizationId: string; name: string } | null }>(
    `query CheckLeadForProj($id: UUID!) { lead(id: $id) { id organizationId name } }`,
    { id: input.leadId },
  );
  if (!leadRes.lead || leadRes.lead.organizationId !== organizationId) {
    throw new ApiError(404, 'NOT_FOUND', 'Lead not found in this organization.');
  }

  const inserted = await gqlWrite<{ project_insert: { id: string } }>(
    `mutation ServerCreateProject(
      $orgId: UUID!
      $leadId: UUID!
      $leadName: String!
      $name: String!
      $description: String!
      $category: String!
      $status: String!
      $objectives: String!
      $scope: String!
      $deliverables: String!
      $budget: Float
      $currency: String!
      $timeline: String!
      $technologiesJson: String!
      $actorUid: String!
    ) {
      project_insert(
        data: {
          organizationId: $orgId
          leadId: $leadId
          leadName: $leadName
          name: $name
          description: $description
          category: $category
          status: $status
          objectives: $objectives
          scope: $scope
          deliverables: $deliverables
          budget: $budget
          currency: $currency
          timeline: $timeline
          technologiesJson: $technologiesJson
          assignedTeamJson: "[]"
          overview: ""
          overviewVersion: 0
          createdBy: $actorUid
          updatedBy: $actorUid
        }
      )
    }`,
    {
      orgId: organizationId,
      leadId: input.leadId,
      leadName: leadRes.lead.name,
      name: input.name,
      description: input.description,
      category: input.category,
      status: input.status,
      objectives: input.objectives,
      scope: input.scope,
      deliverables: input.deliverables,
      budget: input.budget ?? null,
      currency: input.currency,
      timeline: input.timeline,
      technologiesJson: JSON.stringify(input.technologies),
      actorUid: ctx.uid,
    },
  );

  const projectId = inserted.project_insert.id;
  await recordActivity(organizationId, {
    action: 'project.created',
    entityType: 'project',
    entityId: projectId,
    leadId: input.leadId,
    projectId,
    actorId: ctx.uid,
    actorName: ctx.name,
    summary: `${ctx.name} created project ${input.name}`,
  });

  return getProjectDetail(ctx, organizationId, projectId);
}

export async function updateProject(
  ctx: AuthContext,
  organizationId: string,
  projectId: string,
  input: z.infer<typeof updateProjectSchema>,
) {
  const member = await requireOrgPermission(ctx, organizationId, 'projects.update');
  if (input.assignedTeam !== undefined && !member.permissions.includes('projects.manage')) {
    throw new ApiError(403, 'FORBIDDEN', 'Missing projects.manage permission.');
  }

  const currentRes = await gqlRead<{ project: SqlProject | null }>(
    `query CheckProjectBeforeUpdate($id: UUID!) {
      project(id: $id) { id organizationId leadId name status }
    }`,
    { id: projectId },
  );
  const current = currentRes.project;
  if (!current || current.organizationId !== organizationId) {
    throw new ApiError(404, 'NOT_FOUND', 'Project not found.');
  }

  const vars: Record<string, unknown> = { id: projectId, updatedBy: ctx.uid };
  if (input.name !== undefined) vars.name = input.name;
  if (input.description !== undefined) vars.description = input.description;
  if (input.category !== undefined) vars.category = input.category;
  if (input.status !== undefined) vars.status = input.status;
  if (input.objectives !== undefined) vars.objectives = input.objectives;
  if (input.scope !== undefined) vars.scope = input.scope;
  if (input.deliverables !== undefined) vars.deliverables = input.deliverables;
  if (input.budget !== undefined) vars.budget = input.budget;
  if (input.currency !== undefined) vars.currency = input.currency;
  if (input.timeline !== undefined) vars.timeline = input.timeline;
  if (input.technologies !== undefined) vars.technologiesJson = JSON.stringify(input.technologies);
  if (input.assignedTeam !== undefined) vars.assignedTeamJson = JSON.stringify(input.assignedTeam);
  if (input.overview !== undefined) vars.overview = input.overview;
  if (input.overviewVersion !== undefined) vars.overviewVersion = input.overviewVersion;

  await gqlWrite(
    `mutation ServerUpdateProject(
      $id: UUID!
      $name: String
      $description: String
      $category: String
      $status: String
      $objectives: String
      $scope: String
      $deliverables: String
      $budget: Float
      $currency: String
      $timeline: String
      $technologiesJson: String
      $assignedTeamJson: String
      $overview: String
      $overviewVersion: Int
      $updatedBy: String!
    ) {
      project_update(
        id: $id
        data: {
          name: $name
          description: $description
          category: $category
          status: $status
          objectives: $objectives
          scope: $scope
          deliverables: $deliverables
          budget: $budget
          currency: $currency
          timeline: $timeline
          technologiesJson: $technologiesJson
          assignedTeamJson: $assignedTeamJson
          overview: $overview
          overviewVersion: $overviewVersion
          updatedBy: $updatedBy
          updatedAt_expr: "request.time"
        }
      )
    }`,
    vars,
  );

  if (input.assignedTeam !== undefined) {
    await gqlWrite(
      `mutation ClearProjTeam($projectId: UUID!) {
        projectMember_deleteMany(where: { projectId: { eq: $projectId } })
      }`,
      { projectId },
    );
    for (const userUid of input.assignedTeam) {
      await gqlWrite(
        `mutation UpsertProjTeamMember($projectId: UUID!, $orgId: UUID!, $userUid: String!, $roleTag: String!) {
          projectMember_upsert(
            data: { projectId: $projectId, organizationId: $orgId, userUid: $userUid, roleTag: $roleTag }
          )
        }`,
        {
          projectId,
          orgId: organizationId,
          userUid,
          roleTag: 'member',
        },
      );
    }
  }

  const label = input.name ?? current.name;
  await recordActivity(organizationId, {
    action:
      input.status && input.status !== current.status
        ? 'project.status_changed'
        : input.assignedTeam
          ? 'project.team_changed'
          : 'project.updated',
    entityType: 'project',
    entityId: projectId,
    leadId: current.leadId,
    projectId,
    actorId: ctx.uid,
    actorName: ctx.name,
    summary:
      input.status && input.status !== current.status
        ? `${ctx.name} moved project ${label} to ${input.status}`
        : input.assignedTeam
          ? `${ctx.name} updated the team of ${label}`
          : `${ctx.name} updated project ${label}`,
  });

  return getProjectDetail(ctx, organizationId, projectId);
}

export async function deleteProjectCascade(
  ctx: AuthContext,
  organizationId: string,
  projectId: string,
) {
  await requireOrgPermission(ctx, organizationId, 'projects.delete');
  const res = await gqlRead<{
    project: { id: string; organizationId: string; leadId: string; name: string } | null;
  }>(
    `query CheckProjectDelete($id: UUID!) { project(id: $id) { id organizationId leadId name } }`,
    { id: projectId },
  );
  if (!res.project || res.project.organizationId !== organizationId) {
    throw new ApiError(404, 'NOT_FOUND', 'Project not found.');
  }

  await gqlWrite(
    `mutation ServerCascadeDeleteProject($projectId: UUID!) {
      aiAnalysis_deleteMany(where: { projectId: { eq: $projectId } })
      projectMember_deleteMany(where: { projectId: { eq: $projectId } })
      project_delete(id: $projectId)
    }`,
    { projectId },
  );

  await recordActivity(organizationId, {
    action: 'project.deleted',
    entityType: 'project',
    entityId: projectId,
    leadId: res.project.leadId,
    projectId,
    actorId: ctx.uid,
    actorName: ctx.name,
    summary: `${ctx.name} permanently deleted project "${res.project.name}"`,
  });

  return { deleted: true };
}

export async function deleteAiAnalysis(
  ctx: AuthContext,
  organizationId: string,
  projectId: string,
  analysisId: string,
) {
  await requireOrgPermission(ctx, organizationId, 'projects.update');
  const res = await gqlRead<{
    project: { id: string; organizationId: string } | null;
    aiAnalysis: { id: string; projectId: string; organizationId: string; title: string } | null;
  }>(
    `query CheckAnalysisDelete($projectId: UUID!, $analysisId: UUID!) {
      project(id: $projectId) { id organizationId }
      aiAnalysis(id: $analysisId) { id projectId organizationId title }
    }`,
    { projectId, analysisId },
  );
  if (!res.project || res.project.organizationId !== organizationId) {
    throw new ApiError(404, 'NOT_FOUND', 'Project not found.');
  }
  if (
    !res.aiAnalysis ||
    res.aiAnalysis.projectId !== projectId ||
    res.aiAnalysis.organizationId !== organizationId
  ) {
    throw new ApiError(404, 'NOT_FOUND', 'Analysis not found.');
  }

  await gqlWrite(
    `mutation ServerDeleteAiAnalysis($id: UUID!) {
      aiAnalysis_delete(id: $id)
    }`,
    { id: analysisId },
  );

  await recordActivity(organizationId, {
    action: 'analysis.deleted',
    entityType: 'analysis',
    entityId: analysisId,
    projectId,
    actorId: ctx.uid,
    actorName: ctx.name,
    summary: `${ctx.name} deleted AI analysis "${res.aiAnalysis.title}"`,
  });

  return { deleted: true };
}
