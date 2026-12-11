/**
 * Progressive plan job runner. Framework-free: all side effects are injected so
 * it can move to the Cloud Functions task queue later.
 */
import { normalizeProjectPlan } from '../../lib/plans/normalize.ts';
import type { ProjectPlanData } from '../../lib/plans/types.ts';
import {
  PLAN_SECTIONS,
  applySection,
  sectionDef,
  sectionHasContent,
  type PlanSectionId,
} from '../../lib/plans/sections.ts';
import { isQuotaMessage } from './chunked-runner.ts';
import { QUEUE_MAX_MS, isRetryLater, retryWhileLimited } from './ai-queue.ts';

export type SectionStatus = 'pending' | 'queued' | 'running' | 'done' | 'failed';

export interface PlanSectionState {
  id: PlanSectionId;
  label: string;
  status: SectionStatus;
  attempts: number;
  error?: string;
  /** Waiting for AI quota: retried automatically at this time. */
  nextAttemptAt?: string;
}

export interface PlanJobState {
  jobId: string;
  planId: string;
  projectId: string;
  organizationId: string;
  uid: string;
  status: 'queued' | 'running' | 'completed' | 'failed';
  language: 'en' | 'hi' | 'hinglish';
  fallbackTitle: string;
  sections: PlanSectionState[];
  /** Raw merged section data written so far. */
  data: Record<string, unknown>;
  model: string;
  quota?: boolean;
  nextAttemptAt?: string;
  error: string;
  createdAt: string;
  updatedAt: string;
  heartbeatAt: string;
  completedAt?: string;
}

export interface PlanRunnerDeps {
  generateSection: (id: PlanSectionId, partial: Record<string, unknown>) => Promise<{ data: unknown; model: string }>;
  /** Called after every section lands with the plan so far (already normalised). */
  savePartial: (plan: ProjectPlanData, state: PlanJobState) => Promise<void>;
  finalize: (plan: ProjectPlanData, state: PlanJobState) => Promise<void>;
  saveState: (state: PlanJobState) => Promise<void>;
  maxAttempts?: number;
  sleep?: (ms: number) => Promise<void>;
  now?: () => string;
  nowMs?: () => number;
  wakeRequested?: () => boolean;
  maxQueueMs?: number;
}

export function isPlanJobActive(s: Pick<PlanJobState, 'status'> | null | undefined): boolean {
  return !!s && (s.status === 'queued' || s.status === 'running');
}

export function createPlanJobState(o: {
  jobId: string;
  planId: string;
  projectId: string;
  organizationId: string;
  uid: string;
  language: 'en' | 'hi' | 'hinglish';
  fallbackTitle: string;
  now?: string;
}): PlanJobState {
  const now = o.now ?? new Date().toISOString();
  return {
    jobId: o.jobId,
    planId: o.planId,
    projectId: o.projectId,
    organizationId: o.organizationId,
    uid: o.uid,
    status: 'queued',
    language: o.language,
    fallbackTitle: o.fallbackTitle,
    sections: PLAN_SECTIONS.map((s) => ({ id: s.id, label: s.label, status: 'pending', attempts: 0 })),
    data: {},
    model: '',
    error: '',
    createdAt: now,
    updatedAt: now,
    heartbeatAt: now,
  };
}

/** Failed and interrupted sections go back to pending; finished ones are kept. */
export function preparePlanRetry(s: PlanJobState): PlanJobState {
  return {
    ...s,
    status: 'queued',
    error: '',
    quota: false,
    nextAttemptAt: undefined,
    sections: s.sections.map((x) => (x.status === 'done' ? x : { ...x, status: 'pending', attempts: 0, error: undefined, nextAttemptAt: undefined })),
  };
}

function msg(err: unknown): string {
  return (err instanceof Error ? err.message : String(err)).slice(0, 500);
}

export function toPlan(state: Pick<PlanJobState, 'data' | 'language' | 'fallbackTitle'>): ProjectPlanData {
  return { ...normalizeProjectPlan(state.data, state.fallbackTitle), language: state.language };
}

export async function runPlanJob(initial: PlanJobState, deps: PlanRunnerDeps): Promise<PlanJobState> {
  const maxAttempts = deps.maxAttempts ?? 3;
  const sleep = deps.sleep ?? ((ms: number) => new Promise((r) => setTimeout(r, ms)));
  const now = deps.now ?? (() => new Date().toISOString());
  const state: PlanJobState = {
    ...initial,
    sections: initial.sections.map((s) => ({ ...s, status: s.status === 'running' ? 'pending' : s.status })),
  };
  let chain: Promise<void> = Promise.resolve();
  const persist = () => {
    state.updatedAt = now();
    state.heartbeatAt = state.updatedAt;
    const snap = structuredClone(state);
    chain = chain.then(() => deps.saveState(snap)).catch(() => undefined);
    return chain;
  };
  const clock = deps.nowMs ?? Date.now;
  const syncQueueMeta = () => {
    const times = state.sections.filter((x) => x.status === 'queued' && x.nextAttemptAt).map((x) => x.nextAttemptAt!).sort();
    state.nextAttemptAt = times[0];
    state.quota = times.length > 0;
  };
  const get = (id: PlanSectionId) => state.sections.find((s) => s.id === id)!;

  state.status = 'running';
  await persist();

  const runSection = async (id: PlanSectionId) => {
    const sec = get(id);
    if (sec.status === 'done') return;
    sec.status = 'running';
    sec.error = undefined;
    await persist();
    while (sec.attempts < maxAttempts && sec.status !== 'done') {
      sec.attempts += 1;
      try {
        // Quota / overload after all keys, models and providers: queue the section and retry
        // automatically (30 s, 60 s, 2 min, 5 min ...) for up to ~6 h instead of failing it.
        const res = await retryWhileLimited(() => deps.generateSection(id, { ...state.data }), {
          sleep,
          clock,
          wake: deps.wakeRequested,
          tick: () => persist(),
          maxMs: deps.maxQueueMs ?? QUEUE_MAX_MS,
          onWait: async (w) => {
            sec.status = 'queued';
            sec.nextAttemptAt = w.nextAt;
            sec.error = w.error;
            syncQueueMeta();
            await persist();
          },
          onResume: async () => {
            sec.status = 'running';
            sec.nextAttemptAt = undefined;
            sec.error = undefined;
            syncQueueMeta();
            await persist();
          },
        });
        if (!sectionHasContent(id, res.data)) throw new Error('The model returned an empty section.');
        state.data = applySection(state.data, id, res.data);
        state.model = res.model || state.model;
        sec.status = 'done';
        sec.error = undefined;
        await deps.savePartial(toPlan(state), structuredClone(state)).catch(() => undefined);
      } catch (err) {
        sec.error = msg(err);
        if (isRetryLater(sec.error)) break; // waited the full queue time already
        if (sec.attempts < maxAttempts) await sleep(Math.min(30_000, 4000 * 2 ** (sec.attempts - 1)));
      }
    }
    if (sec.status !== 'done') sec.status = 'failed';
    sec.nextAttemptAt = undefined;
    syncQueueMeta();
    await persist();
  };

  // Stage 1: overview and phases; stage 2: sections that need phases.
  // Sequential, in order: overview, phases, timeline, risks.
  await runSection('overview');
  await runSection('phases');
  const ready = (id: PlanSectionId) => sectionDef(id).needs.every((n) => get(n).status === 'done');
  for (const id of ['timeline', 'risks'] as const) if (ready(id)) await runSection(id);

  const failed = state.sections.filter((s) => s.status !== 'done');
  if (failed.length) {
    state.status = 'failed';
    state.quota = failed.some((s) => isQuotaMessage(s.error));
    const names = failed.map((s) => s.label).join(', ');
    state.error = state.quota
      ? `AI quota reached: ${names} still to write. Retry later to finish only those sections.`
      : `Could not write: ${names}. Retry to redo only those sections.`;
    for (const s of failed) if (s.status === 'pending') s.error = s.error ?? 'Waiting for an earlier section.';
    await persist();
    return state;
  }

  try {
    await deps.finalize(toPlan(state), structuredClone(state));
    state.status = 'completed';
    state.completedAt = now();
  } catch (err) {
    state.status = 'failed';
    state.quota = isQuotaMessage(msg(err));
    state.error = `All sections are written, but saving the plan failed: ${msg(err)}`;
  }
  await persist();
  return state;
}
