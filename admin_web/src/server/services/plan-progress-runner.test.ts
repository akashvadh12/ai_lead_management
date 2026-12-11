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
    sleep: async () => undefined,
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

test('quota failure keeps finished sections; retry redoes only failed ones', async () => {
  const quota = 'AI quota exhausted: 429 RESOURCE_EXHAUSTED';
  const t = setup({ risks: [quota, quota, quota] });
  const first = await runPlanJob(t.state, { ...t.deps, maxAttempts: 3 });
  assert.equal(first.status, 'failed');
  assert.equal(first.quota, true);
  assert.match(first.error, /AI quota reached/);
  assert.deepEqual(first.sections.map((s) => s.status), ['done', 'done', 'done', 'failed']);
  t.calls.length = 0;
  const second = await runPlanJob(preparePlanRetry(first), t.deps);
  assert.equal(second.status, 'completed');
  assert.deepEqual(t.calls, ['risks']);
  assert.equal(t.plan()!.risks.length, 1);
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
