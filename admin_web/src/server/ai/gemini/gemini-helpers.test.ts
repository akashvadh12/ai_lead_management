import test from 'node:test';
import assert from 'node:assert/strict';
import { buildKeyChain, isKeyError, isQuotaError, keyChainExhaustedError, splitKeyList } from './key-chain.ts';
import { extractJson } from './extract-json.ts';
import { chunkItems, generateAcrossModelsWithThinkingFallback, resetOverloadedModelsForTest } from './generate-core.ts';

test('splitKeyList / buildKeyChain dedupe and keep user key first', () => {
  assert.deepEqual(splitKeyList(' k1, k2,k1,, '), ['k1', 'k2']);
  assert.deepEqual(buildKeyChain('user', 'k1,user,k2'), ['user', 'k1', 'k2']);
  assert.deepEqual(buildKeyChain('', ['a', 'a']), ['a']);
});

test('quota and key errors are recognised', () => {
  assert.equal(isQuotaError({ status: 429 }), true);
  assert.equal(isQuotaError({ message: 'RESOURCE_EXHAUSTED: quota' }), true);
  assert.equal(isQuotaError({ status: 500, message: 'boom' }), false);
  assert.equal(isKeyError({ status: 400, message: 'API key not valid. Please pass a valid API key.' }), true);
});

test('keyChainExhaustedError reports quota exhaustion as 429', () => {
  assert.equal(keyChainExhaustedError(new Error('x'), true).status, 429);
  assert.equal(keyChainExhaustedError(new Error('x'), false).status, 502);
});

test('extractJson handles fences, prose and think blocks', () => {
  assert.deepEqual(extractJson('```json\n{"a":1}\n```'), { a: 1 });
  assert.deepEqual(extractJson('<think>hmm</think> Here: {"a":{"b":"}"}} trailing'), { a: { b: '}' } });
  assert.deepEqual(extractJson('[1,2]'), [1, 2]);
  assert.throws(() => extractJson('no json here'));
});

test('chunkItems splits large segment arrays into bounded parallel batches', () => {
  assert.deepEqual(chunkItems([1, 2, 3, 4, 5], 2), [[1, 2], [3, 4], [5]]);
  assert.deepEqual(chunkItems([], 10), []);
});

test('generateAcrossModelsWithThinkingFallback retries without thinkingConfig if model rejects it', async () => {
  const seenThinking: Array<boolean> = [];
  const res = await generateAcrossModelsWithThinkingFallback({
    models: ['gemini-3.8-flash', 'gemini-3.6-flash'],
    thinkingLevel: 'minimal',
    invoke: async (_model, thinkingConfig) => {
      seenThinking.push(Boolean(thinkingConfig));
      if (thinkingConfig) {
        throw Object.assign(new Error('INVALID_ARGUMENT: thinkingLevel unsupported'), { status: 400 });
      }
      return { text: '{"ok":true}', usage: { promptTokens: 1, completionTokens: 2, totalTokens: 3 } };
    },
  });
  assert.deepEqual(seenThinking, [true, false]);
  assert.equal(res.model, 'gemini-3.8-flash');
  assert.equal(res.text, '{"ok":true}');
});

test('generateAcrossModelsWithThinkingFallback advances model chain on 404 model rejection', async () => {
  const triedModels: string[] = [];
  const res = await generateAcrossModelsWithThinkingFallback({
    models: ['gemini-retired-x', 'gemini-3.5-flash-lite'],
    thinkingLevel: 'minimal',
    invoke: async (model) => {
      triedModels.push(model);
      if (model === 'gemini-retired-x') {
        throw Object.assign(new Error('models/gemini-retired-x is not found'), { status: 404 });
      }
      return { text: 'ok' };
    },
  });
  assert.deepEqual(triedModels, ['gemini-retired-x', 'gemini-3.5-flash-lite']);
  assert.equal(res.model, 'gemini-3.5-flash-lite');
});

test('generateAcrossModelsWithThinkingFallback advances model chain on 503 high-demand overload and cools down overloaded model', async () => {
  resetOverloadedModelsForTest();
  const triedModels: string[] = [];
  const res = await generateAcrossModelsWithThinkingFallback({
    models: ['gemini-3.8-flash', 'gemini-3.6-flash'],
    thinkingLevel: 'low',
    invoke: async (model) => {
      triedModels.push(model);
      if (model === 'gemini-3.8-flash') {
        throw Object.assign(new Error('This model is currently experiencing high demand. UNAVAILABLE'), { status: 503 });
      }
      return { text: '{"summary":"ok"}' };
    },
  });
  assert.deepEqual(triedModels, ['gemini-3.8-flash', 'gemini-3.6-flash']);
  assert.equal(res.model, 'gemini-3.6-flash');

  // Second call immediately tries healthy model first without waiting on overloaded gemini-3.8-flash
  const secondTried: string[] = [];
  const res2 = await generateAcrossModelsWithThinkingFallback({
    models: ['gemini-3.8-flash', 'gemini-3.6-flash'],
    thinkingLevel: 'low',
    invoke: async (model) => {
      secondTried.push(model);
      return { text: '{"summary":"fast"}' };
    },
  });
  assert.deepEqual(secondTried, ['gemini-3.6-flash']);
  assert.equal(res2.model, 'gemini-3.6-flash');
  resetOverloadedModelsForTest();
});
