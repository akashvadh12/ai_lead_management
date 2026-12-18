/**
 * Long-meeting job runner core. Framework-free (no Next.js / Firebase imports):
 * every side effect is injected, so the same code can later run inside the
 * Cloud Functions task queue worker.
 */
import {
  CHUNK_OVERLAP_SECONDS,
  chunkSecondsFor,
  fullTextOf,
  offsetSegments,
  planChunks,
  stitchSegments,
} from '../../lib/ai/chunking.ts';
import { QUEUE_MAX_MS, isQuotaText, isRetryLater, nextDelayMs, retryWhileLimited, waitSliced } from './ai-queue.ts';
import type { MeetingAnalysisData, TranscriptData, TranscriptSegment, VoiceAnalysisData } from '../../lib/ai/types.ts';
import { formatTranscriptFullText, normalizeTranscriptSpeakers } from '../../lib/speakers.ts';

export type ChunkStatus = 'pending' | 'queued' | 'running' | 'done' | 'failed';
export type JobStatus = 'queued' | 'transcribing' | 'analyzing' | 'completed' | 'failed';
type Lang = 'en' | 'hi' | 'hinglish';

export interface ChunkNotes {
  summary: string;
  keyPoints: string[];
  decisions: string[];
  actionItems: Array<{ task: string; owner?: string; dueDate?: string }>;
  requirements: string[];
  risks: string[];
  questions: string[];
  facts: string[];
}

export interface ChunkState {
  index: number;
  startSec: number;
  endSec: number;
  boundarySec: number;
  status: ChunkStatus;
  attempts: number;
  error?: string;
  summaryStatus: 'pending' | 'done' | 'failed';
  notes?: ChunkNotes | null;
  segmentCount?: number;
  /** Waiting for AI quota: retried automatically at this time. */
  nextAttemptAt?: string;
  queuedSince?: string;
  waits?: number;
}

export interface ChunkJobState {
  jobId: string;
  meetingId: string;
  organizationId: string;
  uid: string;
  userName: string;
  status: JobStatus;
  requestedLanguage: 'auto' | Lang;
  primaryLanguage?: Lang;
  extras: Lang[];
  analyze: boolean;
  durationSec: number;
  chunks: ChunkState[];
  analysisStatus: 'pending' | 'running' | 'done' | 'failed' | 'skipped';
  error: string;
  /** Set when the last failure was a Gemini quota / rate limit (429). */
  quota?: boolean;
  /** Earliest time a queued part / the final step is retried automatically. */
  nextAttemptAt?: string;
  createdAt: string;
  updatedAt: string;
  heartbeatAt: string;
  completedAt?: string;
}

export interface ChunkTranscript {
  segments: TranscriptSegment[];
  speakers: string[];
  voiceAnalysis?: VoiceAnalysisData;
}

export interface RunnerDeps {
  saveState: (state: ChunkJobState) => Promise<void>;
  saveChunkTranscript: (index: number, data: ChunkTranscript) => Promise<void>;
  loadChunkTranscripts: () => Promise<Map<number, ChunkTranscript>>;
  /** Language + speech detection on the first chunk (only when the meeting language is auto). */
  detectLanguage: (chunk: ChunkState) => Promise<{ hasSpeech: boolean; language: Lang }>;
  transcribeChunk: (chunk: ChunkState, language: Lang) => Promise<TranscriptData>;
  summarizeChunk: (chunk: ChunkState, text: string, language: Lang) => Promise<ChunkNotes>;
  mergeAnalysis: (notes: Array<{ index: number; startSec: number; endSec: number; notes: ChunkNotes }>, language: Lang) => Promise<MeetingAnalysisData>;
  finalize: (payload: { primaryLanguage: Lang; transcript: TranscriptData; analysis: MeetingAnalysisData | null; state: ChunkJobState }) => Promise<void>;
  onChange?: (state: ChunkJobState) => void | Promise<void>;
  concurrency?: number;
  maxAttempts?: number;
  sleep?: (ms: number) => Promise<void>;
  now?: () => string;
  nowMs?: () => number;
  /** True once when the user pressed "retry now" while parts are queued. */
  wakeRequested?: () => boolean;
  maxQueueMs?: number;
}

export function createJobState(opts: {
  jobId: string;
  meetingId: string;
  organizationId: string;
  uid: string;
  userName: string;
  requestedLanguage: 'auto' | Lang;
  extras: Lang[];
  analyze: boolean;
  durationSec: number;
  now?: string;
}): ChunkJobState {
  const now = opts.now ?? new Date().toISOString();
  return {
    jobId: opts.jobId,
    meetingId: opts.meetingId,
    organizationId: opts.organizationId,
    uid: opts.uid,
    userName: opts.userName,
    status: 'queued',
    requestedLanguage: opts.requestedLanguage,
    extras: opts.extras,
    analyze: opts.analyze,
    durationSec: opts.durationSec,
    chunks: planChunks(opts.durationSec, { chunkSec: chunkSecondsFor(opts.requestedLanguage) }).map((c) => ({ ...c, status: 'pending', attempts: 0, summaryStatus: 'pending', notes: null })),
    analysisStatus: opts.analyze ? 'pending' : 'skipped',
    error: '',
    createdAt: now,
    updatedAt: now,
    heartbeatAt: now,
  };
}

export function isJobActive(state: Pick<ChunkJobState, 'status'> | null | undefined): boolean {
  return !!state && (state.status === 'queued' || state.status === 'transcribing' || state.status === 'analyzing');
}

/** Resets failed / interrupted parts so a retry (or resume) only redoes those. */
export function prepareForRetry(state: ChunkJobState): ChunkJobState {
  return {
    ...state,
    status: 'queued',
    error: '',
    quota: false,
    nextAttemptAt: undefined,
    chunks: state.chunks.map((c) => ({
      ...c,
      status: c.status === 'done' ? 'done' : 'pending',
      attempts: c.status === 'done' ? c.attempts : 0,
      error: c.status === 'done' ? c.error : undefined,
      nextAttemptAt: undefined,
      queuedSince: undefined,
      waits: 0,
      summaryStatus: c.summaryStatus === 'done' ? 'done' : 'pending',
    })),
    analysisStatus: state.analyze ? (state.analysisStatus === 'done' ? 'done' : 'pending') : 'skipped',
  };
}

export function stitchChunks(
  chunks: ReadonlyArray<Pick<ChunkState, 'index' | 'boundarySec'>>,
  transcripts: Map<number, ChunkTranscript>,
): TranscriptSegment[] {
  let out: TranscriptSegment[] = [];
  for (const c of [...chunks].sort((a, b) => a.index - b.index)) {
    const t = transcripts.get(c.index);
    if (!t) continue;
    out = c.index === 0 || !out.length ? [...out, ...t.segments] : stitchSegments(out, t.segments, c.boundarySec, CHUNK_OVERLAP_SECONDS);
  }
  return out;
}

export function isQuotaMessage(text: string | undefined): boolean {
  return isQuotaText(text);
}

function msg(err: unknown): string {
  return (err instanceof Error ? err.message : String(err)).slice(0, 500);
}

export async function runChunkJob(initial: ChunkJobState, deps: RunnerDeps): Promise<ChunkJobState> {
  const concurrency = 1; // parts are processed strictly one after another, in order
  const maxAttempts = deps.maxAttempts ?? 3;
  const sleep = deps.sleep ?? ((ms: number) => new Promise((r) => setTimeout(r, ms)));
  const now = deps.now ?? (() => new Date().toISOString());
  const state: ChunkJobState = {
    ...initial,
    chunks: initial.chunks.map((c) => ({ ...c, status: c.status === 'running' ? 'pending' : c.status })),
  };

  let chain: Promise<void> = Promise.resolve();
  const persist = () => {
    state.updatedAt = now();
    state.heartbeatAt = state.updatedAt;
    const snapshot = structuredClone(state);
    chain = chain.then(() => deps.saveState(snapshot)).catch(() => undefined);
    void deps.onChange?.(snapshot);
    return chain;
  };

  state.status = 'transcribing';
  await persist();

  if (!state.primaryLanguage) {
    if (state.requestedLanguage === 'auto') {
      try {
        const det = await deps.detectLanguage(state.chunks[0]!);
        state.primaryLanguage = det.language;
        // Hindi / Hinglish need shorter parts; re-plan while nothing has run yet.
        const wanted = chunkSecondsFor(det.language);
        if (wanted !== chunkSecondsFor('auto') && state.chunks.every((c) => c.status === 'pending' && c.attempts === 0)) {
          state.chunks = planChunks(state.durationSec, { chunkSec: wanted }).map((c) => ({
            ...c, status: 'pending', attempts: 0, summaryStatus: 'pending', notes: null,
          }));
        }
      } catch {
        state.primaryLanguage = 'en';
      }
    } else {
      state.primaryLanguage = state.requestedLanguage;
    }
    await persist();
  }
  const language = state.primaryLanguage!;

  const clock = deps.nowMs ?? Date.now;
  const maxQueueMs = deps.maxQueueMs ?? QUEUE_MAX_MS;
  const waitDeps = { sleep, clock, wake: deps.wakeRequested, tick: () => persist() };
  /** Job-level view of the queue: earliest retry time and the "AI limit reached" banner. */
  const syncQueueMeta = () => {
    const waiting = state.chunks.filter((c) => c.status === 'queued' && c.nextAttemptAt);
    const times = waiting.map((c) => c.nextAttemptAt!).sort();
    if (times.length) {
      state.nextAttemptAt = times[0];
      state.quota = true;
    } else if (state.status !== 'analyzing' || !state.nextAttemptAt) {
      state.nextAttemptAt = undefined;
      if (state.status === 'transcribing') state.quota = false;
    }
  };

  const doSummary = async (chunk: ChunkState, segments: TranscriptSegment[]) => {
    if (!state.analyze || chunk.summaryStatus === 'done') return;
    if (!segments.length) {
      chunk.summaryStatus = 'done';
      chunk.notes = { summary: '', keyPoints: [], decisions: [], actionItems: [], requirements: [], risks: [], questions: [], facts: [] };
      return;
    }
    for (let a = 1; a <= 2; a++) {
      try {
        // Notes are optional (the merge falls back to the transcript), so only wait ~5 min for quota.
        chunk.notes = await retryWhileLimited(() => deps.summarizeChunk(chunk, fullTextOf(segments), language), { ...waitDeps, maxMs: 5 * 60_000 });
        chunk.summaryStatus = 'done';
        return;
      } catch {
        if (a < 2) await sleep(1500);
      }
    }
    chunk.summaryStatus = 'failed';
  };

  // Chunks already transcribed but missing a summary (e.g. after a retry).
  const needSummary = state.chunks.filter((c) => c.status === 'done' && state.analyze && c.summaryStatus !== 'done');
  if (needSummary.length) {
    const existing = await deps.loadChunkTranscripts();
    for (const c of needSummary) await doSummary(c, existing.get(c.index)?.segments ?? []);
    await persist();
  }

  // Parts are a queue. A part that hits quota / overload (after every key, model and provider)
  // goes back with status "queued" and a retry time; it only turns red on a permanent error or
  // after ~6 h. While limited, parts run one at a time.
  const queue = state.chunks.filter((c) => c.status !== 'done');
  let active = 0;
  const hardFails = new Map<number, number>();
  const isReady = (c: ChunkState) => !c.nextAttemptAt || Date.parse(c.nextAttemptAt) <= clock();
  const worker = async () => {
    for (;;) {
      if (!queue.length) return;
      if (deps.wakeRequested?.() && queue.some((c) => c.nextAttemptAt)) {
        for (const c of queue) { c.nextAttemptAt = undefined; if (c.status === 'queued') c.status = 'pending'; }
        syncQueueMeta();
        await persist();
      }
      // Strict order: always the lowest-numbered part that is not done; later parts wait behind it,
      // including while it sits in the quota queue. One part at a time.
      queue.sort((a, b) => a.index - b.index);
      const idx = active > 0 ? -1 : isReady(queue[0]!) ? 0 : -1;
      if (idx < 0) {
        const head = queue[0]!;
        const next = head.nextAttemptAt ? Date.parse(head.nextAttemptAt) : clock() + 2000;
        await waitSliced(Math.min(2000, Math.max(250, next - clock())), waitDeps);
        continue;
      }
      const chunk = queue.splice(idx, 1)[0]!;
      active++;
      try {
        chunk.status = 'running';
        chunk.nextAttemptAt = undefined;
        chunk.attempts += 1;
        syncQueueMeta();
        await persist();
        let segments: TranscriptSegment[] | null = null;
        try {
          const tx = await deps.transcribeChunk(chunk, language);
          const abs = offsetSegments(tx.segments ?? [], chunk.startSec, state.durationSec);
          await deps.saveChunkTranscript(chunk.index, {
            segments: abs,
            speakers: tx.speakers ?? [],
            ...(tx.voiceAnalysis ? { voiceAnalysis: tx.voiceAnalysis } : {}),
          });
          segments = abs;
        } catch (err) {
          chunk.error = msg(err);
          if (isRetryLater(chunk.error)) {
            const since = chunk.queuedSince ? Date.parse(chunk.queuedSince) : clock();
            if (clock() - since > maxQueueMs) {
              chunk.status = 'failed';
            } else {
              chunk.queuedSince ??= new Date(clock()).toISOString();
              const delay = nextDelayMs(chunk.waits ?? 0, chunk.error);
              chunk.waits = (chunk.waits ?? 0) + 1;
              chunk.status = 'queued';
              chunk.nextAttemptAt = new Date(clock() + delay).toISOString();
              queue.push(chunk);
            }
          } else {
            const n = (hardFails.get(chunk.index) ?? 0) + 1;
            hardFails.set(chunk.index, n);
            if (n >= maxAttempts) {
              chunk.status = 'failed';
            } else {
              chunk.status = 'pending';
              chunk.nextAttemptAt = new Date(clock() + Math.min(30_000, 5000 * 2 ** (n - 1))).toISOString();
              queue.push(chunk);
            }
          }
        }
        if (segments) {
          chunk.status = 'done';
          chunk.error = undefined;
          chunk.queuedSince = undefined;
          chunk.segmentCount = segments.length;
        }
        syncQueueMeta();
        await persist();
        if (segments) {
          await doSummary(chunk, segments);
          await persist();
        }
      } finally {
        active--;
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, Math.max(1, queue.length)) }, worker));
  state.nextAttemptAt = undefined;

  const failed = state.chunks.filter((c) => c.status === 'failed');
  if (failed.length) {
    state.status = 'failed';
    state.quota = failed.some((c) => isQuotaMessage(c.error));
    state.error = state.quota
      ? `AI quota reached: ${failed.length} of ${state.chunks.length} parts are waiting. Retry later to finish only those parts.`
      : `${failed.length} of ${state.chunks.length} parts could not be transcribed. Retry to redo only those parts.`;
    await persist();
    return state;
  }

  state.status = 'analyzing';
  if (state.analyze) state.analysisStatus = 'running';
  await persist();
  try {
    // Every part must be readable back before stitching; a silently missing part would drop minutes of the meeting.
    let transcripts = await deps.loadChunkTranscripts();
    for (let a = 1; a <= 3 && state.chunks.some((c) => !transcripts.has(c.index)); a++) {
      await sleep(2000 * a);
      transcripts = await deps.loadChunkTranscripts();
    }
    const missing = state.chunks.filter((c) => !transcripts.has(c.index)).map((c) => c.index + 1);
    if (missing.length) throw new Error(`could not read the saved transcript of part ${missing.join(', ')}. Retry to redo them`);
    const segments = stitchChunks(state.chunks, transcripts);
    const speakers = Array.from(new Set([...transcripts.values()].flatMap((t) => t.speakers ?? [])));
    const normalized = normalizeTranscriptSpeakers({ segments, speakers });
    const transcript: TranscriptData = {
      language,
      speakers: normalized.speakers,
      segments: normalized.segments,
      fullText: formatTranscriptFullText(normalized.segments, normalized.speakerMap) || 'No speech detected.',
      speakerMap: normalized.speakerMap,
      ...(transcripts.get(0)?.voiceAnalysis ? { voiceAnalysis: transcripts.get(0)!.voiceAnalysis } : {}),
    };
    let analysis: MeetingAnalysisData | null = null;
    if (state.analyze) {
      const notes = state.chunks.map((c) => ({
        index: c.index,
        startSec: c.startSec,
        endSec: c.endSec,
        notes:
          c.notes ??
          ({
            summary: fullTextOf(transcripts.get(c.index)?.segments ?? []).slice(0, 4000),
            keyPoints: [], decisions: [], actionItems: [], requirements: [], risks: [], questions: [], facts: [],
          } as ChunkNotes),
      }));
      analysis = await retryWhileLimited(() => deps.mergeAnalysis(notes, language), {
        ...waitDeps,
        maxMs: maxQueueMs,
        onWait: async (w) => {
          state.quota = true;
          state.nextAttemptAt = w.nextAt;
          state.error = '';
          await persist();
        },
        onResume: async () => {
          state.nextAttemptAt = undefined;
          await persist();
        },
      });
      state.quota = false;
      state.nextAttemptAt = undefined;
    }
    await deps.finalize({ primaryLanguage: language, transcript, analysis, state: structuredClone(state) });
    state.status = 'completed';
    if (state.analyze) state.analysisStatus = 'done';
    state.completedAt = now();
    await persist();
  } catch (err) {
    state.status = 'failed';
    if (state.analyze) state.analysisStatus = 'failed';
    state.quota = isQuotaMessage(msg(err));
    state.error = state.quota
      ? 'AI quota reached: all parts are transcribed, only the final summary is left. Retry later.'
      : `All parts are transcribed, but the final step failed: ${msg(err)}`;
    await persist();
  }
  return state;
}
