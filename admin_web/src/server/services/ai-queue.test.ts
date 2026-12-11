import assert from 'node:assert/strict';
import test from 'node:test';
import { isRetryLater, nextDelayMs, parseRetryDelayMs } from './ai-queue.ts';

test('backoff is 30s, 60s, 2min, then 5min and honours Gemini retryDelay', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 9].map((i) => nextDelayMs(i) / 1000), [30, 60, 120, 300, 300, 300]);
  assert.equal(parseRetryDelayMs('{"retryDelay":"33s"}'), 33000);
  assert.equal(parseRetryDelayMs('Please retry in 12.5s.'), 12500);
  assert.equal(nextDelayMs(0, '"retryDelay": "45s"'), 46000);
  assert.equal(nextDelayMs(3, '"retryDelay": "45s"'), 300000);
});

test('quota / overload wait, permanent errors do not', () => {
  assert.equal(isRetryLater('AI quota exhausted: every configured Gemini key hit its limit'), true);
  assert.equal(isRetryLater('503 UNAVAILABLE high demand'), true);
  assert.equal(isRetryLater('The transcript came back empty'), false);
  assert.equal(isRetryLater('400 invalid argument'), false);
});
