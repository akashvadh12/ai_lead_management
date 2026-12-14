import assert from 'node:assert/strict';
import test from 'node:test';
import { sectionSchema, buildSectionPrompt, applySection } from '../../lib/plans/sections.ts';
import { createPlanJobState, preparePlanRetry, runPlanJob, toPlan, type PlanRunnerDeps } from './plan-progress-runner.ts';

const REPLIES: Record<string, unknown> = {
  overview: { title: 'Acme plan', summary: 'Build the app.', objectives: ['Launch'] },
  phases: {
    phases: [{ name: 'Build', milestones: [{ title: 'MVP' }], tasks: [{ id: 'T1.1', title: 'Login', owner: 'Dev', estimateHours: 8, dueDate: '2026-12-20', priority: 'high' }], deliverables: ['App'] }],
  },
  timeline: { timeline: { startDate: '2026-12-15', totalDurationWeeks: 6 }, deliverables: [{ title: 'App' }] },
  risks: { risks: [{ risk: 'Delay', impact: 'high', mitigation: 'Buffer' }], team: [{ role: 'Dev' }], assumptions: ['A'], openQuestions: ['Q'] },
};

function setup(failures: Record<string, string[]> = {}) {
  const calls: string[] = [];
  const partials: number[] = [];
  const saved: string[] = [];
  let finalPlan: ReturnType<typeof toPlan> | null = null;
  let clockMs = Date.now();
  const deps: PlanRunnerDeps = {
    generateSection: async (id) => {
      calls.push(id);
      const f = failures[id];
      if (f?.length) throw new Error(f.shift()!);
      return { data: REPLIES[id], model: 'm' };
    },
    savePartial: async (plan) => void partials.push(plan.phases.length),
    finalize: async (plan) => void (finalPlan = plan),
    saveState: async (s) => void saved.push(s.status),
    sleep: async (ms) => void (clockMs += ms),
    nowMs: () => clockMs,
  };
  const state = createPlanJobState({ jobId: 'j', planId: 'p', projectId: 'pr', organizationId: 'o', uid: 'u', language: 'hi', fallbackTitle: 'Fallback' });
  return { deps, state, calls, partials, saved, plan: () => finalPlan };
}

test('sections are written in order and merge into the exact plan shape', async () => {
  const t = setup();
  const out = await runPlanJob(t.state, t.deps);
  assert.equal(out.status, 'completed');
  assert.deepEqual(t.calls.slice(2).sort(), ['risks', 'timeline']); // after overview + phases
  assert.equal(t.partials.length, 4); // saved after every section
  const plan = t.plan()!;
  assert.equal(plan.title, 'Acme plan');
  assert.equal(plan.language, 'hi');
  assert.equal(plan.phases[0]!.tasks[0]!.title, 'Login');
  assert.equal(plan.risks[0]!.impact, 'high');
  assert.deepEqual(Object.keys(plan).sort(), ['assumptions', 'deliverables', 'language', 'objectives', 'openQuestions', 'phases', 'risks', 'summary', 'team', 'timeline', 'title']);
});

test('a section that hits quota is queued with a retry time, then completes automatically', async () => {
  const quota = 'AI quota exhausted: 429 RESOURCE_EXHAUSTED';
  const t = setup({ risks: [quota, quota, quota] });
  const seen: Array<{ status: string; at?: string }> = [];
  t.deps.saveState = async (s) => { const x = s.sections[3]!; if (x.status === 'queued') seen.push({ status: x.status, at: x.nextAttemptAt }); };
  const out = await runPlanJob(t.state, t.deps);
  assert.equal(out.status, 'completed');
  assert.ok(seen.length >= 1 && seen.every((x) => !!x.at));
  assert.equal(t.plan()!.risks.length, 1);
});

test('a section gives up (failed) only after the max queue time; retry redoes only that section', async () => {
  const quota = 'AI quota exhausted: 429 RESOURCE_EXHAUSTED';
  const t = setup({ risks: Array.from({ length: 200 }, () => quota) });
  const first = await runPlanJob(t.state, { ...t.deps, maxQueueMs: 30 * 60_000 });
  assert.equal(first.status, 'failed');
  assert.equal(first.quota, true);
  assert.match(first.error, /AI quota reached/);
  assert.deepEqual(first.sections.map((s) => s.status), ['done', 'done', 'done', 'failed']);
  t.calls.length = 0;
  const second = await runPlanJob(preparePlanRetry(first), { ...t.deps, generateSection: async (id) => { t.calls.push(id); return { data: REPLIES[id], model: 'm' }; } });
  assert.equal(second.status, 'completed');
  assert.deepEqual(t.calls, ['risks']);
});

test('later sections wait when phases fail', async () => {
  const t = setup({ phases: ['boom', 'boom'] });
  const out = await runPlanJob(t.state, { ...t.deps, maxAttempts: 2 });
  assert.equal(out.status, 'failed');
  assert.deepEqual(out.sections.map((s) => s.status), ['done', 'failed', 'pending', 'pending']);
  assert.ok(!t.calls.includes('timeline'));
});

test('empty section replies count as failures', async () => {
  const t = setup();
  let n = 0;
  const deps = { ...t.deps, generateSection: async (id: string) => (id === 'overview' && n++ === 0 ? { data: { summary: '' }, model: 'm' } : { data: REPLIES[id], model: 'm' }) };
  const out = await runPlanJob(t.state, deps as PlanRunnerDeps);
  assert.equal(out.status, 'completed');
  assert.equal(out.sections[0]!.attempts, 2);
});

test('section helpers narrow schema, prompt and merge', () => {
  const schema = sectionSchema('timeline') as { properties: Record<string, unknown>; required: string[] };
  assert.deepEqual(Object.keys(schema.properties), ['timeline', 'deliverables']);
  assert.deepEqual(schema.required, ['timeline', 'deliverables']);
  assert.match(buildSectionPrompt('risks', 'BASE', { title: 'x' }), /PLAN WRITTEN SO FAR[\s\S]*"title":"x"[\s\S]*risks, team, assumptions, openQuestions/);
  assert.deepEqual(applySection({ a: 1 }, 'overview', { title: 't', phases: [1] }), { a: 1, title: 't' });
});
