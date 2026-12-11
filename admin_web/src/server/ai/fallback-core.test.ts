import test from 'node:test';
import assert from 'node:assert/strict';
import { isFallbackWorthy, runWithProviders } from './fallback-core.ts';
import { generateAcrossModelsWithThinkingFallback, resetQuotaLimitsForTest, isQuotaLimited } from './gemini/generate-core.ts';

const quota = () => Object.assign(new Error('You exceeded your current quota. generate_content_free_tier_requests limit: 20'), { status: 429 });

test('isFallbackWorthy: quota/overload yes, bad request no', () => {
  assert.equal(isFallbackWorthy(quota()), true);
  assert.equal(isFallbackWorthy(Object.assign(new Error('boom'), { status: 503 })), true);
  assert.equal(isFallbackWorthy(new Error('AI quota exhausted: every configured Gemini key hit its limit')), true);
  assert.equal(isFallbackWorthy(Object.assign(new Error('bad'), { status: 400 })), false);
});

test('runWithProviders: primary ok -> fallbacks untouched', async () => {
  let called = false;
  const out = await runWithProviders(async () => 'gemini', [{ name: 'o', run: async () => { called = true; return 'openai'; } }]);
  assert.equal(out, 'gemini');
  assert.equal(called, false);
});

test('runWithProviders: quota on primary -> next provider, skipping one that also fails', async () => {
  const seen: string[] = [];
  const out = await runWithProviders(
    async () => { throw quota(); },
    [
      { name: 'openai', run: async () => { throw quota(); } },
      { name: 'anthropic', run: async () => 'claude' },
    ],
    (n) => seen.push(n),
  );
  assert.equal(out, 'claude');
  assert.deepEqual(seen, ['openai']);
});

test('runWithProviders: everything exhausted -> rethrows the primary (quota) error; non-worthy error never falls back', async () => {
  const primary = quota();
  await assert.rejects(runWithProviders(async () => { throw primary; }, [{ name: 'x', run: async () => { throw new Error('nope'); } }]), (e) => e === primary);
  let called = false;
  await assert.rejects(runWithProviders(async () => { throw Object.assign(new Error('bad request'), { status: 400 }); }, [{ name: 'x', run: async () => { called = true; return 1; } }]));
  assert.equal(called, false);
});

test('model chain: a 429 on one model moves to the next model on the same key and remembers the cooldown', async () => {
  resetQuotaLimitsForTest();
  const tried: string[] = [];
  const res = await generateAcrossModelsWithThinkingFallback({
    models: ['m-a', 'm-b', 'm-lite'],
    scope: 'key1',
    invoke: async (model) => {
      tried.push(model);
      if (model !== 'm-lite') throw quota();
      return { text: 'ok' };
    },
  });
  assert.equal(res.model, 'm-lite');
  assert.deepEqual(tried, ['m-a', 'm-b', 'm-lite']);
  assert.equal(isQuotaLimited('key1', 'm-a'), true);
  assert.equal(isQuotaLimited('key2', 'm-a'), false);
  // Next call tries the healthy model first.
  tried.length = 0;
  await generateAcrossModelsWithThinkingFallback({ models: ['m-a', 'm-b', 'm-lite'], scope: 'key1', invoke: async (m) => { tried.push(m); return { text: 'ok' }; } });
  assert.deepEqual(tried, ['m-lite']);
  resetQuotaLimitsForTest();
});

test('model chain: all models limited -> throws the quota error', async () => {
  resetQuotaLimitsForTest();
  await assert.rejects(
    generateAcrossModelsWithThinkingFallback({ models: ['a', 'b'], scope: 's', invoke: async () => { throw quota(); } }),
    (e: { status?: number }) => e.status === 429,
  );
  resetQuotaLimitsForTest();
});
