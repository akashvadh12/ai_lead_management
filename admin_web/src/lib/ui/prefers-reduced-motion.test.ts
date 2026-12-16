import assert from 'node:assert/strict';
import test from 'node:test';

import { prefersReducedMotion } from './prefers-reduced-motion.ts';

test('prefersReducedMotion is false when matchMedia missing', () => {
  const prev = globalThis.matchMedia;
  // @ts-expect-error test stub
  globalThis.matchMedia = undefined;
  assert.equal(prefersReducedMotion(), false);
  globalThis.matchMedia = prev;
});

test('prefersReducedMotion reads matchMedia', () => {
  const prev = globalThis.matchMedia;
  globalThis.matchMedia = ((query: string) => ({
    matches: query.includes('prefers-reduced-motion'),
    media: query,
    onchange: null,
    addListener() {},
    removeListener() {},
    addEventListener() {},
    removeEventListener() {},
    dispatchEvent() {
      return false;
    },
  })) as typeof matchMedia;
  assert.equal(prefersReducedMotion(), true);
  globalThis.matchMedia = prev;
});
