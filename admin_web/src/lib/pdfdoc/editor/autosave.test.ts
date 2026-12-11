import assert from 'node:assert/strict';
import { test } from 'node:test';

import { meetingPageDoc } from '../convert.ts';
import type { PageDoc } from '../types.ts';
import { AutoSaver, type SaveSnapshot } from './autosave.ts';
import { RevisionConflictError } from './persistence.ts';

const doc = (title: string): PageDoc => ({
  ...meetingPageDoc({ id: 'd1', meetingId: 'm1', audience: 'team', language: 'en', brand: 'B', title: 'T', content: { analysis: { summary: 'Hi' } } }),
  title,
});

/** Manual clock: timers only fire when `run()` is called. */
function fakeTimers() {
  let next = 1;
  const timers = new Map<number, { fn: () => void; ms: number }>();
  return {
    setTimer: (fn: () => void, ms: number) => {
      const id = next++;
      timers.set(id, { fn, ms });
      return id;
    },
    clearTimer: (id: unknown) => {
      timers.delete(id as number);
    },
    pending: () => [...timers.values()].map((t) => t.ms),
    run: async () => {
      const all = [...timers.entries()];
      timers.clear();
      for (const [, t] of all) t.fn();
      await new Promise((r) => setImmediate(r));
    },
  };
}

test('autosave: debounces edits into one save with the latest document and tracks revisions', async () => {
  const t = fakeTimers();
  const saved: Array<{ title: string; base: number }> = [];
  const states: SaveSnapshot['status'][] = [];
  const saver = new AutoSaver(1, null, {
    save: async (d, base) => {
      saved.push({ title: d.title, base });
      return { revision: base + 1, updatedAt: `t${base + 1}` };
    },
    onChange: (s) => states.push(s.status),
    setTimer: t.setTimer,
    clearTimer: t.clearTimer,
  });
  saver.schedule(doc('a'));
  saver.schedule(doc('ab'));
  saver.schedule(doc('abc'));
  assert.deepEqual(t.pending(), [1200], 'one pending timer (debounced)');
  assert.equal(saver.state.status, 'dirty');
  await t.run();
  assert.deepEqual(saved, [{ title: 'abc', base: 1 }]);
  assert.equal(saver.state.status, 'saved');
  assert.equal(saver.state.revision, 2);
  assert.equal(saver.state.savedAt, 't2');
  saver.schedule(doc('abcd'));
  await saver.flush();
  assert.deepEqual(saved[1], { title: 'abcd', base: 2 }, 'next save starts from the new revision');
  assert.ok(states.includes('saving'));
});

test('autosave: edits made during a save are saved right after it', async () => {
  const t = fakeTimers();
  let release!: () => void;
  const saved: string[] = [];
  const saver = new AutoSaver(1, null, {
    save: (d, base) => {
      saved.push(d.title);
      if (saved.length === 1) return new Promise((r) => (release = () => r({ revision: base + 1, updatedAt: 'x' })));
      return Promise.resolve({ revision: base + 1, updatedAt: 'y' });
    },
    setTimer: t.setTimer,
    clearTimer: t.clearTimer,
  });
  saver.schedule(doc('first'));
  const firstFlush = saver.flush();
  saver.schedule(doc('second'));
  assert.equal(saver.hasUnsaved, true);
  release();
  await firstFlush;
  assert.equal(saver.state.status, 'dirty', 'the second edit is still pending');
  await saver.flush();
  assert.deepEqual(saved, ['first', 'second']);
  assert.equal(saver.state.revision, 3);
  assert.equal(saver.state.status, 'saved');
});

test('autosave: conflicts stop saving; other errors keep the edits and retry', async () => {
  const t = fakeTimers();
  let fail: 'error' | 'conflict' | null = 'error';
  const saver = new AutoSaver(4, null, {
    save: async (_d, base) => {
      if (fail === 'error') throw new Error('offline');
      if (fail === 'conflict') throw new RevisionConflictError(9);
      return { revision: base + 1, updatedAt: 'z' };
    },
    setTimer: t.setTimer,
    clearTimer: t.clearTimer,
  });
  saver.schedule(doc('x'));
  await saver.flush();
  assert.equal(saver.state.status, 'error');
  assert.equal(saver.state.error, 'offline');
  assert.deepEqual(t.pending(), [5000], 'retry is scheduled');
  fail = null;
  await t.run();
  assert.equal(saver.state.status, 'saved');
  assert.equal(saver.state.revision, 5);

  fail = 'conflict';
  saver.schedule(doc('y'));
  await saver.flush();
  assert.equal(saver.state.status, 'conflict');
  saver.schedule(doc('z'));
  assert.equal(saver.state.status, 'conflict', 'no more saves until reload');
  assert.deepEqual(t.pending(), []);
  saver.reset(9, 'r');
  assert.equal(saver.state.status, 'saved');
  assert.equal(saver.state.revision, 9);
});
