import 'server-only';
import { randomUUID } from 'node:crypto';
import { after } from 'next/server';
import { z } from 'zod';
import { GEMINI_FAST_MODEL } from '../../lib/ai/gemini-models.ts';
import type { AuthContext } from '../auth/context.ts';
import { requireOrgMembership, requireOrgPermission } from '../authorization/tenant.ts';
import { decidePlanTier } from '../ai/gemini/decisions.ts';
import { gqlRead, gqlWrite } from '../firebase/admin.ts';
import { ApiError } from '../http/errors.ts';
import { dcUuidSchema } from '../http/validation.ts';
import { generateProjectPlanServer } from '../ai/provider.ts';
import { syncPlanArchive } from '../storage/archive.ts';
import { normalizeProjectPlan } from '../../lib/plans/normalize.ts';
import { renderPlanHtml, renderPlanText } from '../../lib/plans/render.ts';
import type { ProjectPlanData, ProjectPlanRecord } from '../../lib/plans/types.ts';
import { recordActivity } from './activity.service.ts';
import { resolveServerAiConfigForUser } from './ai.service.ts';
import { deliverToRecipients, resolveProjectRecipients } from './delivery.service.ts';
import { getProjectDetail } from './project.service.ts';
import { progressivePlanEnabled, startPlanJob } from './plan_progressive.service.ts';

/** Plain text of a meeting's primary transcript row (fullText, or its segments when fullText is missing). */
export function primaryTranscriptText(
  rows: Array<{ isPrimary: boolean; transcript: unknown }> | null | undefined,
): string {
  const list = rows ?? [];
  const row = list.find((r) => r.isPrimary) ?? list[0];
  const t = row?.transcript;
  if (!t) return '';
  if (typeof t === 'string') return t.trim();
  if (typeof t !== 'object') return '';
  const o = t as { fullText?: unknown; segments?: unknown };
  if (typeof o.fullText === 'string' && o.fullText.trim()) return o.fullText.trim();
  if (Array.isArray(o.segments)) {
    return o.segments
      .map((seg) => {
        const x = (seg && typeof seg === 'object' ? seg : {}) as { start?: unknown; speaker?: unknown; text?: unknown };
        return typeof x.text === 'string' ? `[${String(x.start ?? '')}] ${String(x.speaker ?? 'Speaker')}: ${x.text}` : '';
      })
      .filter(Boolean)
      .join('\n');
  }
  return '';
}

function schedulePlanArchiveSync(task: () => Promise<void>) {
  try {
    after(task);
  } catch {
    void task();
  }
}

export const generatePlanSchema = z.object({
  meetingIds: z.array(dcUuidSchema).max(100).optional(),
  instructions: z.string().trim().max(4000).optional().default(''),
  startDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  /** Language of the plan's free text (English, Hindi in Devanagari, or Hinglish in Roman script). */
  language: z.enum(['en', 'hi', 'hinglish']).optional().default('en'),
  /** Revise the latest version instead of starting from scratch. */
  reviseFromPlanId: dcUuidSchema.optional(),
});

export const updatePlanSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  status: z.enum(['draft', 'final', 'sent', 'archived']).optional(),
  /** Edited plan content: saved as a NEW version (the old one is kept). */
  plan: z.record(z.string(), z.unknown()).optional(),
});

export const sendPlanSchema = z.object({
  recipientUids: z.array(z.string().min(1)).max(100).optional(),
  emails: z.array(z.string().trim().max(200)).max(50).optional(),
  message: z.string().trim().max(2000).optional().default(''),
});

const PLAN_FIELDS = `
  id organizationId projectId version title summary status plan
  instructions provider model generatedBy parentPlanId lastSentAt
  createdByUid createdBy { name } createdAt updatedByUid updatedAt
  projectPlanMeetings_on_plan { meetingId }
  projectPlanAnalyses_on_plan { analysisId }
`;

const PLAN_LIST_FIELDS = `
  id organizationId projectId version title summary status plan provider model generatedBy
  parentPlanId lastSentAt createdByUid createdBy { name } createdAt updatedAt
`;

interface SqlPlan {
  id: string;
  organizationId: string;
  projectId: string;
  version: number;
  title: string;
  summary: string;
  status: string;
  plan?: unknown;
  instructions?: string;
  provider: string;
  model: string;
  generatedBy: string;
  parentPlanId: string | null;
  lastSentAt: string | null;
  createdByUid: string | null;
  createdBy?: { name: string } | null;
  createdAt: string;
  updatedByUid?: string | null;
  updatedAt: string;
  project?: {
    name: string;
    createdByUid?: string | null;
    projectMembers_on_project?: Array<{ userUid: string }> | null;
  } | null;
  projectPlanMeetings_on_plan?: Array<{ meetingId: string }> | null;
  projectPlanAnalyses_on_plan?: Array<{ analysisId: string }> | null;
}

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
    plan: row.plan ? normalizeProjectPlan(row.plan, row.title) : null,
    sourceMeetingIds: (row.projectPlanMeetings_on_plan ?? []).map((m) => m.meetingId),
    sourceAnalysisIds: (row.projectPlanAnalyses_on_plan ?? []).map((a) => a.analysisId),
    instructions: row.instructions ?? '',
    provider: row.provider,
    model: row.model,
    generatedBy: row.generatedBy,
    parentPlanId: row.parentPlanId,
    lastSentAt: row.lastSentAt,
    createdBy: row.createdByUid ?? '',
    createdByName: row.createdBy?.name ?? '',
    createdAt: row.createdAt,
    updatedBy: row.updatedByUid ?? undefined,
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
  const member = await requireOrgMembership(ctx, organizationId);
  const canViewAll = member.permissions.includes('projects.view');
  const limit = Math.min(Math.max(opts.limit ?? 100, 1), 300);
  const res = await gqlRead<{ projectPlans: SqlPlan[] }>(
    `query ServerListOrgPlans($orgId: UUID!, $limit: Int!) {
      projectPlans(where: { organizationId: { eq: $orgId } }, orderBy: [{ updatedAt: DESC }], limit: $limit) {
        ${PLAN_LIST_FIELDS}
        project {
          name
          createdByUid
          projectMembers_on_project { userUid }
        }
      }
    }`,
    { orgId: organizationId, limit },
  );
  const visible = (res.projectPlans ?? []).filter((p) => {
    if (canViewAll) return true;
    if (p.project?.createdByUid === ctx.uid) return true;
    return (p.project?.projectMembers_on_project ?? []).some((m) => m.userUid === ctx.uid);
  });
  return { items: visible.map(serializePlan) };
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
  const planId = randomUUID();
  const version = await nextVersion(opts.projectId);
  const uniqueMeetingIds = Array.from(new Set(opts.meetingIds.filter(Boolean)));
  const uniqueAnalysisIds = Array.from(new Set(opts.analysisIds.filter(Boolean)));

  const extraVarDecls: string[] = [];
  const extraOps: string[] = [];
  const vars: Record<string, unknown> = {
    id: planId,
    orgId: opts.organizationId,
    projectId: opts.projectId,
    version,
    title: opts.plan.title.slice(0, 200),
    summary: opts.plan.summary.slice(0, 4000),
    plan: opts.plan,
    instructions: opts.instructions,
    provider: opts.provider,
    model: opts.model,
    generatedBy: opts.generatedBy,
    parentPlanId: opts.parentPlanId,
    uid: opts.ctx.uid,
  };

  if (uniqueMeetingIds.length > 0) {
    extraVarDecls.push('$meetingLinks: [ProjectPlanMeeting_Data!]!');
    extraOps.push('projectPlanMeeting_insertMany(data: $meetingLinks)');
    vars.meetingLinks = uniqueMeetingIds.map((meetingId) => ({ planId, meetingId }));
  }
  if (uniqueAnalysisIds.length > 0) {
    extraVarDecls.push('$analysisLinks: [ProjectPlanAnalysis_Data!]!');
    extraOps.push('projectPlanAnalysis_insertMany(data: $analysisLinks)');
    vars.analysisLinks = uniqueAnalysisIds.map((analysisId) => ({ planId, analysisId }));
  }

  await gqlWrite(
    `mutation ServerInsertPlanTx(
      $id: UUID!
      $orgId: UUID!
      $projectId: UUID!
      $version: Int!
      $title: String!
      $summary: String!
      $plan: Any!
      $instructions: String!
      $provider: String!
      $model: String!
      $generatedBy: String!
      $parentPlanId: UUID
      $uid: String!
      ${extraVarDecls.join('\n      ')}
    ) @transaction {
      projectPlan_insert(data: {
        id: $id
        organizationId: $orgId
        projectId: $projectId
        version: $version
        title: $title
        summary: $summary
        status: "draft"
        plan: $plan
        instructions: $instructions
        provider: $provider
        model: $model
        generatedBy: $generatedBy
        parentPlanId: $parentPlanId
        createdByUid: $uid
        updatedByUid: $uid
      })
      ${extraOps.join('\n      ')}
    }`,
    vars,
  );
  return planId;
}

export async function generateProjectPlan(
  ctx: AuthContext,
  organizationId: string,
  projectId: string,
  input: z.infer<typeof generatePlanSchema>,
) {
  await requireOrgPermission(ctx, organizationId, 'projects.update');

  const [project, meetingsRes, prevPlanRow, team, cfg] = await Promise.all([
    getProjectDetail(ctx, organizationId, projectId),
    gqlRead<{
      meetings: Array<{
        id: string;
        title: string;
        createdAt: string;
        aiAnalyses_on_meeting: Array<{ id: string; analysis: unknown }>;
        meetingTranscripts_on_meeting?: Array<{ isPrimary: boolean; transcript: unknown }> | null;
      }>;
    }>(
      `query ServerPlanMeetings($orgId: UUID!, $projectId: UUID!) {
        meetings(where: { organizationId: { eq: $orgId }, projectId: { eq: $projectId } }, orderBy: [{ createdAt: DESC }], limit: 100) {
          id
          title
          createdAt
          aiAnalyses_on_meeting(orderBy: [{ createdAt: DESC }], limit: 1) {
            id
            analysis
          }
          meetingTranscripts_on_meeting {
            isPrimary
            transcript
          }
        }
      }`,
      { orgId: organizationId, projectId },
    ),
    input.reviseFromPlanId
      ? loadPlanRow(organizationId, projectId, input.reviseFromPlanId)
      : Promise.resolve(null),
    gqlRead<{
      organizationMembers: Array<{ userUid: string; role: string; user: { name: string } | null }>;
    }>(
      `query ServerPlanTeam($orgId: UUID!) {
        organizationMembers(where: { organizationId: { eq: $orgId }, status: { eq: "active" } }) {
          userUid
          role
          user { name }
        }
      }`,
      { orgId: organizationId },
    ),
    resolveServerAiConfigForUser(ctx.uid, { organizationId }),
  ]);

  let meetings = (meetingsRes.meetings ?? []).filter((m) => m.aiAnalyses_on_meeting?.[0]?.analysis != null);
  if (input.meetingIds?.length) meetings = meetings.filter((m) => input.meetingIds!.includes(m.id));

  const fromMeetings = meetings.map((m) => ({
    title: m.title,
    createdAt: m.createdAt,
    analysis: m.aiAnalyses_on_meeting[0]!.analysis,
  }));
  const linkedAnalysisIds = new Set(
    meetings.map((m) => m.aiAnalyses_on_meeting[0]?.id).filter((id): id is string => Boolean(id)),
  );
  const fromAnalyses = input.meetingIds?.length
    ? []
    : project.analyses
        .filter((a) => !linkedAnalysisIds.has(a.id) && a.analysis != null)
        .map((a) => ({ title: a.title, createdAt: a.createdAt, analysis: a.analysis }));
  const analyses = [...fromMeetings, ...fromAnalyses].slice(0, 40);
  // Full transcripts of the planned meetings (newest first, like the analyses) so the plan
  // keeps details that the condensed analyses dropped.
  const transcripts = meetings
    .map((m) => ({ title: m.title, createdAt: m.createdAt, transcript: primaryTranscriptText(m.meetingTranscripts_on_meeting) }))
    .filter((t) => t.transcript);

  if (!analyses.length && !project.overview && !project.description) {
    throw new ApiError(
      400,
      'BAD_REQUEST',
      'Nothing to plan from yet: analyse at least one meeting session for this project (or add a project description).',
    );
  }

  const previousPlan: unknown = prevPlanRow ? (prevPlanRow.plan ?? null) : undefined;
  const parentPlanId: string | null = prevPlanRow ? prevPlanRow.id : null;

  const teamMembers = (team.organizationMembers ?? [])
    .filter((m) => project.assignedTeam.includes(m.userUid))
    .map((m) => ({ name: m.user?.name ?? '', role: m.role }));

  const keys = cfg.geminiKeys?.length ? cfg.geminiKeys : [cfg.apiKey];
  const payloadSummary = [
    `Project: ${project.name} (${project.category || 'general'})`,
    project.description ? `Description: ${project.description}` : '',
    `Analyses count: ${analyses.length}`,
    ...analyses.slice(0, 6).map((a) => `${a.title}: ${JSON.stringify(a.analysis).slice(0, 1200)}`),
    input.instructions ? `Instructions: ${input.instructions}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const promptInput = {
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
    transcripts,
    team: teamMembers,
    startDate: input.startDate ?? new Date().toISOString().slice(0, 10),
    instructions: input.instructions,
    previousPlan,
    language: input.language,
  };

  // Progressive path: create the plan row now (empty skeleton) and fill it section by section.
  if (progressivePlanEnabled()) {
    const skeleton = {
      ...normalizeProjectPlan({}, `${project.name} plan`),
      language: input.language,
    };
    const planId = await insertPlan({
      ctx,
      organizationId,
      projectId,
      plan: skeleton,
      meetingIds: meetings.map((m) => m.id),
      analysisIds: project.analyses.map((a) => a.id),
      instructions: input.instructions ?? '',
      provider: cfg.provider,
      model: cfg.analysisModel,
      generatedBy: 'ai',
      parentPlanId,
    });
    await startPlanJob({
      ctx,
      organizationId,
      projectId,
      planId,
      input: promptInput,
      language: input.language,
      fallbackTitle: `${project.name} plan`,
    });
    await recordActivity(organizationId, {
      action: 'plan.generated',
      entityType: 'plan',
      entityId: planId,
      leadId: project.leadId,
      projectId,
      actorUid: ctx.uid,
      summary: `${ctx.name} started generating a project plan for ${project.name}`,
    });
    return getPlan(ctx, organizationId, projectId, planId);
  }

  const tier = await decidePlanTier({
    keys,
    payloadSummary,
    hasPreviousPlan: Boolean(previousPlan),
  });

  const { plan, model } = await generateProjectPlanServer({
    cfg,
    modelOverride: tier.useFastModel ? GEMINI_FAST_MODEL : cfg.analysisModel,
    thinkingLevel: tier.thinkingLevel,
    // Devanagari takes roughly 2-3x the tokens of English, Roman Hinglish a bit more.
    maxOutputTokens: Math.min(
      65536,
      Math.round(tier.maxOutputTokens * (input.language === 'hi' ? 2 : input.language === 'hinglish' ? 1.25 : 1)),
    ),
    input: promptInput,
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
    actorUid: ctx.uid,
    summary: `${ctx.name} generated a project plan for ${project.name}`,
  });

  schedulePlanArchiveSync(() => syncPlanArchive(organizationId, projectId, planId));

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
    const plan = normalizeProjectPlan(
      { ...input.plan, ...(input.title ? { title: input.title } : {}) },
      current.title,
    );
    const newId = await insertPlan({
      ctx,
      organizationId,
      projectId,
      plan,
      meetingIds: (current.projectPlanMeetings_on_plan ?? []).map((m) => m.meetingId),
      analysisIds: (current.projectPlanAnalyses_on_plan ?? []).map((a) => a.analysisId),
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
      actorUid: ctx.uid,
      summary: `${ctx.name} edited the plan for ${project.name} (new version)`,
    });
    await syncPlanArchive(organizationId, projectId, newId);
    return getPlan(ctx, organizationId, projectId, newId);
  }

  await gqlWrite(
    `mutation ServerUpdatePlanMeta($id: UUID!, $status: String, $title: String, $uid: String!) {
      projectPlan_update(id: $id, data: { status: $status, title: $title, updatedByUid: $uid, updatedAt_expr: "request.time" })
    }`,
    { id: planId, status: input.status ?? undefined, title: input.title ?? undefined, uid: ctx.uid },
  );
  await syncPlanArchive(organizationId, projectId, planId);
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
    Array.from(new Set([...project.assignedTeam, project.createdBy].filter(Boolean))),
    input,
  );
  const subject = `[Resiliencesoft Briefly AI] ${project.name}: ${record.title} (v${record.version})`;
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
      projectPlan_update(id: $id, data: { status: "sent", lastSentAt: $at, updatedByUid: $uid, updatedAt_expr: "request.time" })
    }`,
    { id: planId, at: delivery.sentAt, uid: ctx.uid },
  );
  await recordActivity(organizationId, {
    action: 'plan.sent',
    entityType: 'plan',
    entityId: planId,
    leadId: project.leadId,
    projectId,
    actorUid: ctx.uid,
    summary: `${ctx.name} sent plan v${record.version} of ${project.name} to ${recipients.length} member(s)`,
  });
  return delivery;
}
