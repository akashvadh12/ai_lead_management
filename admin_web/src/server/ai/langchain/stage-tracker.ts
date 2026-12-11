/**
 * Live AI pipeline stage tracker.
 *
 * Stores human-readable, stage-by-stage narration ("what the AI is fetching,
 * what it is doing right now, and what it will do next") for both Meeting
 * Analysis and Project Plan Generation runs so Web and Flutter can poll and
 * display a compact inline stage stepper.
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
  traceId?: string;
  traceUrl?: string;
  error?: string;
  startedAt: string;
  updatedAt: string;
}

export const MEETING_PIPELINE_STAGES: ReadonlyArray<{ id: string; label: string }> = [
  { id: 'fetch_audio', label: 'Fetch' },
  { id: 'preflight', label: 'Check' },
  { id: 'transcribe', label: 'Transcribe' },
  { id: 'extract_insights', label: 'Analyze' },
  { id: 'verify_and_refine', label: 'Verify' },
  { id: 'discover_gaps', label: 'Gaps & Ideas' },
  { id: 'persist', label: 'Save' },
];

export const PLAN_PIPELINE_STAGES: ReadonlyArray<{ id: string; label: string }> = [
  { id: 'gather_context', label: 'Fetch' },
  { id: 'draft_sections', label: 'Draft' },
  { id: 'verify_and_refine', label: 'Verify' },
  { id: 'persist', label: 'Save' },
];

const TTL_MS = 30 * 60 * 1000;

interface StoreEntry {
  state: AiPipelineStageState;
  expiresAt: number;
}

const g = globalThis as unknown as { __brieflyAiStages?: Map<string, StoreEntry> };
const store = (g.__brieflyAiStages ??= new Map());

function keyOf(pipeline: 'meeting' | 'plan', entityId: string): string {
  return `${pipeline}:${entityId}`;
}

function pruneExpired(nowMs: number): void {
  for (const [k, entry] of store.entries()) {
    if (entry.expiresAt <= nowMs) store.delete(k);
  }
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
    traceId: opts.traceId ?? existing?.traceId,
    traceUrl: opts.traceUrl ?? existing?.traceUrl,
    startedAt: existing?.startedAt ?? now,
    updatedAt: now,
  };
  store.set(keyOf(opts.pipeline, opts.entityId), { state, expiresAt: Date.now() + TTL_MS });
  return state;
}

export function completeStageRun(opts: {
  pipeline: 'meeting' | 'plan';
  entityId: string;
  headline?: string;
  detail?: string;
  model?: string;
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
    stages,
    model: opts.model ?? existing.model,
    updatedAt: now,
  };
  store.set(keyOf(opts.pipeline, opts.entityId), { state, expiresAt: Date.now() + 5 * 60 * 1000 });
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
