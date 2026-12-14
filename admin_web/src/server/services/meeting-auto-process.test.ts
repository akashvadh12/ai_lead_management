import assert from 'node:assert/strict';
import test from 'node:test';
import { JOB_STALE_MS, autoProcessKey, isJobInFlight, planEnqueue } from './meeting-auto-process.ts';

const NOW = Date.parse('2026-12-14T10:00:00Z');
const ago = (ms: number) => new Date(NOW - ms).toISOString();
const job = (id: string, status: string, ageMs = 1000) => ({ id, status, updatedAt: ago(ageMs), createdAt: ago(ageMs) });

test('auto-process key is stable per upload and fits the idempotency key limits', () => {
  const m = '7b0c6a0e-3d0f-4c1e-9a43-0d6c1c7f2b11';
  const a = autoProcessKey(m, 'organizations/o/meetings/m/audio/rec-1.webm');
  assert.equal(a, autoProcessKey(m, 'organizations/o/meetings/m/audio/rec-1.webm'));
  assert.notEqual(a, autoProcessKey(m, 'organizations/o/meetings/m/audio/rec-2.webm'));
  assert.ok(a.startsWith(`auto-${m}-`));
  assert.ok(a.length >= 8 && a.length <= 120);
});

test('only fresh queued / processing jobs count as in flight', () => {
  assert.equal(isJobInFlight(job('a', 'queued'), NOW), true);
  assert.equal(isJobInFlight(job('a', 'processing'), NOW), true);
  assert.equal(isJobInFlight(job('a', 'processing', JOB_STALE_MS + 1), NOW), false);
  assert.equal(isJobInFlight(job('a', 'completed'), NOW), false);
  assert.equal(isJobInFlight(job('a', 'failed'), NOW), false);
  assert.equal(isJobInFlight(null, NOW), false);
});

test('upload event firing twice reuses the first job', () => {
  const first = job('j1', 'queued');
  const plan = planEnqueue({ byKey: first, recent: [first], chunkedActive: false, now: NOW });
  assert.deepEqual(plan, { action: 'reuse', job: first });
});

test('manual Process press while the automatic run is in flight reuses it', () => {
  const auto = job('auto', 'processing');
  const plan = planEnqueue({ byKey: null, recent: [auto], chunkedActive: false, now: NOW });
  assert.deepEqual(plan, { action: 'reuse', job: auto });
});

test('an active long-meeting run without a job row blocks a second start', () => {
  assert.deepEqual(planEnqueue({ byKey: null, recent: [], chunkedActive: true, now: NOW }), { action: 'busy' });
});

test('failed or stale jobs are retried on the same row; completed ones are reused', () => {
  const failed = job('f', 'failed');
  assert.deepEqual(planEnqueue({ byKey: failed, recent: [failed], chunkedActive: false, now: NOW }), { action: 'retry', job: failed });
  const stale = job('s', 'processing', JOB_STALE_MS + 5);
  assert.deepEqual(planEnqueue({ byKey: stale, recent: [stale], chunkedActive: false, now: NOW }), { action: 'retry', job: stale });
  const done = job('d', 'completed');
  assert.deepEqual(planEnqueue({ byKey: done, recent: [done], chunkedActive: false, now: NOW }), { action: 'reuse', job: done });
});

test('a new key with nothing in flight creates a job', () => {
  const old = job('old', 'completed');
  assert.deepEqual(planEnqueue({ byKey: null, recent: [old], chunkedActive: false, now: NOW }), { action: 'create' });
});
