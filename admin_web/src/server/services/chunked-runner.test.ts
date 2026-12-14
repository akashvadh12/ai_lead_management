import assert from 'node:assert/strict';
import test from 'node:test';
import { createJobState, prepareForRetry, runChunkJob, type ChunkTranscript, type RunnerDeps } from './chunked-runner.ts';

function fakeDeps(failIndexes: Set<number>, calls: number[]) {
  const store = new Map<number, ChunkTranscript>();
  const saved: string[] = [];
  let clockMs = Date.now();
  let final: unknown = null;
  const deps: RunnerDeps = {
    saveState: async (s) => void saved.push(s.status),
    saveChunkTranscript: async (i, d) => void store.set(i, d),
    loadChunkTranscripts: async () => new Map(store),
    detectLanguage: async () => ({ hasSpeech: true, language: 'hinglish' }),
    transcribeChunk: async (chunk) => {
      calls.push(chunk.index);
      if (failIndexes.has(chunk.index)) throw new Error('boom');
      return { segments: [{ start: '00:20', speaker: 'A', text: `part ${chunk.index} words` }], fullText: '' };
    },
    summarizeChunk: async (c) => ({ summary: `s${c.index}`, keyPoints: [`kp${c.index}`], decisions: [], actionItems: [], requirements: [], risks: [], questions: [], facts: [] }),
    mergeAnalysis: async (notes) => ({ title: 't', summary: notes.map((n) => n.notes.summary).join(','), keyPoints: [], sentiment: { overall: 'neutral' }, requirements: [], decisions: [], actionItems: [], pendingQuestions: [] }),
    finalize: async (p) => void (final = p),
    sleep: async (ms) => void (clockMs += ms),
    nowMs: () => clockMs,
  };
  return { deps, store, saved, getFinal: () => final as { transcript: { segments: Array<{ start: string }> }; analysis: { summary: string }; primaryLanguage: string } | null };
}

test('runs all parts, saves progress, merges in order', async () => {
  const calls: number[] = [];
  const f = fakeDeps(new Set(), calls);
  const state = createJobState({ jobId: 'j', meetingId: 'm', organizationId: 'o', uid: 'u', userName: 'U', requestedLanguage: 'auto', extras: [], analyze: true, durationSec: 30 * 60 });
  const out = await runChunkJob(state, f.deps);
  assert.equal(out.status, 'completed');
  // Auto-detected Hinglish re-plans 30 min into 5 min parts.
  assert.equal(out.chunks.length, 6);
  const fin = f.getFinal()!;
  assert.equal(fin.primaryLanguage, 'hinglish');
  assert.deepEqual(fin.transcript.segments.map((s) => s.start), ['00:20', '05:05', '10:05', '15:05', '20:05', '25:05']);
  assert.equal(fin.analysis.summary, 's0,s1,s2,s3,s4,s5');
});

test('failed part keeps the rest; retry redoes only the failed part', async () => {
  const calls: number[] = [];
  const f = fakeDeps(new Set([1]), calls);
  const state = createJobState({ jobId: 'j', meetingId: 'm', organizationId: 'o', uid: 'u', userName: 'U', requestedLanguage: 'en', extras: [], analyze: true, durationSec: 30 * 60 });
  const first = await runChunkJob(state, { ...f.deps, maxAttempts: 2 });
  assert.equal(first.status, 'failed');
  assert.deepEqual(first.chunks.map((c) => c.status), ['done', 'failed', 'done']);
  assert.equal(f.store.size, 2);
  calls.length = 0;
  const f2 = { ...f.deps, transcribeChunk: async (c: { index: number }) => { calls.push(c.index); return { segments: [{ start: '00:20', speaker: 'A', text: 'again' }], fullText: '' }; } };
  const second = await runChunkJob(prepareForRetry(first), f2 as RunnerDeps);
  assert.equal(second.status, 'completed');
  assert.deepEqual(calls, [1]);
});

test('a saved part that cannot be read back fails the final step instead of silently dropping minutes', async () => {
  const f = fakeDeps(new Set(), []);
  const real = f.deps.loadChunkTranscripts;
  f.deps.loadChunkTranscripts = async () => { const m = await real(); m.delete(2); return m; };
  const state = createJobState({ jobId: 'j', meetingId: 'm', organizationId: 'o', uid: 'u', userName: 'U', requestedLanguage: 'en', extras: [], analyze: true, durationSec: 30 * 60 });
  const out = await runChunkJob(state, f.deps);
  assert.equal(out.status, 'failed');
  assert.match(out.error ?? '', /could not read the saved transcript of part 3/);
  assert.equal(f.getFinal(), null);
});

test('a part that hits quota is queued (not failed), backs off 30s/60s/2m/5m, and completes once quota returns', async () => {
  const f = fakeDeps(new Set(), []);
  const waits: number[] = [];
  const baseSleep = f.deps.sleep!;
  f.deps.sleep = async (ms) => { waits.push(ms); await baseSleep(ms); };
  const queuedSeen: Array<{ status: string; hasTime: boolean }> = [];
  let calls = 0;
  const real = f.deps.transcribeChunk;
  f.deps.transcribeChunk = async (c, l) => {
    if (c.index === 1 && ++calls <= 5) throw new Error('429 RESOURCE_EXHAUSTED quota');
    return real(c, l);
  };
  f.deps.onChange = (s) => { const c = s.chunks[1]; if (c?.status === 'queued') queuedSeen.push({ status: c.status, hasTime: !!c.nextAttemptAt }); };
  const state = createJobState({ jobId: 'j', meetingId: 'm', organizationId: 'o', uid: 'u', userName: 'U', requestedLanguage: 'en', extras: [], analyze: true, durationSec: 30 * 60 });
  const out = await runChunkJob(state, f.deps);
  assert.equal(out.status, 'completed');
  assert.ok(queuedSeen.length >= 1 && queuedSeen.every((q) => q.hasTime));
  const total = waits.reduce((a, b) => a + b, 0);
  assert.ok(total >= (30 + 60 + 120 + 300 + 300) * 1000, `waited ${total}`);
  assert.equal(out.chunks[1]!.status, 'done');
  assert.equal(out.quota, false);
});

test('queue gives up (red) after the max wait, and a permanent error never queues', async () => {
  const f = fakeDeps(new Set(), []);
  f.deps.transcribeChunk = async (c) => { if (c.index === 0) throw new Error('503 UNAVAILABLE'); return { segments: [{ start: '00:20', speaker: 'A', text: 'x' }], fullText: '' }; };
  f.deps.maxQueueMs = 10 * 60_000;
  const state = createJobState({ jobId: 'j', meetingId: 'm', organizationId: 'o', uid: 'u', userName: 'U', requestedLanguage: 'en', extras: [], analyze: false, durationSec: 30 * 60 });
  const out = await runChunkJob(state, f.deps);
  assert.equal(out.status, 'failed');
  assert.equal(out.chunks[0]!.status, 'failed');
  assert.equal(out.chunks[1]!.status, 'done');
  assert.equal(out.quota, false);
});

test('the final merge waits out quota and then completes', async () => {
  const f = fakeDeps(new Set(), []);
  let n = 0;
  const real = f.deps.mergeAnalysis;
  f.deps.mergeAnalysis = async (notes, l) => { if (++n <= 2) throw new Error('429 quota exceeded'); return real(notes, l); };
  const state = createJobState({ jobId: 'j', meetingId: 'm', organizationId: 'o', uid: 'u', userName: 'U', requestedLanguage: 'en', extras: [], analyze: true, durationSec: 15 * 60 });
  const out = await runChunkJob(state, f.deps);
  assert.equal(out.status, 'completed');
  assert.equal(n, 3);
});

test('parts run strictly one at a time, in order; a queued part holds the later ones back', async () => {
  const f = fakeDeps(new Set(), []);
  const order: string[] = [];
  let inflight = 0;
  let maxInflight = 0;
  let tries = 0;
  f.deps.transcribeChunk = async (c) => {
    inflight++; maxInflight = Math.max(maxInflight, inflight);
    order.push(`start${c.index}`);
    await Promise.resolve();
    inflight--;
    if (c.index === 1 && ++tries === 1) throw new Error('429 quota');
    order.push(`ok${c.index}`);
    return { segments: [{ start: '00:20', speaker: 'A', text: `p${c.index}` }], fullText: '' };
  };
  const state = createJobState({ jobId: 'j', meetingId: 'm', organizationId: 'o', uid: 'u', userName: 'U', requestedLanguage: 'en', extras: [], analyze: false, durationSec: 40 * 60 });
  const out = await runChunkJob(state, { ...f.deps, concurrency: 3 });
  assert.equal(out.status, 'completed');
  assert.equal(maxInflight, 1);
  assert.deepEqual(order, ['start0', 'ok0', 'start1', 'start1', 'ok1', 'start2', 'ok2', 'start3', 'ok3']);
});
