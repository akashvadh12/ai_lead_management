import assert from 'node:assert/strict';
import test from 'node:test';
import {
  advanceStage,
  clearStageRun,
  completeStageRun,
  failStageRun,
  getStageRun,
  startStageRun,
} from './stage-tracker.ts';
import { runMeetingLangGraph } from './meeting-graph.ts';
import { runPlanVerifyLangGraph } from './plan-graph.ts';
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
