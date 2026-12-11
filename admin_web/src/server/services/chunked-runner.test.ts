import assert from 'node:assert/strict';
import test from 'node:test';
import { createJobState, prepareForRetry, runChunkJob, type ChunkTranscript, type RunnerDeps } from './chunked-runner.ts';

function fakeDeps(failIndexes: Set<number>, calls: number[]) {
  const store = new Map<number, ChunkTranscript>();
  const saved: string[] = [];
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
    sleep: async () => undefined,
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

test('quota errors wait longer between attempts than other errors', async () => {
  const waits: number[] = [];
  const f = fakeDeps(new Set(), []);
  f.deps.sleep = async (ms) => void waits.push(ms);
  f.deps.maxAttempts = 3;
  f.deps.transcribeChunk = async () => { throw new Error('429 RESOURCE_EXHAUSTED quota'); };
  const state = createJobState({ jobId: 'j', meetingId: 'm', organizationId: 'o', uid: 'u', userName: 'U', requestedLanguage: 'en', extras: [], analyze: false, durationSec: 15 * 60 });
  const out = await runChunkJob(state, f.deps);
  assert.equal(out.status, 'failed');
  assert.equal(out.quota, true);
  assert.deepEqual(waits.slice(0, 2), [20_000, 40_000]);
});
