import 'server-only';
import { z } from 'zod';
import type { AuthContext } from '../auth/context.ts';
import { requireOrgMembership, requireOrgPermission } from '../authorization/tenant.ts';
import { gqlRead, gqlWrite } from '../firebase/admin.ts';
import { ApiError } from '../http/errors.ts';
import { dcUuidSchema } from '../http/validation.ts';
import { deleteProjectArchive, syncProjectArchive } from '../storage/archive.ts';
import { recordActivity } from './activity.service.ts';
import { hydrateProjectDto, type RawProjectRow } from './hydration.ts';

export const createProjectSchema = z
  .object({
    leadId: dcUuidSchema.optional(),
    leadIds: z.array(dcUuidSchema).max(50).optional(),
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
  })
  .refine((v) => Boolean(v.leadId) || (v.leadIds != null && v.leadIds.length > 0), {
    message: 'At least one leadId is required.',
  });

export const updateProjectSchema = z.object({
  leadIds: z.array(dcUuidSchema).min(1).max(50).optional(),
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

const PROJECT_SELECT = `
  id
  organizationId
  leadId
  lead {
    id
    name
  }
  name
  description
  category
  status
  objectives
  scope
  deliverables
  budget
  currency
  timeline
  technologies
  overview
  overviewVersion
  createdByUid
  createdAt
  updatedByUid
  updatedAt
  projectMembers_on_project {
    userUid
    roleTag
    assignedAt
    user {
      uid
      name
      email
      photoUrl
    }
  }
  projectLeads_on_project {
    leadId
    lead {
      id
      name
    }
  }
`;

function isAssignedToProject(project: ReturnType<typeof hydrateProjectDto>, uid: string): boolean {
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

  const res = await gqlRead<{ projects: RawProjectRow[] }>(
    `query ServerListProjects($orgId: UUID!, $limit: Int!, $offset: Int!) {
      projects(
        where: { organizationId: { eq: $orgId } }
        orderBy: [{ updatedAt: DESC }]
        limit: $limit
        offset: $offset
      ) {
        ${PROJECT_SELECT}
      }
    }`,
    { orgId: organizationId, limit: limit + 1, offset },
  );

  let rows = (res.projects ?? []).map(hydrateProjectDto);
  const hasMore = rows.length > limit;
  if (hasMore) rows = rows.slice(0, limit);
  if (opts.leadId) rows = rows.filter((p) => p.leadId === opts.leadId || p.leadIds.includes(opts.leadId!));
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
    project: RawProjectRow | null;
    aiAnalyses: Array<{
      id: string;
      title: string;
      sourceType: string;
      sourceFileName: string;
      language: string;
      provider: string;
      transcriptionModel: string | null;
      analysisModel: string;
      transcript: unknown;
      analysis: unknown;
      createdByUid: string | null;
      createdBy: { name: string } | null;
      createdAt: string;
    }>;
  }>(
    `query ServerGetProject($id: UUID!) {
      project(id: $id) {
        ${PROJECT_SELECT}
      }
      aiAnalyses(where: { projectId: { eq: $id } }, orderBy: [{ createdAt: DESC }]) {
        id
        title
        sourceType
        sourceFileName
        language
        provider
        transcriptionModel
        analysisModel
        transcript
        analysis
        createdByUid
        createdBy {
          name
        }
        createdAt
      }
    }`,
    { id: projectId },
  );

  if (!res.project || res.project.organizationId !== organizationId) {
    throw new ApiError(404, 'NOT_FOUND', 'Project not found.');
  }

  const serialized = hydrateProjectDto(res.project);
  if (!canViewAll && !isAssignedToProject(serialized, ctx.uid)) {
    throw new ApiError(403, 'FORBIDDEN', 'You do not have access to this project.');
  }

  return {
    ...serialized,
    analyses: (res.aiAnalyses ?? []).map((a) => ({
      id: a.id,
      title: a.title,
      sourceType: a.sourceType,
      sourceFileName: a.sourceFileName,
      language: a.language,
      provider: a.provider,
      transcriptionModel: a.transcriptionModel,
      analysisModel: a.analysisModel,
      transcript: a.transcript ?? null,
      analysis: a.analysis ?? null,
      createdBy: a.createdByUid ?? '',
      createdByName: a.createdBy?.name ?? '',
      createdAt: a.createdAt,
    })),
  };
}

export async function createProject(
  ctx: AuthContext,
  organizationId: string,
  input: z.infer<typeof createProjectSchema>,
) {
  await requireOrgPermission(ctx, organizationId, 'projects.create');

  const uniqueLeadIds = Array.from(
    new Set([...(input.leadIds ?? []), ...(input.leadId ? [input.leadId] : [])]),
  );
  const primaryLeadId = input.leadId ?? uniqueLeadIds[0]!;

  for (const id of uniqueLeadIds) {
    const leadRes = await gqlRead<{ lead: { id: string; organizationId: string; name: string } | null }>(
      `query CheckLeadForProj($id: UUID!) { lead(id: $id) { id organizationId name } }`,
      { id },
    );
    if (!leadRes.lead || leadRes.lead.organizationId !== organizationId) {
      throw new ApiError(404, 'NOT_FOUND', 'Lead not found in this organization.');
    }
  }

  const inserted = await gqlWrite<{ project_insert: { id: string } }>(
    `mutation ServerCreateProject(
      $orgId: UUID!
      $leadId: UUID!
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
      $technologies: [String!]!
      $actorUid: String!
    ) {
      project_insert(
        data: {
          organizationId: $orgId
          leadId: $leadId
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
          technologies: $technologies
          overview: ""
          overviewVersion: 0
          createdByUid: $actorUid
          updatedByUid: $actorUid
        }
      )
    }`,
    {
      orgId: organizationId,
      leadId: primaryLeadId,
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
      technologies: input.technologies,
      actorUid: ctx.uid,
    },
  );

  const projectId = inserted.project_insert.id;
  await gqlWrite(
    `mutation InsertProjLeads($rows: [ProjectLead_Data!]!) {
      projectLead_insertMany(data: $rows)
    }`,
    {
      rows: uniqueLeadIds.map((leadId) => ({ projectId, organizationId, leadId })),
    },
  );

  await recordActivity(organizationId, {
    action: 'project.created',
    entityType: 'project',
    entityId: projectId,
    leadId: primaryLeadId,
    projectId,
    actorUid: ctx.uid,
    summary: `${ctx.name} created project ${input.name}`,
  });

  await syncProjectArchive(organizationId, projectId);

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

  const currentRes = await gqlRead<{
    project: { id: string; organizationId: string; leadId: string; name: string; status: string } | null;
  }>(
    `query CheckProjectBeforeUpdate($id: UUID!) {
      project(id: $id) { id organizationId leadId name status }
    }`,
    { id: projectId },
  );
  const current = currentRes.project;
  if (!current || current.organizationId !== organizationId) {
    throw new ApiError(404, 'NOT_FOUND', 'Project not found.');
  }

  const vars: Record<string, unknown> = { id: projectId, updatedByUid: ctx.uid };
  let uniqueLeadIds: string[] | undefined;
  if (input.leadIds !== undefined) {
    uniqueLeadIds = Array.from(new Set(input.leadIds));
    for (const id of uniqueLeadIds) {
      const leadRes = await gqlRead<{ lead: { id: string; organizationId: string } | null }>(
        `query CheckLeadForProjUpdate($id: UUID!) { lead(id: $id) { id organizationId } }`,
        { id },
      );
      if (!leadRes.lead || leadRes.lead.organizationId !== organizationId) {
        throw new ApiError(404, 'NOT_FOUND', 'Lead not found in this organization.');
      }
    }
    vars.leadId = uniqueLeadIds[0];
  }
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
  if (input.technologies !== undefined) vars.technologies = input.technologies;
  if (input.overview !== undefined) vars.overview = input.overview;
  if (input.overviewVersion !== undefined) vars.overviewVersion = input.overviewVersion;

  await gqlWrite(
    `mutation ServerUpdateProject(
      $id: UUID!
      $leadId: UUID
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
      $technologies: [String!]
      $overview: String
      $overviewVersion: Int
      $updatedByUid: String!
    ) {
      project_update(
        id: $id
        data: {
          leadId: $leadId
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
          technologies: $technologies
          overview: $overview
          overviewVersion: $overviewVersion
          updatedByUid: $updatedByUid
          updatedAt_expr: "request.time"
        }
      )
    }`,
    vars,
  );

  if (uniqueLeadIds !== undefined) {
    await gqlWrite(
      `mutation ReplaceProjLeadsTx(
        $projectId: UUID!
        $rows: [ProjectLead_Data!]!
      ) @transaction {
        projectLead_deleteMany(where: { projectId: { eq: $projectId } })
        projectLead_insertMany(data: $rows)
      }`,
      {
        projectId,
        rows: uniqueLeadIds.map((leadId) => ({ projectId, organizationId, leadId })),
      },
    );
  }

  if (input.assignedTeam !== undefined) {
    const uniqueTeam = Array.from(new Set(input.assignedTeam.filter(Boolean)));
    if (uniqueTeam.length === 0) {
      await gqlWrite(
        `mutation ClearProjTeam($projectId: UUID!) {
          projectMember_deleteMany(where: { projectId: { eq: $projectId } })
        }`,
        { projectId },
      );
    } else {
      const memberRows = uniqueTeam.map((userUid) => ({
        projectId,
        organizationId,
        userUid,
        roleTag: 'member',
      }));
      await gqlWrite(
        `mutation ReplaceProjTeamTx(
          $projectId: UUID!
          $rows: [ProjectMember_Data!]!
        ) @transaction {
          projectMember_deleteMany(where: { projectId: { eq: $projectId } })
          projectMember_insertMany(data: $rows)
        }`,
        { projectId, rows: memberRows },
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
    actorUid: ctx.uid,
    summary:
      input.status && input.status !== current.status
        ? `${ctx.name} moved project ${label} to ${input.status}`
        : input.assignedTeam
          ? `${ctx.name} updated the team of ${label}`
          : `${ctx.name} updated project ${label}`,
  });

  await syncProjectArchive(organizationId, projectId);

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
    `mutation ServerCascadeDeleteProjectTx($projectId: UUID!) @transaction {
      projectLead_deleteMany(where: { projectId: { eq: $projectId } })
      aiAnalysis_deleteMany(where: { projectId: { eq: $projectId } })
      project_delete(id: $projectId)
    }`,
    { projectId },
  );

  await deleteProjectArchive(organizationId, res.project);

  await recordActivity(organizationId, {
    action: 'project.deleted',
    entityType: 'project',
    entityId: projectId,
    leadId: res.project.leadId,
    projectId: null,
    actorUid: ctx.uid,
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
    aiAnalysis: { id: string; projectId: string | null; organizationId: string; title: string } | null;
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
    actorUid: ctx.uid,
    summary: `${ctx.name} deleted AI analysis "${res.aiAnalysis.title}"`,
  });

  return { deleted: true };
}
