import test from 'node:test';
import assert from 'node:assert/strict';
import {
  decideAudioPreFlightCore,
  decideOverviewRefreshCore,
  decidePlanTierCore,
  decideTranscriptRoutingCore,
  type DecisionCaller,
} from './decisions-core.ts';

test('decideAudioPreFlightCore parses noul + choice answers and detects silence fast-exit', async () => {
  let capturedParams: { model?: string; api_version?: string } | undefined;
  const caller: DecisionCaller = async (_key, params) => {
    capturedParams = { model: params.model, api_version: params.api_version };
    return {
      answers: {
        has_speech: { type: 'noul', noul: 0.08, confidence: 0.92 },
        spoken_language: { type: 'choice', choice: 'hinglish', confidence: 0.85, probabilities: { en: 0.1, hi: 0.05, hinglish: 0.85 } },
        complexity: { type: 'choice', choice: 'light', confidence: 0.9, probabilities: { light: 0.9, standard: 0.08, dense: 0.02 } },
      },
    };
  };

  const res = await decideAudioPreFlightCore({
    keys: ['k1'],
    caller,
    audioUri: 'https://generativelanguage.googleapis.com/v1beta/files/abc',
    mimeType: 'audio/webm',
    requestedLanguage: 'auto',
  });

  assert.equal(capturedParams?.model, 'gemini-decision-1');
  assert.equal(capturedParams?.api_version, 'v1beta');
  assert.equal(res.usedDecisionModel, true);
  assert.equal(res.hasSpeech, false);
  assert.equal(res.spokenLanguage, 'hinglish');
  assert.equal(res.complexity, 'light');
});

test('decideAudioPreFlightCore gracefully falls back to safe defaults on unsupported/error', async () => {
  const failingCaller: DecisionCaller = async () => {
    throw Object.assign(new Error('Model gemini-decision-1 not found'), { status: 404 });
  };

  const res = await decideAudioPreFlightCore({
    keys: ['k1'],
    caller: failingCaller,
    audioBase64: 'AAAA',
    mimeType: 'audio/mp4',
    requestedLanguage: 'hi',
  });

  assert.equal(res.usedDecisionModel, false);
  assert.equal(res.hasSpeech, true);
  assert.equal(res.spokenLanguage, 'hi');
  assert.equal(res.complexity, 'standard');
});

test('decideTranscriptRoutingCore routes light vs dense transcripts and selects minimal/low thinking', async () => {
  const caller: DecisionCaller = async () => ({
    answers: {
      has_substance: { type: 'noul', noul: 0.91, confidence: 0.91 },
      complexity: { type: 'choice', choice: 'light', confidence: 0.88, probabilities: { light: 0.88, standard: 0.1, dense: 0.02 } },
      primary_script: { type: 'choice', choice: 'en', confidence: 0.96, probabilities: { en: 0.96, hi: 0.02, hinglish: 0.02, other: 0.0 } },
    },
  });

  const res = await decideTranscriptRoutingCore({
    keys: ['k1'],
    caller,
    transcriptText: '[00:01] Client: Quick check-in, everything looks good for Friday launch.',
    requestedLanguage: 'en',
  });

  assert.equal(res.hasSubstance, true);
  assert.equal(res.complexity, 'light');
  assert.equal(res.useFastModel, true);
  assert.equal(res.thinkingLevel, 'minimal');
  assert.equal(res.detectedLanguage, 'en');
});

test('decidePlanTierCore picks compact vs comprehensive token budgets and thinking levels', async () => {
  const compactCaller: DecisionCaller = async () => ({
    answers: {
      plan_scope: { type: 'choice', choice: 'compact', confidence: 0.9, probabilities: { compact: 0.9, standard: 0.08, comprehensive: 0.02 } },
    },
  });
  const compact = await decidePlanTierCore({
    keys: ['k1'],
    caller: compactCaller,
    payloadSummary: '1 short meeting about a landing page',
    hasPreviousPlan: false,
  });
  assert.deepEqual(compact, {
    scope: 'compact',
    thinkingLevel: 'medium',
    maxOutputTokens: 32768,
    useFastModel: false,
    usedDecisionModel: true,
  });

  const denseCaller: DecisionCaller = async () => ({
    answers: {
      plan_scope: { type: 'choice', choice: 'comprehensive', confidence: 0.84, probabilities: { compact: 0.04, standard: 0.12, comprehensive: 0.84 } },
    },
  });
  const dense = await decidePlanTierCore({
    keys: ['k1'],
    caller: denseCaller,
    payloadSummary: '8 meetings covering ERP, CRM, mobile app, and ERP billing sync',
    hasPreviousPlan: true,
  });
  assert.deepEqual(dense, {
    scope: 'comprehensive',
    thinkingLevel: 'medium',
    maxOutputTokens: 65536,
    useFastModel: false,
    usedDecisionModel: true,
  });
});

test('decideOverviewRefreshCore indicates whether an overview refresh adds new material', async () => {
  const caller: DecisionCaller = async () => ({
    answers: {
      needs_update: { type: 'noul', noul: 0.12, confidence: 0.88 },
    },
  });
  const res = await decideOverviewRefreshCore({
    keys: ['k1'],
    caller,
    existingOverview: 'Project builds an iOS app.',
    newAnalysisSummary: 'Confirmed we are building an iOS app.',
  });
  assert.equal(res.needsUpdate, false);
  assert.equal(res.usedDecisionModel, true);
});
