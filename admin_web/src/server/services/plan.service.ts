import 'server-only';
import { z } from 'zod';
import type { AuthContext } from '../auth/context.ts';
import { requireOrgMembership, requireOrgPermission } from '../authorization/tenant.ts';
import { gqlRead, gqlWrite } from '../firebase/admin.ts';
import { ApiError } from '../http/errors.ts';
import { generateProjectPlanServer } from '../ai/provider.ts';
import { normalizeProjectPlan } from '../../lib/plans/normalize.ts';
import { renderPlanHtml, renderPlanText } from '../../lib/plans/render.ts';
import type { ProjectPlanData, ProjectPlanRecord } from '../../lib/plans/types.ts';
import { recordActivity } from './activity.service.ts';
import { resolveServerAiConfigForUser } from './ai.service.ts';
import { deliverToRecipients, resolveProjectRecipients } from './delivery.service.ts';
import { getProjectDetail } from './project.service.ts';

export const generatePlanSchema = z.object({
  meetingIds: z.array(z.string().uuid()).max(100).optional(),
  instructions: z.string().trim().max(4000).optional().default(''),
  startDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  /** Revise the latest version instead of starting from scratch. */
  reviseFromPlanId: z.string().uuid().optional(),
});

export const updatePlanSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  status: z.enum(['draft', 'final', 'sent', 'archived']).optional(),
  /** Edited plan content: saved as a NEW version (the old one is kept). */
  plan: z.record(z.unknown()).optional(),
});

export const sendPlanSchema = z.object({
  recipientUids: z.array(z.string().min(1)).max(100).optional(),
  emails: z.array(z.string().trim().max(200)).max(50).optional(),
  message: z.string().trim().max(2000).optional().default(''),
});

const PLAN_FIELDS = `id organizationId projectId version title summary status planJson sourceMeetingIdsJson
  sourceAnalysisIdsJson instructions provider model generatedBy parentPlanId lastSentAt
  createdBy createdByName createdAt updatedBy updatedAt`;
const PLAN_LIST_FIELDS = `id organizationId projectId version title summary status provider model generatedBy
  parentPlanId lastSentAt createdBy createdByName createdAt updatedAt`;

interface SqlPlan {
  id: string;
  organizationId: string;
  projectId: string;
  version: number;
  title: string;
  summary: string;
  status: string;
  planJson?: string;
  sourceMeetingIdsJson?: string;
  sourceAnalysisIdsJson?: string;
  instructions?: string;
  provider: string;
  model: string;
  generatedBy: string;
  parentPlanId: string | null;
  lastSentAt: string | null;
  createdBy: string;
  createdByName: string;
  createdAt: string;
  updatedBy?: string;
  updatedAt: string;
  project?: { name: string } | null;
}

const parse = <T>(raw: string | undefined | null, fallback: T): T => {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
};

export function serializePlan(row: SqlPlan): ProjectPlanRecord {
  return {
    id: row.id,
    organizationId: row.organizationId,
    projectId: row.projectId,
    projectName: row.project?.name,
    version: row.version,
    title: row.title,
    summary: row.summary,
    status: row.status,
    plan: row.planJson ? normalizeProjectPlan(parse(row.planJson, {}), row.title) : null,
    sourceMeetingIds: parse<string[]>(row.sourceMeetingIdsJson, []),
    sourceAnalysisIds: parse<string[]>(row.sourceAnalysisIdsJson, []),
    instructions: row.instructions ?? '',
    provider: row.provider,
    model: row.model,
    generatedBy: row.generatedBy,
    parentPlanId: row.parentPlanId,
    lastSentAt: row.lastSentAt,
    createdBy: row.createdBy,
    createdByName: row.createdByName,
    createdAt: row.createdAt,
    updatedBy: row.updatedBy,
    updatedAt: row.updatedAt,
  };
}

export async function listProjectPlans(ctx: AuthContext, organizationId: string, projectId: string) {
  await getProjectDetail(ctx, organizationId, projectId); // access check
  const res = await gqlRead<{ projectPlans: SqlPlan[] }>(
    `query ServerListProjectPlans($projectId: UUID!) {
      projectPlans(where: { projectId: { eq: $projectId } }, orderBy: [{ version: DESC }]) { ${PLAN_LIST_FIELDS} }
    }`,
    { projectId },
  );
  return { items: (res.projectPlans ?? []).filter((p) => p.organizationId === organizationId).map(serializePlan) };
}

export async function listOrgPlans(ctx: AuthContext, organizationId: string, opts: { limit?: number } = {}) {
  await requireOrgPermission(ctx, organizationId, 'projects.view');
  const limit = Math.min(Math.max(opts.limit ?? 100, 1), 300);
  const res = await gqlRead<{ projectPlans: SqlPlan[] }>(
    `query ServerListOrgPlans($orgId: UUID!, $limit: Int!) {
      projectPlans(where: { organizationId: { eq: $orgId } }, orderBy: [{ updatedAt: DESC }], limit: $limit) {
        ${PLAN_LIST_FIELDS} project { name }
      }
    }`,
    { orgId: organizationId, limit },
  );
  return { items: (res.projectPlans ?? []).map(serializePlan) };
}

async function loadPlanRow(organizationId: string, projectId: string, planId: string): Promise<SqlPlan> {
  const res = await gqlRead<{ projectPlan: SqlPlan | null }>(
    `query ServerGetPlan($id: UUID!) { projectPlan(id: $id) { ${PLAN_FIELDS} project { name } } }`,
    { id: planId },
  );
  const row = res.projectPlan;
  if (!row || row.organizationId !== organizationId || row.projectId !== projectId) {
    throw new ApiError(404, 'NOT_FOUND', 'Plan not found.');
  }
  return row;
}

export async function getPlan(ctx: AuthContext, organizationId: string, projectId: string, planId: string) {
  await getProjectDetail(ctx, organizationId, projectId);
  return serializePlan(await loadPlanRow(organizationId, projectId, planId));
}

async function nextVersion(projectId: string): Promise<number> {
  const res = await gqlRead<{ projectPlans: Array<{ version: number }> }>(
    `query ServerLatestPlanVersion($projectId: UUID!) {
      projectPlans(where: { projectId: { eq: $projectId } }, orderBy: [{ version: DESC }], limit: 1) { version }
    }`,
    { projectId },
  );
  return (res.projectPlans?.[0]?.version ?? 0) + 1;
}

async function insertPlan(opts: {
  ctx: AuthContext;
  organizationId: string;
  projectId: string;
  plan: ProjectPlanData;
  meetingIds: string[];
  analysisIds: string[];
  instructions: string;
  provider: string;
  model: string;
  generatedBy: 'ai' | 'manual';
  parentPlanId: string | null;
}): Promise<string> {
  const version = await nextVersion(opts.projectId);
  const res = await gqlWrite<{ projectPlan_insert: { id: string } }>(
    `mutation ServerInsertPlan(
      $orgId: UUID! $projectId: UUID! $version: Int! $title: String! $summary: String! $planJson: String!
      $meetingIds: String! $analysisIds: String! $instructions: String! $provider: String! $model: String!
      $generatedBy: String! $parentPlanId: UUID $uid: String! $name: String!
    ) {
      projectPlan_insert(data: {
        organizationId: $orgId projectId: $projectId version: $version title: $title summary: $summary
        status: "draft" planJson: $planJson sourceMeetingIdsJson: $meetingIds sourceAnalysisIdsJson: $analysisIds
        instructions: $instructions provider: $provider model: $model generatedBy: $generatedBy
        parentPlanId: $parentPlanId createdBy: $uid createdByName: $name updatedBy: $uid
      })
    }`,
    {
      orgId: opts.organizationId,
      projectId: opts.projectId,
      version,
      title: opts.plan.title.slice(0, 200),
      summary: opts.plan.summary.slice(0, 4000),
      planJson: JSON.stringify(opts.plan),
      meetingIds: JSON.stringify(opts.meetingIds),
      analysisIds: JSON.stringify(opts.analysisIds),
      instructions: opts.instructions,
      provider: opts.provider,
      model: opts.model,
      generatedBy: opts.generatedBy,
      parentPlanId: opts.parentPlanId,
      uid: opts.ctx.uid,
      name: opts.ctx.name,
    },
  );
  return res.projectPlan_insert.id;
}

export async function generateProjectPlan(
  ctx: AuthContext,
  organizationId: string,
  projectId: string,
  input: z.infer<typeof generatePlanSchema>,
) {
  await requireOrgPermission(ctx, organizationId, 'projects.update');
  const project = await getProjectDetail(ctx, organizationId, projectId);

  // Inputs: saved project analyses + analyses stored on the project's meetings.
  const meetingsRes = await gqlRead<{
    meetings: Array<{ id: string; title: string; analysisId: string | null; analysisJson: string | null; createdAt: string }>;
  }>(
    `query ServerPlanMeetings($orgId: UUID!, $projectId: UUID!) {
      meetings(where: { organizationId: { eq: $orgId }, projectId: { eq: $projectId } }, orderBy: [{ createdAt: DESC }], limit: 100) {
        id title analysisId analysisJson createdAt
      }
    }`,
    { orgId: organizationId, projectId },
  );
  let meetings = (meetingsRes.meetings ?? []).filter((m) => m.analysisJson);
  if (input.meetingIds?.length) meetings = meetings.filter((m) => input.meetingIds!.includes(m.id));

  const fromMeetings = meetings.map((m) => ({ title: m.title, createdAt: m.createdAt, analysis: parse(m.analysisJson, {}) }));
  const linkedAnalysisIds = new Set(meetings.map((m) => m.analysisId).filter(Boolean));
  const fromAnalyses = input.meetingIds?.length
    ? []
    : project.analyses
        .filter((a) => !linkedAnalysisIds.has(a.id))
        .map((a) => ({ title: a.title, createdAt: a.createdAt, analysis: parse(a.analysisJson, {}) }));
  const analyses = [...fromMeetings, ...fromAnalyses].slice(0, 40);

  if (!analyses.length && !project.overview && !project.description) {
    throw new ApiError(
      400,
      'BAD_REQUEST',
      'Nothing to plan from yet: analyse at least one meeting session for this project (or add a project description).',
    );
  }

  let previousPlan: unknown;
  let parentPlanId: string | null = null;
  if (input.reviseFromPlanId) {
    const prev = await loadPlanRow(organizationId, projectId, input.reviseFromPlanId);
    previousPlan = parse(prev.planJson, null);
    parentPlanId = prev.id;
  }

  const team = await gqlRead<{ organizationMembers: Array<{ userUid: string; name: string; role: string }> }>(
    `query ServerPlanTeam($orgId: UUID!) {
      organizationMembers(where: { organizationId: { eq: $orgId }, status: { eq: "active" } }) { userUid name role }
    }`,
    { orgId: organizationId },
  );
  const teamMembers = (team.organizationMembers ?? [])
    .filter((m) => project.assignedTeam.includes(m.userUid))
    .map((m) => ({ name: m.name, role: m.role }));

  const cfg = await resolveServerAiConfigForUser(ctx.uid);
  const { plan, model } = await generateProjectPlanServer({
    cfg,
    input: {
      project: {
        name: project.name,
        description: project.description,
        leadName: project.leadName,
        category: project.category,
        status: project.status,
        objectives: project.objectives,
        scope: project.scope,
        deliverables: project.deliverables,
        budget: project.budget,
        currency: project.currency,
        timeline: project.timeline,
        technologies: project.technologies,
        overview: project.overview,
      },
      analyses,
      team: teamMembers,
      startDate: input.startDate ?? new Date().toISOString().slice(0, 10),
      instructions: input.instructions,
      previousPlan,
    },
  });

  const planId = await insertPlan({
    ctx,
    organizationId,
    projectId,
    plan,
    meetingIds: meetings.map((m) => m.id),
    analysisIds: project.analyses.map((a) => a.id),
    instructions: input.instructions ?? '',
    provider: cfg.provider,
    model,
    generatedBy: 'ai',
    parentPlanId,
  });

  await recordActivity(organizationId, {
    action: 'plan.generated',
    entityType: 'plan',
    entityId: planId,
    leadId: project.leadId,
    projectId,
    actorId: ctx.uid,
    actorName: ctx.name,
    summary: `${ctx.name} generated a project plan for ${project.name}`,
  });

  return getPlan(ctx, organizationId, projectId, planId);
}

export async function updatePlan(
  ctx: AuthContext,
  organizationId: string,
  projectId: string,
  planId: string,
  input: z.infer<typeof updatePlanSchema>,
) {
  await requireOrgPermission(ctx, organizationId, 'projects.update');
  const project = await getProjectDetail(ctx, organizationId, projectId);
  const current = await loadPlanRow(organizationId, projectId, planId);

  if (input.plan) {
    const plan = normalizeProjectPlan({ ...input.plan, ...(input.title ? { title: input.title } : {}) }, current.title);
    const newId = await insertPlan({
      ctx,
      organizationId,
      projectId,
      plan,
      meetingIds: parse(current.sourceMeetingIdsJson, []),
      analysisIds: parse(current.sourceAnalysisIdsJson, []),
      instructions: current.instructions ?? '',
      provider: current.provider,
      model: current.model,
      generatedBy: 'manual',
      parentPlanId: current.id,
    });
    await recordActivity(organizationId, {
      action: 'plan.edited',
      entityType: 'plan',
      entityId: newId,
      leadId: project.leadId,
      projectId,
      actorId: ctx.uid,
      actorName: ctx.name,
      summary: `${ctx.name} edited the plan for ${project.name} (new version)`,
    });
    return getPlan(ctx, organizationId, projectId, newId);
  }

  await gqlWrite(
    `mutation ServerUpdatePlanMeta($id: UUID!, $status: String, $title: String, $uid: String!) {
      projectPlan_update(id: $id, data: { status: $status, title: $title, updatedBy: $uid, updatedAt_expr: "request.time" })
    }`,
    { id: planId, status: input.status ?? undefined, title: input.title ?? undefined, uid: ctx.uid },
  );
  return getPlan(ctx, organizationId, projectId, planId);
}

export async function sendPlan(
  ctx: AuthContext,
  organizationId: string,
  projectId: string,
  planId: string,
  input: z.infer<typeof sendPlanSchema>,
) {
  const member = await requireOrgMembership(ctx, organizationId);
  if (!member.permissions.includes('projects.share') && !member.permissions.includes('projects.update')) {
    throw new ApiError(403, 'FORBIDDEN', 'Missing projects.share permission.');
  }
  const project = await getProjectDetail(ctx, organizationId, projectId);
  const record = serializePlan(await loadPlanRow(organizationId, projectId, planId));
  if (!record.plan) throw new ApiError(400, 'BAD_REQUEST', 'This plan has no content to send.');

  const recipients = await resolveProjectRecipients(
    organizationId,
    Array.from(new Set([...project.assignedTeam, project.createdBy])),
    input,
  );
  const subject = `[Briefly AI] ${project.name}: ${record.title} (v${record.version})`;
  const text = `${input.message ? `${input.message}\n— ${ctx.name}\n\n` : ''}${renderPlanText(record.plan, { projectName: project.name, version: record.version })}`;
  const html = renderPlanHtml(record.plan, {
    projectName: project.name,
    version: record.version,
    message: input.message,
    senderName: ctx.name,
  });
  const delivery = await deliverToRecipients({
    organizationId,
    projectId,
    entityType: 'plan',
    entityId: planId,
    subject,
    text,
    html,
    recipients,
    sender: { uid: ctx.uid, name: ctx.name, email: ctx.email },
  });

  await gqlWrite(
    `mutation ServerMarkPlanSent($id: UUID!, $at: Timestamp!, $uid: String!) {
      projectPlan_update(id: $id, data: { status: "sent", lastSentAt: $at, updatedBy: $uid, updatedAt_expr: "request.time" })
    }`,
    { id: planId, at: delivery.sentAt, uid: ctx.uid },
  );
  await recordActivity(organizationId, {
    action: 'plan.sent',
    entityType: 'plan',
    entityId: planId,
    leadId: project.leadId,
    projectId,
    actorId: ctx.uid,
    actorName: ctx.name,
    summary: `${ctx.name} sent plan v${record.version} of ${project.name} to ${recipients.length} member(s)`,
  });
  return delivery;
}
