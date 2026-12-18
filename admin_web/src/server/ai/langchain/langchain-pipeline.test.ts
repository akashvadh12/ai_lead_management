import assert from 'node:assert/strict';
import test from 'node:test';
import {
  advanceStage,
  clearStageRun,
  completeStageRun,
  failStageRun,
  getStageRun,
  listRecentAiRuns,
  startStageRun,
  subscribeStageRun,
} from './stage-tracker.ts';
import { runMeetingLangGraph } from './meeting-graph.ts';
import { buildLangChainModelParams, runLangChainAttempts } from './model-runner.ts';
import { runPlanVerifyLangGraph } from './plan-graph.ts';
import { normalizeMeetingInsights } from './insights-generator.ts';
import { buildMeetingPdfSections } from '../../../lib/pdf/meeting.ts';
import { pdfLabels } from '../../../lib/pdf/labels.ts';
import type { ProjectPlanData } from '../../../lib/plans/types.ts';

test('stage-tracker tracks start, advance, complete, and fail transitions', () => {
  const id = 'test-meeting-stage-1';
  clearStageRun('meeting', id);

  const started = startStageRun({
    pipeline: 'meeting',
    entityId: id,
    headline: 'Fetching audio',
    detail: 'Loading file',
    nextUp: 'Check audio',
  });
  assert.equal(started.active, true);
  assert.equal(started.currentStage, 'fetch_audio');
  assert.equal(started.stages[0].status, 'running');
  assert.equal(started.stages[1].status, 'pending');

  const advanced = advanceStage({
    pipeline: 'meeting',
    entityId: id,
    stageId: 'verify_and_refine',
    headline: 'Fact-checking insights',
    detail: 'Cross-checking 5 items',
    nextUp: 'Save report',
  });
  assert.equal(advanced.currentStage, 'verify_and_refine');
  assert.equal(advanced.stages.find((s) => s.id === 'fetch_audio')?.status, 'done');
  assert.equal(advanced.stages.find((s) => s.id === 'extract_insights')?.status, 'done');
  assert.equal(advanced.stages.find((s) => s.id === 'verify_and_refine')?.status, 'running');
  assert.equal(advanced.stages.find((s) => s.id === 'persist')?.status, 'pending');

  const completed = completeStageRun({ pipeline: 'meeting', entityId: id, headline: 'Done' });
  assert.equal(completed?.active, false);
  assert.ok(completed?.stages.every((s) => s.status === 'done'));

  startStageRun({ pipeline: 'meeting', entityId: id, headline: 'Retry' });
  const failed = failStageRun({ pipeline: 'meeting', entityId: id, error: 'Boom' });
  assert.equal(failed?.active, false);
  assert.equal(failed?.error, 'Boom');
  assert.equal(failed?.stages[0].status, 'failed');

  clearStageRun('meeting', id);
  assert.equal(getStageRun('meeting', id), null);
});

test('runMeetingLangGraph executes preflight -> transcribe -> extract -> verify -> persist', async () => {
  const id = 'test-meeting-graph-happy';
  clearStageRun('meeting', id);
  const visited: string[] = [];

  const result = await runMeetingLangGraph({
    meetingId: id,
    requestedPrimary: 'auto',
    requestedExtras: [],
    shouldAnalyze: true,
    preFlight: async () => {
      visited.push('preflight');
      return {
        hasSpeech: true,
        spokenLanguage: 'en',
        complexity: 'standard',
        reason: 'clear speech',
        usedDecisionModel: true,
      };
    },
    transcribePrimary: async (lang) => {
      visited.push(`transcribe:${lang}`);
      return {
        language: lang,
        speakers: ['Alice'],
        segments: [{ start: '00:00', end: '00:10', speaker: 'Alice', text: 'Ship v2 on Friday.' }],
        fullText: 'Alice: Ship v2 on Friday.',
      };
    },
    analyzeTranscript: async () => {
      visited.push('analyze');
      return {
        title: 'Draft Title',
        summary: 'Draft summary',
        keyPoints: ['Ship v2'],
        sentiment: { overall: 'positive', notes: '' },
        requirements: [],
        decisions: ['Ship v2 on Friday'],
        actionItems: [{ task: 'Ship v2', owner: 'Alice', dueDate: 'Friday', priority: 'high' }],
        pendingQuestions: [],
      };
    },
    verifyAnalysis: async (_tx, draft) => {
      visited.push('verify');
      return { ...draft, title: 'Verified Title' };
    },
    saveStage1: async (payload) => {
      visited.push(`save:${payload.analysis?.title}`);
    },
  });

  assert.deepEqual(visited, ['preflight', 'transcribe:en', 'analyze', 'verify', 'save:Verified Title']);
  assert.equal(result.verified, true);
  assert.equal(result.analysis?.title, 'Verified Title');
  const stage = getStageRun('meeting', id);
  assert.equal(stage?.active, false);
  assert.ok(stage?.stages.every((s) => s.status === 'done'));
  clearStageRun('meeting', id);
});

test('runMeetingLangGraph skips transcribe/analyze/verify when no speech is detected', async () => {
  const id = 'test-meeting-graph-nospeech';
  clearStageRun('meeting', id);
  let savedTitle = '';

  const result = await runMeetingLangGraph({
    meetingId: id,
    requestedPrimary: 'en',
    requestedExtras: [],
    shouldAnalyze: true,
    preFlight: async () => ({
      hasSpeech: false,
      spokenLanguage: 'en',
      complexity: 'light',
      reason: 'silence',
      usedDecisionModel: true,
    }),
    transcribePrimary: async () => {
      throw new Error('should not transcribe');
    },
    analyzeTranscript: async () => {
      throw new Error('should not analyze');
    },
    saveStage1: async (payload) => {
      savedTitle = payload.analysis?.title ?? '';
    },
  });

  assert.equal(result.verified, false);
  assert.equal(savedTitle, 'Recording (No Speech Detected)');
  const stage = getStageRun('meeting', id);
  assert.equal(stage?.stages.find((s) => s.id === 'transcribe')?.status, 'skipped');
  assert.equal(stage?.stages.find((s) => s.id === 'verify_and_refine')?.status, 'skipped');
  clearStageRun('meeting', id);
});

test('runPlanVerifyLangGraph verifies and persists refined project plan', async () => {
  const id = 'test-plan-graph-1';
  clearStageRun('plan', id);
  let persistedTitle = '';

  const draftPlan = {
    title: 'Draft Plan',
    summary: 'Initial summary',
    objectives: ['Build MVP'],
    risks: [],
    language: 'en',
  } as unknown as ProjectPlanData;

  const res = await runPlanVerifyLangGraph({
    planId: id,
    plan: draftPlan,
    contextSummary: 'Project brief: build an AI CRM',
    geminiKeys: [],
    verifyPlan: async (plan) => ({ ...plan, title: 'Verified AI CRM Plan' }),
    persistPlan: async (plan) => {
      persistedTitle = plan.title;
    },
  });

  assert.equal(res.verified, true);
  assert.equal(persistedTitle, 'Verified AI CRM Plan');
  const stage = getStageRun('plan', id);
  assert.equal(stage?.active, false);
  clearStageRun('plan', id);
});

test('normalizeMeetingInsights normalizes gaps, improvements, Q&A and PDF toggles', () => {
  const ins = normalizeMeetingInsights({
    gaps: [{ title: 'Missing auth scope', detail: 'SSO vs email not confirmed', severity: 'high' }],
    improvements: [{ title: 'Add offline mode', detail: 'Cache recordings locally', impact: 'Zero data loss' }],
    followUpQuestions: [
      { question: 'Which SSO provider do you use?', answer: 'Google Workspace', answeredBy: 'client' },
      { question: 'Target launch week?' },
    ],
    clientExtraRemarks: 'Prefer dark mode by default.',
  });

  assert.equal(ins.gaps.length, 1);
  assert.equal(ins.gaps[0].severity, 'high');
  assert.equal(ins.improvements.length, 1);
  assert.equal(ins.followUpQuestions.length, 2);
  assert.equal(ins.pdfOptions.includeGaps, true);
  assert.equal(ins.pdfOptions.includeAnsweredQa, true);
});

test('buildMeetingPdfSections renders and toggles gaps, improvements, client Q&A and extra remarks', () => {
  const labels = pdfLabels('en');
  const tr = (_k: string, s: string) => s;
  const baseInsights = {
    gaps: [{ id: 'g1', title: 'Missing SLA', detail: 'Uptime SLA undefined', severity: 'high', includeInPdf: true }],
    improvements: [{ id: 'i1', title: 'Live status bar', detail: 'Show AI stages', impact: 'Higher trust', includeInPdf: true }],
    followUpQuestions: [
      { id: 'q1', question: 'Need Hindi PDF?', answer: 'Yes please', remarks: 'Devanagari font', includeInPdf: true },
      { id: 'q2', question: 'Budget cap?', answer: '', includeInPdf: true },
    ],
    clientExtraRemarks: 'Please add executive cover page.',
  };

  const allOn = buildMeetingPdfSections(
    {
      analysis: {
        summary: 'Kickoff call',
        insights: {
          ...baseInsights,
          pdfOptions: {
            includeGaps: true,
            includeImprovements: true,
            includeAnsweredQa: true,
            includeUnansweredQuestions: true,
          },
        },
      },
    },
    labels,
    'en',
    tr,
  );
  const idsOn = allOn.map((s) => s.id);
  assert.ok(idsOn.includes('gaps'));
  assert.ok(idsOn.includes('improvements'));
  assert.ok(idsOn.includes('clientQa'));
  assert.ok(idsOn.includes('followUpQuestions'));
  assert.ok(allOn.find((s) => s.id === 'clientQa')?.text.includes('Yes please'));
  assert.ok(allOn.find((s) => s.id === 'clientQa')?.text.includes('executive cover page'));

  const selective = buildMeetingPdfSections(
    {
      analysis: {
        summary: 'Kickoff call',
        insights: {
          ...baseInsights,
          pdfOptions: {
            includeGaps: false,
            includeImprovements: false,
            includeAnsweredQa: true,
            includeUnansweredQuestions: false,
          },
        },
      },
    },
    labels,
    'en',
    tr,
  );
  const idsSelective = selective.map((s) => s.id);
  assert.ok(!idsSelective.includes('gaps'));
  assert.ok(!idsSelective.includes('improvements'));
  assert.ok(idsSelective.includes('clientQa'));
  assert.ok(!idsSelective.includes('followUpQuestions'));
});

test('runMeetingLangGraph quality-gate loops once when confidence < 80 and runs discoverGaps in parallel', async () => {
  const id = 'test-meeting-quality-gate';
  clearStageRun('meeting', id);
  const events: string[] = [];
  const unsub = subscribeStageRun('meeting', id, (s) => events.push(s.currentStage));

  let verifyCalls = 0;
  let gapsCalls = 0;

  const result = await runMeetingLangGraph({
    meetingId: id,
    requestedPrimary: 'en',
    requestedExtras: [],
    shouldAnalyze: true,
    preFlight: async () => ({
      hasSpeech: true,
      spokenLanguage: 'en',
      complexity: 'standard',
      reason: 'speech',
      usedDecisionModel: true,
    }),
    transcribePrimary: async () => ({
      language: 'en',
      speakers: ['Alice'],
      segments: [{ start: '00:00', end: '00:10', speaker: 'Alice', text: 'Need mobile app.' }],
      fullText: 'Alice: Need mobile app.',
    }),
    analyzeTranscript: async () => ({
      title: 'Draft',
      summary: 'Draft summary',
      keyPoints: ['Mobile app'],
      sentiment: { overall: 'positive', notes: '' },
      requirements: [],
      decisions: [],
      actionItems: [],
      pendingQuestions: [],
    }),
    verifyAnalysis: async (_tx, draft, pass) => {
      verifyCalls++;
      if ((pass ?? 1) === 1) {
        return { analysis: draft, confidence: 65, issuesFound: ['Missing owner'] };
      }
      return { analysis: { ...draft, title: 'Refined Pass 2' }, confidence: 94, issuesFound: [] };
    },
    discoverGaps: async () => {
      gapsCalls++;
      return normalizeMeetingInsights({ gaps: [{ title: 'Missing deadline', detail: 'No date' }] });
    },
    saveStage1: async () => undefined,
  });

  unsub();
  assert.equal(verifyCalls, 2);
  assert.equal(gapsCalls, 1);
  assert.equal(result.verifyPasses, 2);
  assert.equal(result.confidence, 94);
  assert.equal(result.analysis?.title, 'Refined Pass 2');
  assert.equal(result.analysis?.insights?.gaps.length, 1);
  assert.ok(events.includes('verify_and_refine'));
  assert.ok(listRecentAiRuns().some((r) => r.entityId === id && r.confidence === 94));
  clearStageRun('meeting', id);
});

test('buildLangChainModelParams disables retries, omits temperature on Gemini 3.6+, and sets minimal thinkingConfig', () => {
  const g38 = buildLangChainModelParams({
    apiKey: 'k1',
    modelName: 'gemini-3.8-flash',
    temperature: 0.2,
    maxOutputTokens: 4096,
    thinkingLevel: 'minimal',
  });
  assert.equal(g38.maxRetries, 0);
  assert.equal('temperature' in g38, false);
  assert.deepEqual(g38.thinkingConfig, { thinkingLevel: 'LOW', includeThoughts: false });

  const g35 = buildLangChainModelParams({
    apiKey: 'k1',
    modelName: 'gemini-3.5-flash-lite',
    temperature: 0.1,
    maxOutputTokens: 4096,
    thinkingLevel: 'minimal',
  });
  assert.equal(g35.maxRetries, 0);
  assert.equal(g35.temperature, 0.1);
  assert.deepEqual(g35.thinkingConfig, { thinkingLevel: 'LOW', includeThoughts: false });
});

test('runLangChainAttempts times out stalled models fast and fails over to next healthy model', async () => {
  const tried: string[] = [];
  const result = await runLangChainAttempts({
    keys: ['key-1', 'key-2'],
    models: ['gemini-3.8-flash', 'gemini-3.5-flash-lite'],
    attemptTimeoutMs: 40,
    invoke: async ({ apiKey, modelName }) => {
      tried.push(`${apiKey}:${modelName}`);
      if (modelName === 'gemini-3.8-flash') {
        await new Promise((r) => setTimeout(r, 200));
        return { ok: false };
      }
      return { ok: true };
    },
  });

  assert.deepEqual(result, { data: { ok: true }, model: 'gemini-3.5-flash-lite' });
  assert.deepEqual(tried, ['key-1:gemini-3.8-flash', 'key-1:gemini-3.5-flash-lite']);
});
