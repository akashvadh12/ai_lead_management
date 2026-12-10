import test from 'node:test';
import assert from 'node:assert/strict';
import { buildKeyChain, isKeyError, isQuotaError, keyChainExhaustedError, splitKeyList } from './key-chain.ts';
import { extractJson } from './extract-json.ts';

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
