import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeProjectPlan, parseEstimateHours } from './normalize.ts';
import { GEMINI_PLAN_SCHEMA, PLAN_SYSTEM_PROMPT, MAX_TRANSCRIPT_CHARS, buildPlanUserPrompt, buildTranscriptBlock } from './prompt.ts';
import { renderAnalysisText, renderPlanHtml, renderPlanText } from './render.ts';
import { planStats } from './types.ts';

const aiOutput = {
  title: 'Shop app plan',
  summary: 'Build a Flutter shop app.',
  objectives: ['Launch MVP'],
  phases: [
    {
      name: 'Discovery',
      milestones: [{ title: 'Scope signed off', dueDate: '2026-12-20' }],
      tasks: [
        { id: 'T1.1', title: 'Workshops', owner: 'PM', estimateHours: 16, dueDate: '2026-12-15', priority: 'HIGH' },
        { id: 'T1.1', title: 'Duplicate id task', estimate: '2 days', priority: 'p3', status: 'Completed' },
        { title: '' },
      ],
      deliverables: ['SRS'],
    },
    { name: 'Build', tasks: ['Implement cart'], milestones: [] },
    'garbage',
  ],
  deliverables: ['MVP build', { title: 'Docs', dueDate: '2027-01-30' }],
  timeline: { startDate: '2026-12-11', endDate: '2027-02-01', totalDurationWeeks: '7' },
  risks: [{ risk: 'Payment gateway delay', impact: 'High', mitigation: 'Start KYC early' }, 'Scope creep'],
  team: [{ role: 'Flutter developer', name: 'Asha' }],
  openQuestions: 'Which payment provider?',
};

test('normalizeProjectPlan coerces model output into a valid plan', () => {
  const plan = normalizeProjectPlan(aiOutput);
  assert.equal(plan.title, 'Shop app plan');
  assert.equal(plan.phases.length, 2);
  const [t1, t2] = plan.phases[0]!.tasks;
  assert.equal(t1!.priority, 'high');
  assert.equal(t1!.estimateHours, 16);
  assert.notEqual(t2!.id, t1!.id, 'task ids must be unique');
  assert.equal(t2!.estimateHours, 16, '2 days = 16h');
  assert.equal(t2!.priority, 'low');
  assert.equal(t2!.status, 'done');
  assert.equal(plan.phases[0]!.tasks.length, 2, 'empty tasks dropped');
  assert.equal(plan.phases[1]!.tasks[0]!.title, 'Implement cart');
  assert.equal(plan.timeline.totalDurationWeeks, 7);
  assert.equal(plan.deliverables.length, 2);
  assert.equal(plan.risks[1]!.risk, 'Scope creep');
  assert.equal(plan.risks[1]!.impact, 'medium');
  assert.deepEqual(plan.openQuestions, ['Which payment provider?']);
});

test('normalizeProjectPlan tolerates junk input', () => {
  const plan = normalizeProjectPlan(null, 'Fallback');
  assert.equal(plan.title, 'Fallback');
  assert.deepEqual(plan.phases, []);
  assert.deepEqual(plan.risks, []);
});

test('parseEstimateHours understands units', () => {
  assert.equal(parseEstimateHours('3h'), 3);
  assert.equal(parseEstimateHours('1 week'), 40);
  assert.equal(parseEstimateHours(4.5), 4.5);
  assert.equal(parseEstimateHours('soon'), undefined);
});

test('planStats totals phases, tasks and hours', () => {
  const st = planStats(normalizeProjectPlan(aiOutput));
  assert.equal(st.phases, 2);
  assert.equal(st.tasks, 3);
  assert.equal(st.estimateHours, 32);
  assert.equal(st.milestones, 1);
});

test('buildPlanUserPrompt includes project, analyses, start date and instructions', () => {
  const prompt = buildPlanUserPrompt({
    project: { name: 'Shop', leadName: 'Acme', technologies: ['Flutter'] },
    analyses: [{ title: 'Kickoff', analysis: { summary: 'Needs cart' } }],
    startDate: '2026-12-11',
    instructions: 'Two-week sprints',
  });
  assert.match(prompt, /PROJECT: Shop/);
  assert.match(prompt, /CLIENT: Acme/);
  assert.match(prompt, /PLAN START DATE: 2026-12-11/);
  assert.match(prompt, /Needs cart/);
  assert.match(prompt, /Two-week sprints/);
});

test('Gemini plan schema requires the structured sections', () => {
  assert.equal(GEMINI_PLAN_SCHEMA.type, 'OBJECT');
  for (const key of ['phases', 'risks', 'timeline', 'deliverables']) {
    assert.ok(GEMINI_PLAN_SCHEMA.required.includes(key));
  }
});

test('renderers escape HTML and include tasks', () => {
  const plan = normalizeProjectPlan({ ...aiOutput, title: '<script>x</script>' });
  const html = renderPlanHtml(plan, { projectName: 'Shop', version: 2, message: 'Hi <b>team</b>' });
  assert.ok(!html.includes('<script>'));
  assert.match(html, /Workshops/);
  const text = renderPlanText(plan, { version: 2 });
  assert.match(text, /\(v2\)/);
  assert.match(text, /T1\.1/);
  const a = renderAnalysisText({ title: 'Kickoff', summary: 'Sum', actionItems: [{ task: 'Send quote', owner: 'Ravi' }] });
  assert.match(a, /Send quote — Ravi/);
});

const detailedOutput = {
  ...aiOutput,
  scope: { inScope: ['Patient booking app for Android and iOS', 'Admin panel for clinic staff'], outOfScope: ['Insurance billing (deferred by client)'] },
  dependencies: ['Client provides doctor schedules before Design starts'],
  nextSteps: ['Confirm the payment provider', 'Share brand assets'],
};

test('normalizeProjectPlan keeps the detailed scope, dependencies and next steps', () => {
  const plan = normalizeProjectPlan(detailedOutput);
  assert.deepEqual(plan.scope?.inScope, ['Patient booking app for Android and iOS', 'Admin panel for clinic staff']);
  assert.deepEqual(plan.scope?.outOfScope, ['Insurance billing (deferred by client)']);
  assert.deepEqual(plan.dependencies, ['Client provides doctor schedules before Design starts']);
  assert.deepEqual(plan.nextSteps, ['Confirm the payment provider', 'Share brand assets']);
  const again = normalizeProjectPlan(JSON.parse(JSON.stringify(plan)));
  assert.deepEqual(again.scope, plan.scope, 'normalising a stored plan keeps the new fields');
});

test('normalizeProjectPlan leaves older short plans without the new fields', () => {
  const plan = normalizeProjectPlan(aiOutput);
  assert.equal('scope' in plan, false);
  assert.equal('dependencies' in plan, false);
  assert.equal('nextSteps' in plan, false);
  const text = renderPlanText(plan);
  assert.doesNotMatch(text, /In scope|Dependencies:|Next steps/);
  assert.doesNotMatch(renderPlanHtml(plan), /In scope|Dependencies<|Next steps/);
});

test('plan renderers include the detailed sections', () => {
  const plan = normalizeProjectPlan({
    ...detailedOutput,
    phases: [{ name: 'Discovery', milestones: [{ title: 'Sign-off', description: 'Client approves scope' }], tasks: [{ id: 'T1.1', title: 'Workshops', description: 'Run two workshops.', dependsOn: ['T0.1'] }] }],
  });
  const text = renderPlanText(plan);
  for (const s of ['In scope:', 'Out of scope:', 'Dependencies:', 'Next steps:', 'Client approves scope', 'depends on T0.1', 'Run two workshops.']) {
    assert.ok(text.includes(s), `text missing ${s}`);
  }
  const html = renderPlanHtml(plan);
  for (const s of ['In scope', 'Out of scope', 'Dependencies', 'Next steps', 'Depends on: T0.1', 'Run two workshops.']) {
    assert.ok(html.includes(s), `html missing ${s}`);
  }
});

test('plan prompt includes meeting transcripts with a shared budget', () => {
  const prompt = buildPlanUserPrompt({
    project: { name: 'Hospital App' },
    analyses: [{ title: 'Kickoff', analysis: { summary: 'Needs booking' } }],
    transcripts: [{ title: 'Kickoff', transcript: '[00:01] Client: Patients must book by department and doctor.' }],
    startDate: '2026-12-14',
  });
  assert.match(prompt, /MEETING TRANSCRIPTS/);
  assert.match(prompt, /book by department and doctor/);
  const long = buildTranscriptBlock([
    { title: 'Short', transcript: 'a'.repeat(1000) },
    { title: 'Long 1', transcript: 'b'.repeat(200_000) },
    { title: 'Long 2', transcript: 'c'.repeat(200_000) },
  ]);
  assert.ok(long.includes('a'.repeat(1000)), 'short transcript kept whole');
  assert.equal((long.match(/transcript truncated/g) ?? []).length, 2);
  assert.ok(long.length < MAX_TRANSCRIPT_CHARS + 2000);
  assert.equal(buildTranscriptBlock([]), '');
  assert.equal(buildTranscriptBlock(undefined), '');
});

test('plan prompt and schema ask for a detailed plan', () => {
  assert.match(PLAN_SYSTEM_PROMPT, /DETAILED/);
  assert.match(PLAN_SYSTEM_PROMPT, /nextSteps/);
  const props = (GEMINI_PLAN_SCHEMA as { properties: Record<string, unknown> }).properties;
  for (const key of ['scope', 'dependencies', 'nextSteps']) assert.ok(key in props, key);
});
