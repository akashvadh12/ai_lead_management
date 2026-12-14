'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { AiStageStepper, type AiStageView } from '@/components/ai/AiStageStepper';
import { useAiStageStream } from '@/lib/ai/useAiStageStream';
import { apiGet, apiPost } from '@/lib/api/client';
import { Countdown, QUEUE_AMBER_CHIP, QUEUE_BANNER_TEXT } from './QueueCountdown';

export interface LongMeetingProgressData {
  job: null | {
    jobId: string;
    status: 'queued' | 'transcribing' | 'analyzing' | 'completed' | 'failed';
    active: boolean;
    total: number;
    done: number;
    failed: number;
    queued?: number;
    nextAttemptAt?: string | null;
    durationSec: number;
    analysisStatus: string;
    error: string;
    quota?: boolean;
    label: string;
  };
  parts?: Array<{ index: number; startSec: number; endSec: number; status: 'pending' | 'queued' | 'running' | 'done' | 'failed'; nextAttemptAt?: string | null; error: string }>;
  segments?: Array<{ start: string; speaker: string; text: string }>;
  keyPoints?: string[];
  decisions?: string[];
  aiStage?: AiStageView | null;
}

function mmss(sec: number) {
  const s = Math.round(sec);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const pad = (n: number) => String(n).padStart(2, '0');
  return h ? `${h}:${pad(m)}:${pad(s % 60)}` : `${m}:${pad(s % 60)}`;
}

/**
 * Streams text in natural 2-word reading beats with an optical fade-in + blur
 * focus curve (`cubic-bezier(0.16, 1, 0.3, 1)`). Uses `inline` spans so line
 * wrapping and punctuation stay completely natural, and stable parent keys so
 * already-revealed items never re-animate on subsequent polls.
 */
function AiStreamText({ text, baseDelayMs = 0 }: { text: string; baseDelayMs?: number }) {
  const phrases = useMemo(() => {
    const words = text.trim().split(/\s+/).filter(Boolean);
    const groups: string[] = [];
    for (let i = 0; i < words.length; i += 2) {
      groups.push(words.slice(i, i + 2).join(' '));
    }
    return groups;
  }, [text]);

  return (
    <>
      {phrases.map((phrase, idx) => {
        const delayMs = baseDelayMs + Math.min(idx * 48, 860);
        return (
          <span
            key={idx}
            className="ai-stream-chunk"
            style={{ animationDelay: `${delayMs}ms` }}
          >
            {idx > 0 ? ' ' : ''}
            {phrase}
          </span>
        );
      })}
    </>
  );
}

/**
 * Live view of a long meeting being processed in parts: progress bar,
 * completed chunks streaming in sequentially with optical fade-in + blur,
 * and a sleek live processing shimmer below while remaining parts run.
 * Renders nothing when the meeting has no chunked job (short meetings).
 */
export function LongMeetingProgress({
  orgId,
  meetingId,
  status,
  onFinished,
}: {
  orgId: string;
  meetingId: string;
  /** Meeting status; the panel only looks for a job while processing or after a failure. */
  status: string;
  onFinished?: () => void;
}) {
  const [data, setData] = useState<LongMeetingProgressData | null>(null);
  const [retrying, setRetrying] = useState(false);
  const finishedRef = useRef(onFinished);
  useEffect(() => {
    finishedRef.current = onFinished;
  }, [onFinished]);
  const wasActive = useRef(false);
  const relevant = ['transcribing', 'analyzing', 'queued', 'processing', 'failed'].includes(status);
  const streamedStage = useAiStageStream({
    orgId,
    pipeline: 'meeting',
    entityId: meetingId,
    enabled: relevant,
  });
  const base = `/organizations/${orgId}/meetings/${meetingId}/progress`;

  const load = useCallback(async () => {
    try {
      const next = await apiGet<LongMeetingProgressData>(base, { fresh: true });
      setData(next);
      const active = Boolean(next.job?.active || next.aiStage?.active);
      if (active) wasActive.current = true;
      else if (wasActive.current && (next.job || next.aiStage)) {
        wasActive.current = false;
        finishedRef.current?.();
      }
      return next;
    } catch {
      return null;
    }
  }, [base]);

  useEffect(() => {
    if (!relevant) return;
    let stop = false;
    let timer: number | undefined;
    const tick = async () => {
      const next = await load();
      const stillActive = Boolean(next?.job?.active || next?.aiStage?.active);
      if (!stop && (stillActive || relevant)) timer = window.setTimeout(tick, stillActive ? 1800 : 2500);
    };
    void tick();
    return () => {
      stop = true;
      if (timer) window.clearTimeout(timer);
    };
  }, [relevant, load, status]);

  const job = data?.job;
  const aiStage = streamedStage ?? data?.aiStage;
  if (!relevant) return null;
  if (!job || job.status === 'completed') {
    if (!aiStage) return null;
    return <AiStageStepper stage={aiStage} />;
  }

  const queued = job.active && (job.queued ?? 0) > 0;
  const pct = job.total ? Math.round(((job.done + (job.status === 'analyzing' ? 0.5 : 0)) / (job.total + 0.5)) * 100) : 0;

  async function retry() {
    setRetrying(true);
    try {
      await apiPost(`${base}/retry`, {});
      wasActive.current = true;
      await load();
      const poll = async () => {
        const next = await load();
        if (next?.job?.active) window.setTimeout(poll, 2500);
      };
      window.setTimeout(poll, 2500);
    } finally {
      setRetrying(false);
    }
  }

  return (
    <div className="space-y-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-[13px] font-semibold text-[var(--text-strong,inherit)]">
          Long meeting · {mmss(job.durationSec)} · {job.total} parts
        </div>
        <Badge tone={job.status === 'failed' ? 'danger' : 'warning'}>
          {job.status === 'failed' ? (job.quota ? 'AI quota reached' : 'Needs retry') : queued ? 'Queued · AI limit' : 'Live · in progress'}
        </Badge>
      </div>

      <div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--border-subtle)]">
          <div
            className={`h-full rounded-full transition-all duration-500 ease-out ${job.status === 'failed' ? 'bg-[#d42a4f]' : queued ? 'bg-amber-500' : 'bg-[#2563eb]'}`}
            style={{ width: `${Math.max(4, pct)}%` }}
          />
        </div>
        <div className="mt-1.5 text-[12px] text-[var(--text-muted)]">
          {job.label} · {job.done}/{job.total} parts transcribed
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {(data?.parts ?? []).map((p) => (
          <span
            key={p.index}
            title={p.error || `${mmss(p.startSec)}–${mmss(p.endSec)}`}
            className={`rounded-md px-2 py-0.5 text-[11px] transition-colors ${
              p.status === 'done'
                ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                : p.status === 'failed'
                  ? 'bg-[#fde3e8] text-[#8d142f] dark:bg-[#4f1625] dark:text-[#f89dad]'
                  : p.status === 'queued'
                    ? QUEUE_AMBER_CHIP
                  : p.status === 'running'
                    ? 'bg-sky-50 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300'
                    : 'bg-[var(--border-subtle)] text-[var(--text-muted)]'
            }`}
          >
            Part {p.index + 1} · {mmss(p.startSec)}
            {p.status === 'queued' ? (
              <>
                {' '}· Queued · retrying in <Countdown at={p.nextAttemptAt} />
              </>
            ) : null}
          </span>
        ))}
      </div>

      {queued ? (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-amber-300/50 bg-amber-50/70 px-3.5 py-2.5 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-950/30 dark:text-amber-200">
          <span className="min-w-0 flex-1 font-medium">{QUEUE_BANNER_TEXT}</span>
          <Button size="sm" variant="outline" disabled={retrying} onClick={() => void retry()}>
            <RefreshCw className="mr-1 h-3.5 w-3.5" /> Retry now
          </Button>
        </div>
      ) : null}

      {job.status === 'failed' ? (
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-[12px] text-[#8d142f] dark:text-[#f89dad]">{job.error}</span>
          <Button size="sm" disabled={retrying} onClick={() => void retry()}>
            <RefreshCw className="mr-1 h-3.5 w-3.5" />{' '}
            {retrying
              ? 'Retrying…'
              : job.failed
                ? `Retry ${job.failed} failed part${job.failed > 1 ? 's' : ''}`
                : 'Retry final step'}
          </Button>
        </div>
      ) : null}

      {data?.keyPoints?.length ? (
        <div className="ai-section-in space-y-2">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Key points so far
          </div>
          <ul className="list-disc space-y-1.5 pl-5 text-[13px] leading-relaxed">
            {data.keyPoints.slice(0, 12).map((k, i) => (
              <li key={`kp-${i}`}>
                <AiStreamText text={k} baseDelayMs={Math.min(i * 190, 1300)} />
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {data?.decisions?.length ? (
        <div className="ai-section-in space-y-2">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Decisions so far
          </div>
          <ul className="list-disc space-y-1.5 pl-5 text-[13px] leading-relaxed">
            {data.decisions.slice(0, 8).map((d, i) => (
              <li key={`dec-${i}`}>
                <AiStreamText text={d} baseDelayMs={Math.min(i * 190, 1100)} />
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {data?.segments?.length ? (
        <div className="ai-section-in space-y-2">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Transcript so far ({data.segments.length} lines)
          </div>
          <div className="max-h-80 space-y-2.5 overflow-y-auto pr-1 text-[13px] leading-relaxed">
            {data.segments.map((s, i) => (
              <div key={`seg-${i}`}>
                <span className="mr-2 font-mono text-[11px] tabular-nums text-[var(--text-muted)]">{s.start}</span>
                <span className="mr-1.5 font-medium">{s.speaker}:</span>
                <AiStreamText text={s.text} baseDelayMs={Math.min((i % 5) * 160, 800)} />
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {job.active && job.status !== 'failed' ? (
        <div
          role="status"
          aria-live="polite"
          className="relative overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3.5 py-3"
        >
          {/* Thin top shimmer track */}
          <div className="pointer-events-none absolute inset-x-0 top-0 h-[2px] overflow-hidden bg-[var(--border-subtle)]">
            <div className="ai-shimmer-bar h-full w-1/2 bg-gradient-to-r from-transparent via-[#2563eb] to-transparent dark:via-[#60a5fa]" />
          </div>
          <div className="flex items-center gap-3">
            <span className="relative flex h-2.5 w-2.5 shrink-0">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#2563eb]/60 dark:bg-[#60a5fa]/60" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[#2563eb] dark:bg-[#60a5fa]" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-[var(--text-primary)]">
                {job.status === 'analyzing'
                  ? 'Synthesizing final report…'
                  : `Processing other data (${job.done}/${job.total} parts ready)…`}
              </div>
              <div className="text-[11px] text-[var(--text-muted)]">
                Please wait while we process the remaining data. Completed sections stream in automatically.
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
