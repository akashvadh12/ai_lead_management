import 'server-only';
/**
 * Progressive project-plan generation on the local Next server. The plan row is
 * created up front and filled in section by section (ProjectPlan.plan is a JSON
 * field, so no schema change); progress lives in Storage JSON under
 * `processing-jobs/{orgId}/plans/{planId}/`. The orchestration is in
 * `plan-progress-runner.ts` so it can move to a Cloud Functions worker later.
 */
import { randomUUID } from 'node:crypto';
import { buildPlanUserPrompt, PLAN_SYSTEM_PROMPT, type PlanPromptInput } from '../../lib/plans/prompt.ts';
import { buildSectionPrompt, sectionSchema, type PlanSectionId } from '../../lib/plans/sections.ts';
import type { ProjectPlanData } from '../../lib/plans/types.ts';
import type { AuthContext } from '../auth/context.ts';
import { requireOrgPermission } from '../authorization/tenant.ts';
import { callJsonWithFallback } from '../ai/fallback.ts';
import { runPlanVerifyLangGraph } from '../ai/langchain/plan-graph.ts';
import { advanceStage, failStageRun, getStageRun, startStageRun } from '../ai/langchain/stage-tracker.ts';
import { gqlWrite } from '../firebase/admin.ts';
import { ApiError } from '../http/errors.ts';
import { syncPlanArchive } from '../storage/archive.ts';
import { downloadStorageObject, uploadStorageObject } from '../storage/gcs.ts';
import { consumeWake, requestWake } from './ai-queue.ts';
import { resolveServerAiConfigForUser } from './ai.service.ts';
import {
  createPlanJobState,
  isPlanJobActive,
  preparePlanRetry,
  runPlanJob,
  type PlanJobState,
} from './plan-progress-runner.ts';
import { getProjectDetail } from './project.service.ts';

const STALE_HEARTBEAT_MS = 90_000;
const SECTION_TIMEOUT_MS = 150_000;

export function progressivePlanEnabled(): boolean {
  return process.env.PROGRESSIVE_PLAN !== 'off';
}

const g = globalThis as unknown as { __brieflyPlanJobs?: Map<string, Promise<PlanJobState>> };
const running = (g.__brieflyPlanJobs ??= new Map());

const prefix = (orgId: string, planId: string) => `processing-jobs/${orgId}/plans/${planId}`;

async function getJson<T>(p: string): Promise<T | null> {
  try {
    const { buffer } = await downloadStorageObject(p);
    return JSON.parse(buffer.toString('utf8')) as T;
  } catch (err) {
    if ((err as { code?: number }).code === 404) return null;
    throw err;
  }
}
const putJson = (p: string, v: unknown) => uploadStorageObject(p, Buffer.from(JSON.stringify(v)), 'application/json');
const readState = (orgId: string, planId: string) => getJson<PlanJobState>(`${prefix(orgId, planId)}/state.json`);
const saveState = (s: PlanJobState) => putJson(`${prefix(s.organizationId, s.planId)}/state.json`, s);

async function writePlanRow(planId: string, plan: ProjectPlanData, model: string, uid: string) {
  await gqlWrite(
    `mutation ServerPlanProgressUpdate($id: UUID!, $title: String!, $summary: String!, $plan: Any!, $model: String!, $uid: String!) {
      projectPlan_update(id: $id, data: { title: $title, summary: $summary, plan: $plan, model: $model, updatedByUid: $uid, updatedAt_expr: "request.time" })
    }`,
    { id: planId, title: plan.title.slice(0, 200), summary: plan.summary.slice(0, 4000), plan, model, uid },
  );
}

function launch(state: PlanJobState): Promise<PlanJobState> {
  const existing = running.get(state.planId);
  if (existing) return existing;
  const p = (async () => {
    startStageRun({
      pipeline: 'plan',
      entityId: state.planId,
      firstStageId: 'gather_context',
      headline: 'Fetching project brief & meeting transcripts',
      detail: 'Loading project overview, transcripts, and AI configuration',
      nextUp: 'Draft project plan sections',
    });
    const input = await getJson<PlanPromptInput>(`${prefix(state.organizationId, state.planId)}/input.json`);
    if (!input) throw new Error('The plan job input is missing.');
    const cfg = await resolveServerAiConfigForUser(state.uid, { organizationId: state.organizationId });
    const chain = cfg.geminiKeys?.length ? cfg.geminiKeys : [cfg.apiKey];
    const basePrompt = buildPlanUserPrompt(input);
    // Devanagari takes roughly 2-3x the tokens of English, Roman Hinglish a bit more.
    const factor = state.language === 'hi' ? 2 : state.language === 'hinglish' ? 1.25 : 1;
    const totalSections = state.sections.length;
    return runPlanJob(state, {
      generateSection: async (id: PlanSectionId, partial) => {
        const idx = state.sections.findIndex((s) => s.id === id);
        const label = state.sections[idx]?.label ?? id;
        const nextLabel = state.sections[idx + 1]?.label;
        advanceStage({
          pipeline: 'plan',
          entityId: state.planId,
          stageId: 'draft_sections',
          headline: `Drafting ${label} (${Math.max(1, idx + 1)} of ${totalSections})`,
          detail: 'Synthesizing structured plan content from project brief & meetings',
          nextUp: nextLabel ? `Draft ${nextLabel}` : 'Fact-check & align the full project plan',
          model: cfg.analysisModel,
        });
        const res = await callJsonWithFallback<unknown>({
          keys: chain,
          model: cfg.analysisModel,
          system: PLAN_SYSTEM_PROMPT,
          prompt: buildSectionPrompt(id, basePrompt, partial),
          responseSchema: sectionSchema(id),
          // Detailed sections (described phases and tasks) need more reasoning and output room than before.
          thinkingLevel: 'medium',
          maxOutputTokens: Math.min(65_536, Math.round(49_152 * factor)),
          attemptTimeoutMs: SECTION_TIMEOUT_MS,
        });
        return { data: res.data, model: res.model };
      },
      savePartial: (plan, s) => writePlanRow(s.planId, plan, s.model || cfg.analysisModel, s.uid),
      finalize: async (plan, s) => {
        await runPlanVerifyLangGraph({
          planId: s.planId,
          plan,
          contextSummary: basePrompt,
          geminiKeys: chain,
          model: s.model || cfg.analysisModel,
          persistPlan: async (verifiedPlan) => {
            await writePlanRow(s.planId, verifiedPlan, s.model || cfg.analysisModel, s.uid);
          },
        });
        await syncPlanArchive(s.organizationId, s.projectId, s.planId).catch(() => undefined);
      },
      saveState,
      maxAttempts: 3,
      wakeRequested: () => consumeWake(state.planId),
    });
  })()
    .catch(async (err) => {
      const errMsg = (err instanceof Error ? err.message : String(err)).slice(0, 500);
      failStageRun({ pipeline: 'plan', entityId: state.planId, error: errMsg });
      const cur = (await readState(state.organizationId, state.planId).catch(() => null)) ?? state;
      const failed: PlanJobState = {
        ...cur,
        status: 'failed',
        error: errMsg,
      };
      await saveState(failed).catch(() => undefined);
      return failed;
    })
    .finally(() => running.delete(state.planId));
  running.set(state.planId, p);
  return p;
}

/** Starts the background job for a plan row that was just created with an empty skeleton. */
export async function startPlanJob(opts: {
  ctx: Pick<AuthContext, 'uid'>;
  organizationId: string;
  projectId: string;
  planId: string;
  input: PlanPromptInput;
  language: 'en' | 'hi' | 'hinglish';
  fallbackTitle: string;
}): Promise<PlanJobState> {
  const state = createPlanJobState({
    jobId: randomUUID(),
    planId: opts.planId,
    projectId: opts.projectId,
    organizationId: opts.organizationId,
    uid: opts.ctx.uid,
    language: opts.language,
    fallbackTitle: opts.fallbackTitle,
  });
  await putJson(`${prefix(opts.organizationId, opts.planId)}/input.json`, opts.input);
  await saveState(state);
  void launch(state);
  return state;
}

function view(state: PlanJobState) {
  const done = state.sections.filter((s) => s.status === 'done').length;
  const failed = state.sections.filter((s) => s.status === 'failed').length;
  const next = state.sections.find((s) => s.status === 'running' || s.status === 'pending');
  return {
    jobId: state.jobId,
    status: state.status,
    active: isPlanJobActive(state),
    total: state.sections.length,
    done,
    failed,
    queued: state.sections.filter((s) => s.status === 'queued').length,
    nextAttemptAt: state.nextAttemptAt ?? null,
    quota: Boolean(state.quota),
    error: state.error,
    label:
      isPlanJobActive(state) && state.quota && state.nextAttemptAt
        ? 'AI limit reached — sections are queued and will continue automatically'
        : state.status === 'completed'
        ? 'Done'
        : state.status === 'failed'
          ? state.error || 'Plan generation failed'
          : next
            ? `Writing ${next.label.toLowerCase()} (${done + 1} of ${state.sections.length})`
            : 'Saving the plan…',
    sections: state.sections.map((s) => ({ id: s.id, label: s.label, status: s.status, nextAttemptAt: s.nextAttemptAt ?? null, error: s.error ?? '' })),
    updatedAt: state.updatedAt,
  };
}

function maybeResume(state: PlanJobState | null): PlanJobState | null {
  if (!state || !isPlanJobActive(state) || running.has(state.planId)) return state;
  const beat = Date.parse(state.heartbeatAt || state.updatedAt || '') || 0;
  if (Date.now() - beat < STALE_HEARTBEAT_MS) return state;
  void launch(preparePlanRetry(state)); // server restarted mid-job: continue from saved sections
  return state;
}

export async function getPlanProgress(ctx: AuthContext, organizationId: string, projectId: string, planId: string) {
  await getProjectDetail(ctx, organizationId, projectId);
  const aiStage = getStageRun('plan', planId);
  const state = maybeResume(await readState(organizationId, planId));
  if (!state || state.projectId !== projectId) return { job: null, aiStage };
  return { job: view(state), aiStage };
}

export async function retryPlanJob(ctx: AuthContext, organizationId: string, projectId: string, planId: string) {
  await requireOrgPermission(ctx, organizationId, 'projects.update');
  await getProjectDetail(ctx, organizationId, projectId);
  const state = await readState(organizationId, planId);
  if (!state || state.projectId !== projectId) throw new ApiError(404, 'NOT_FOUND', 'No progressive plan job to retry.');
  if (running.has(planId)) {
    requestWake(planId); // "retry now"
    return { job: view(state) };
  }
  if (state.status === 'completed') throw new ApiError(400, 'BAD_REQUEST', 'This plan is already complete.');
  const next = preparePlanRetry({ ...state, uid: ctx.uid });
  await saveState(next);
  void launch(next);
  return { job: view(next) };
}

/** Background resume for plan jobs whose process died (see job-resume.ts). */
export async function resumeStalledPlanJobs(states: Array<{ organizationId: string; planId: string }>): Promise<number> {
  let n = 0;
  for (const ref of states) {
    if (running.has(ref.planId)) continue;
    const state = await readState(ref.organizationId, ref.planId).catch(() => null);
    if (!state || !isPlanJobActive(state)) continue;
    const beat = Date.parse(state.heartbeatAt || state.updatedAt || '') || 0;
    if (Date.now() - beat < STALE_HEARTBEAT_MS) continue;
    void launch(preparePlanRetry(state));
    n++;
  }
  return n;
}
