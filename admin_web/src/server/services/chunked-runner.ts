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
import type { MeetingAnalysisData, TranscriptData, TranscriptSegment, VoiceAnalysisData } from '../../lib/ai/types.ts';

export type ChunkStatus = 'pending' | 'running' | 'done' | 'failed';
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
    chunks: state.chunks.map((c) => ({
      ...c,
      status: c.status === 'done' ? 'done' : 'pending',
      attempts: c.status === 'done' ? c.attempts : 0,
      error: c.status === 'done' ? c.error : undefined,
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
  return /quota|429|rate.?limit|RESOURCE_EXHAUSTED/i.test(text ?? '');
}

function msg(err: unknown): string {
  return (err instanceof Error ? err.message : String(err)).slice(0, 500);
}

export async function runChunkJob(initial: ChunkJobState, deps: RunnerDeps): Promise<ChunkJobState> {
  const concurrency = deps.concurrency ?? 3;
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

  const doSummary = async (chunk: ChunkState, segments: TranscriptSegment[]) => {
    if (!state.analyze || chunk.summaryStatus === 'done') return;
    if (!segments.length) {
      chunk.summaryStatus = 'done';
      chunk.notes = { summary: '', keyPoints: [], decisions: [], actionItems: [], requirements: [], risks: [], questions: [], facts: [] };
      return;
    }
    for (let a = 1; a <= 2; a++) {
      try {
        chunk.notes = await deps.summarizeChunk(chunk, fullTextOf(segments), language);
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

  const queue = state.chunks.filter((c) => c.status !== 'done');
  const worker = async () => {
    for (;;) {
      const chunk = queue.shift();
      if (!chunk) return;
      chunk.status = 'running';
      chunk.error = undefined;
      await persist();
      let segments: TranscriptSegment[] | null = null;
      while (chunk.attempts < maxAttempts && !segments) {
        chunk.attempts += 1;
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
          if (chunk.attempts < maxAttempts) {
            // Rate-limit windows are about a minute: wait longer after a quota error than after a glitch.
            await sleep(isQuotaMessage(chunk.error) ? Math.min(60_000, 20_000 * chunk.attempts) : Math.min(30_000, 5000 * 2 ** (chunk.attempts - 1)));
          }
        }
      }
      if (!segments) {
        chunk.status = 'failed';
        await persist();
        continue;
      }
      chunk.status = 'done';
      chunk.error = undefined;
      chunk.segmentCount = segments.length;
      await persist();
      await doSummary(chunk, segments);
      await persist();
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, Math.max(1, queue.length)) }, worker));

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
    const transcript: TranscriptData = {
      language,
      speakers,
      segments,
      fullText: fullTextOf(segments) || 'No speech detected.',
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
      analysis = await deps.mergeAnalysis(notes, language);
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
