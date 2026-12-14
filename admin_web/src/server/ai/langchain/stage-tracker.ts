/**
 * Live AI pipeline stage tracker with instant Pub/Sub (for SSE streaming)
 * and a bounded recent-run telemetry buffer (for Superadmin AI Telemetry).
 */

export type AiStageStatus = 'pending' | 'running' | 'done' | 'skipped' | 'failed';

export interface AiStageStep {
  id: string;
  label: string;
  status: AiStageStatus;
}

export interface AiPipelineStageState {
  pipeline: 'meeting' | 'plan';
  entityId: string;
  active: boolean;
  currentStage: string;
  /** Human-readable present-tense action (e.g. "Fact-checking action items against the transcript"). */
  headline: string;
  /** Exact context being fetched or processed right now. */
  detail: string;
  /** What the AI will do next once this step finishes. */
  nextUp: string;
  /** Optional concise reasoning/thinking cue shown inline. */
  thinking?: string;
  stages: AiStageStep[];
  model?: string;
  confidence?: number;
  verified?: boolean;
  traceId?: string;
  traceUrl?: string;
  error?: string;
  startedAt: string;
  updatedAt: string;
}

export interface AiRunTelemetryRecord {
  pipeline: 'meeting' | 'plan';
  entityId: string;
  status: 'running' | 'completed' | 'failed';
  headline: string;
  model?: string;
  confidence?: number;
  verified?: boolean;
  traceId?: string;
  traceUrl?: string;
  durationMs: number;
  error?: string;
  startedAt: string;
  updatedAt: string;
}

export const MEETING_PIPELINE_STAGES: ReadonlyArray<{ id: string; label: string }> = [
  { id: 'fetch_audio', label: 'Fetch' },
  { id: 'preflight', label: 'Check' },
  { id: 'transcribe', label: 'Transcribe' },
  { id: 'extract_insights', label: 'Analyze' },
  { id: 'verify_and_refine', label: 'Verify & Gaps' },
  { id: 'persist', label: 'Save' },
];

export const PLAN_PIPELINE_STAGES: ReadonlyArray<{ id: string; label: string }> = [
  { id: 'gather_context', label: 'Fetch' },
  { id: 'draft_sections', label: 'Draft' },
  { id: 'verify_and_refine', label: 'Verify' },
  { id: 'persist', label: 'Save' },
];

const TTL_MS = 30 * 60 * 1000;
const MAX_RECENT_RUNS = 50;

interface StoreEntry {
  state: AiPipelineStageState;
  expiresAt: number;
}

type StageListener = (state: AiPipelineStageState) => void;

const g = globalThis as unknown as {
  __brieflyAiStages?: Map<string, StoreEntry>;
  __brieflyAiStageListeners?: Map<string, Set<StageListener>>;
  __brieflyAiRecentRuns?: AiRunTelemetryRecord[];
};

const store = (g.__brieflyAiStages ??= new Map());
const listeners = (g.__brieflyAiStageListeners ??= new Map());
const recentRuns = (g.__brieflyAiRecentRuns ??= []);

function keyOf(pipeline: 'meeting' | 'plan', entityId: string): string {
  return `${pipeline}:${entityId}`;
}

function pruneExpired(nowMs: number): void {
  for (const [k, entry] of store.entries()) {
    if (entry.expiresAt <= nowMs) store.delete(k);
  }
}

function recordTelemetry(state: AiPipelineStageState): void {
  const startMs = Date.parse(state.startedAt) || Date.now();
  const endMs = Date.parse(state.updatedAt) || Date.now();
  const rec: AiRunTelemetryRecord = {
    pipeline: state.pipeline,
    entityId: state.entityId,
    status: state.error ? 'failed' : state.active ? 'running' : 'completed',
    headline: state.headline,
    model: state.model,
    confidence: state.confidence,
    verified: state.verified,
    traceId: state.traceId,
    traceUrl: state.traceUrl,
    durationMs: Math.max(0, endMs - startMs),
    error: state.error,
    startedAt: state.startedAt,
    updatedAt: state.updatedAt,
  };
  const idx = recentRuns.findIndex(
    (r) => r.pipeline === rec.pipeline && r.entityId === rec.entityId && r.startedAt === rec.startedAt,
  );
  if (idx >= 0) recentRuns[idx] = rec;
  else {
    recentRuns.unshift(rec);
    if (recentRuns.length > MAX_RECENT_RUNS) recentRuns.length = MAX_RECENT_RUNS;
  }
}

function emitState(state: AiPipelineStageState): void {
  recordTelemetry(state);
  const subs = listeners.get(keyOf(state.pipeline, state.entityId));
  if (!subs?.size) return;
  for (const fn of subs) {
    try {
      fn(state);
    } catch {
      // Listener errors must never disrupt pipeline execution.
    }
  }
}

export function subscribeStageRun(
  pipeline: 'meeting' | 'plan',
  entityId: string,
  listener: StageListener,
): () => void {
  const k = keyOf(pipeline, entityId);
  let set = listeners.get(k);
  if (!set) {
    set = new Set();
    listeners.set(k, set);
  }
  set.add(listener);
  return () => {
    set?.delete(listener);
    if (set && set.size === 0) listeners.delete(k);
  };
}

export function listRecentAiRuns(): AiRunTelemetryRecord[] {
  return [...recentRuns];
}

export function startStageRun(opts: {
  pipeline: 'meeting' | 'plan';
  entityId: string;
  headline: string;
  detail?: string;
  nextUp?: string;
  thinking?: string;
  traceId?: string;
  traceUrl?: string;
  firstStageId?: string;
  now?: string;
}): AiPipelineStageState {
  const now = opts.now ?? new Date().toISOString();
  const defs = opts.pipeline === 'meeting' ? MEETING_PIPELINE_STAGES : PLAN_PIPELINE_STAGES;
  const firstId = opts.firstStageId ?? defs[0].id;
  const stages: AiStageStep[] = defs.map((s) => ({
    id: s.id,
    label: s.label,
    status: s.id === firstId ? 'running' : 'pending',
  }));
  const state: AiPipelineStageState = {
    pipeline: opts.pipeline,
    entityId: opts.entityId,
    active: true,
    currentStage: firstId,
    headline: opts.headline,
    detail: opts.detail ?? '',
    nextUp: opts.nextUp ?? '',
    thinking: opts.thinking,
    traceId: opts.traceId,
    traceUrl: opts.traceUrl,
    stages,
    startedAt: now,
    updatedAt: now,
  };
  const nowMs = Date.now();
  pruneExpired(nowMs);
  store.set(keyOf(opts.pipeline, opts.entityId), { state, expiresAt: nowMs + TTL_MS });
  emitState(state);
  return state;
}

export function advanceStage(opts: {
  pipeline: 'meeting' | 'plan';
  entityId: string;
  stageId: string;
  headline: string;
  detail?: string;
  nextUp?: string;
  thinking?: string;
  model?: string;
  confidence?: number;
  verified?: boolean;
  traceId?: string;
  traceUrl?: string;
  skippedStageIds?: string[];
  now?: string;
}): AiPipelineStageState {
  const existing = getStageRun(opts.pipeline, opts.entityId);
  const now = opts.now ?? new Date().toISOString();
  const defs = opts.pipeline === 'meeting' ? MEETING_PIPELINE_STAGES : PLAN_PIPELINE_STAGES;
  const skipped = new Set(opts.skippedStageIds ?? []);
  const targetIdx = defs.findIndex((d) => d.id === opts.stageId);

  const stages: AiStageStep[] = defs.map((d, idx) => {
    const prev = existing?.stages.find((s) => s.id === d.id);
    if (skipped.has(d.id)) return { id: d.id, label: d.label, status: 'skipped' };
    if (d.id === opts.stageId) return { id: d.id, label: d.label, status: 'running' };
    if (targetIdx !== -1 && idx < targetIdx) {
      return { id: d.id, label: d.label, status: prev?.status === 'skipped' ? 'skipped' : 'done' };
    }
    return { id: d.id, label: d.label, status: prev?.status === 'done' ? 'done' : 'pending' };
  });

  const state: AiPipelineStageState = {
    pipeline: opts.pipeline,
    entityId: opts.entityId,
    active: true,
    currentStage: opts.stageId,
    headline: opts.headline,
    detail: opts.detail ?? '',
    nextUp: opts.nextUp ?? '',
    thinking: opts.thinking,
    stages,
    model: opts.model ?? existing?.model,
    confidence: opts.confidence ?? existing?.confidence,
    verified: opts.verified ?? existing?.verified,
    traceId: opts.traceId ?? existing?.traceId,
    traceUrl: opts.traceUrl ?? existing?.traceUrl,
    startedAt: existing?.startedAt ?? now,
    updatedAt: now,
  };
  store.set(keyOf(opts.pipeline, opts.entityId), { state, expiresAt: Date.now() + TTL_MS });
  emitState(state);
  return state;
}

export function completeStageRun(opts: {
  pipeline: 'meeting' | 'plan';
  entityId: string;
  headline?: string;
  detail?: string;
  model?: string;
  confidence?: number;
  verified?: boolean;
  now?: string;
}): AiPipelineStageState | null {
  const existing = getStageRun(opts.pipeline, opts.entityId);
  if (!existing) return null;
  const now = opts.now ?? new Date().toISOString();
  const stages: AiStageStep[] = existing.stages.map((s) => ({
    ...s,
    status: s.status === 'skipped' ? 'skipped' : 'done',
  }));
  const state: AiPipelineStageState = {
    ...existing,
    active: false,
    headline: opts.headline ?? 'Completed',
    detail: opts.detail ?? '',
    nextUp: '',
    thinking: undefined,
    stages,
    model: opts.model ?? existing.model,
    confidence: opts.confidence ?? existing.confidence,
    verified: opts.verified ?? existing.verified,
    updatedAt: now,
  };
  store.set(keyOf(opts.pipeline, opts.entityId), { state, expiresAt: Date.now() + 5 * 60 * 1000 });
  emitState(state);
  return state;
}

export function failStageRun(opts: {
  pipeline: 'meeting' | 'plan';
  entityId: string;
  error: string;
  headline?: string;
  now?: string;
}): AiPipelineStageState | null {
  const existing = getStageRun(opts.pipeline, opts.entityId);
  if (!existing) return null;
  const now = opts.now ?? new Date().toISOString();
  const stages: AiStageStep[] = existing.stages.map((s) =>
    s.id === existing.currentStage ? { ...s, status: 'failed' } : s,
  );
  const state: AiPipelineStageState = {
    ...existing,
    active: false,
    headline: opts.headline ?? 'AI processing paused due to an error',
    detail: opts.error.slice(0, 240),
    nextUp: 'Retry to resume from this stage',
    error: opts.error.slice(0, 500),
    stages,
    updatedAt: now,
  };
  store.set(keyOf(opts.pipeline, opts.entityId), { state, expiresAt: Date.now() + TTL_MS });
  emitState(state);
  return state;
}

export function getStageRun(pipeline: 'meeting' | 'plan', entityId: string): AiPipelineStageState | null {
  const entry = store.get(keyOf(pipeline, entityId));
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    store.delete(keyOf(pipeline, entityId));
    return null;
  }
  return entry.state;
}

export function clearStageRun(pipeline: 'meeting' | 'plan', entityId: string): void {
  store.delete(keyOf(pipeline, entityId));
}
