import test from 'node:test';
import assert from 'node:assert/strict';
import {
  attachBgMeta,
  resolveLanguagePlan,
  runBackgroundTranslations,
  runStage1Pipeline,
} from './meeting-pipeline.ts';

test('resolveLanguagePlan picks detected spoken language for auto and queues others in background', () => {
  const autoPlan = resolveLanguagePlan({
    requestedPrimary: 'auto',
    detectedSpoken: 'hinglish',
    requestedExtras: ['en', 'hi', 'hinglish'],
  });
  assert.equal(autoPlan.primary, 'hinglish');
  assert.deepEqual(autoPlan.backgroundTargets, ['en', 'hi']);

  const explicitPlan = resolveLanguagePlan({
    requestedPrimary: 'en',
    detectedSpoken: 'hi',
    requestedExtras: ['hi', 'hinglish'],
  });
  assert.equal(explicitPlan.primary, 'en');
  assert.deepEqual(explicitPlan.backgroundTargets, ['hi', 'hinglish']);
});

test('runStage1Pipeline short-circuits on silence without calling transcribe or analyze', async () => {
  let txCalls = 0;
  let axCalls = 0;
  let savedStage1: Record<string, unknown> | null = null;
  let bgScheduled = false;

  const res = await runStage1Pipeline({
    requestedPrimary: 'auto',
    requestedExtras: ['hi', 'hinglish'],
    shouldAnalyze: true,
    preFlight: async () => ({
      hasSpeech: false,
      spokenLanguage: 'en',
      complexity: 'light',
      usedDecisionModel: true,
    }),
    transcribePrimary: async () => {
      txCalls++;
      return { language: 'en', speakers: [], segments: [], fullText: 'unused' };
    },
    analyzeTranscript: async () => {
      axCalls++;
      return { title: 'x', summary: 'x', keyPoints: [], sentiment: { overall: 'neutral' }, requirements: [], decisions: [], actionItems: [], pendingQuestions: [] };
    },
    saveStage1: async (payload) => {
      savedStage1 = payload as unknown as Record<string, unknown>;
    },
    scheduleBackground: () => {
      bgScheduled = true;
    },
  });

  assert.equal(txCalls, 0);
  assert.equal(axCalls, 0);
  assert.equal(res.primaryLanguage, 'en');
  assert.deepEqual(res.backgroundTargets, []);
  assert.equal(bgScheduled, false);
  assert.ok(savedStage1);
});

test('runStage1Pipeline produces primary transcript + report immediately and schedules background languages', async () => {
  const events: string[] = [];
  let bgFn: (() => Promise<void>) | null = null;

  const res = await runStage1Pipeline({
    requestedPrimary: 'auto',
    requestedExtras: ['en', 'hi', 'hinglish'],
    shouldAnalyze: true,
    preFlight: async () => {
      events.push('preflight');
      return { hasSpeech: true, spokenLanguage: 'en', complexity: 'light', usedDecisionModel: true };
    },
    transcribePrimary: async (lang) => {
      events.push(`transcribe:${lang}`);
      return {
        language: lang,
        speakers: ['Speaker 1'],
        segments: [{ start: '00:01', speaker: 'Speaker 1', text: 'Build a CRM.' }],
        fullText: '[00:01] Speaker 1: Build a CRM.',
      };
    },
    analyzeTranscript: async (tx, routing) => {
      events.push(`analyze:${routing.complexity}:${tx.language}`);
      return {
        title: 'CRM Build',
        summary: 'Client wants a CRM.',
        keyPoints: ['CRM'],
        sentiment: { overall: 'positive' },
        requirements: [],
        decisions: [],
        actionItems: [],
        pendingQuestions: [],
      };
    },
    saveStage1: async (payload) => {
      events.push(`saveStage1:${payload.primaryLanguage}:${payload.backgroundTargets.join(',')}`);
    },
    scheduleBackground: (fn) => {
      events.push('scheduled');
      bgFn = fn;
    },
  });

  assert.deepEqual(events, [
    'preflight',
    'transcribe:en',
    'analyze:light:en',
    'saveStage1:en:hi,hinglish',
    'scheduled',
  ]);
  assert.equal(res.primaryLanguage, 'en');
  assert.deepEqual(res.backgroundTargets, ['hi', 'hinglish']);
  assert.ok(bgFn);
});

test('runBackgroundTranslations runs remaining languages in parallel and isolates partial failures', async () => {
  const active = new Set<string>();
  let maxConcurrent = 0;
  const upserted: Array<{ lang: string; speakerMap?: unknown; fullText: string }> = [];
  let finalizedMeta: { pendingLanguages: string[]; errors?: Record<string, string> } | undefined;
  let archived = false;

  await runBackgroundTranslations({
    primaryLanguage: 'en',
    primaryTranscript: {
      language: 'en',
      speakers: ['spk_1'],
      speakerMap: {
        spk_1: { label: 'Speaker 1', displayName: 'Akash', type: 'user', refId: 'u1' },
      },
      segments: [{ start: '00:01', speaker: 'spk_1', text: 'Hello' }],
      fullText: '[00:01] Akash: Hello',
    },
    targets: ['hi', 'hinglish'],
    convertLanguage: async (_segments, target) => {
      active.add(target);
      maxConcurrent = Math.max(maxConcurrent, active.size);
      await new Promise((r) => setTimeout(r, 15));
      active.delete(target);
      if (target === 'hinglish') throw new Error('rate limited');
      return [{ start: '00:01', speaker: 'spk_1', text: 'Namaste' }];
    },
    upsertLanguageRow: async (lang, tx) => {
      upserted.push({ lang, speakerMap: tx.speakerMap, fullText: tx.fullText });
    },
    updatePrimaryBgMeta: async (meta) => {
      finalizedMeta = meta;
    },
    syncArchive: async () => {
      archived = true;
    },
  });

  assert.equal(maxConcurrent, 2);
  assert.deepEqual(upserted.map((u) => u.lang), ['hi']);
  assert.equal(upserted[0]?.fullText, '[00:01] Akash: Namaste');
  assert.deepEqual(upserted[0]?.speakerMap, {
    spk_1: { label: 'Speaker 1', displayName: 'Akash', type: 'user', refId: 'u1' },
  });
  assert.deepEqual(finalizedMeta?.pendingLanguages, []);
  assert.equal(finalizedMeta?.errors?.hinglish, 'rate limited');
  assert.equal(archived, true);
});

test('attachBgMeta merges _bg cleanly without mutating the source object', () => {
  const base = { language: 'en', segments: [], fullText: 'hi' };
  const tagged = attachBgMeta(base, { pendingLanguages: ['hi'], startedAt: '2026-12-10T00:00:00Z' });
  assert.equal('_bg' in base, false);
  assert.deepEqual((tagged as { _bg?: unknown })._bg, {
    pendingLanguages: ['hi'],
    startedAt: '2026-12-10T00:00:00Z',
  });
});
