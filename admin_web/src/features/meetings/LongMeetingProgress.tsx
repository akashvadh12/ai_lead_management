'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { RefreshCw, Sparkles } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { apiGet, apiPost } from '@/lib/api/client';

export interface LongMeetingProgressData {
  job: null | {
    jobId: string;
    status: 'queued' | 'transcribing' | 'analyzing' | 'completed' | 'failed';
    active: boolean;
    total: number;
    done: number;
    failed: number;
    durationSec: number;
    analysisStatus: string;
    error: string;
    quota?: boolean;
    label: string;
  };
  parts?: Array<{ index: number; startSec: number; endSec: number; status: 'pending' | 'running' | 'done' | 'failed'; error: string }>;
  segments?: Array<{ start: string; speaker: string; text: string }>;
  keyPoints?: string[];
  decisions?: string[];
}

function mmss(sec: number) {
  const s = Math.round(sec);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const pad = (n: number) => String(n).padStart(2, '0');
  return h ? `${h}:${pad(m)}:${pad(s % 60)}` : `${m}:${pad(s % 60)}`;
}

/**
 * Streams text word-by-word with a fade-in + blur-to-sharp effect, similar to
 * live AI generation. Because each item keeps a stable React key across polls,
 * already-revealed chunks stay crisp while only newly arrived chunks animate in.
 */
function AiRevealText({ text, baseDelayMs = 0 }: { text: string; baseDelayMs?: number }) {
  const words = text.split(/\s+/).filter(Boolean);
  return (
    <>
      {words.map((word, idx) => {
        const delayMs = baseDelayMs + Math.min(idx * 26, 780);
        return (
          <span
            key={idx}
            className="ai-word-reveal mr-[0.28em]"
            style={{ animationDelay: `${delayMs}ms` }}
          >
            {word}
          </span>
        );
      })}
    </>
  );
}

/**
 * Live view of a long meeting being processed in parts: progress bar,
 * completed chunks streaming in word-by-word with fade-in + blur, and a
 * live processing animation below while remaining parts are still running.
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
  const base = `/organizations/${orgId}/meetings/${meetingId}/progress`;

  const load = useCallback(async () => {
    try {
      const next = await apiGet<LongMeetingProgressData>(base, { fresh: true });
      setData(next);
      if (next.job?.active) wasActive.current = true;
      else if (wasActive.current && next.job) {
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
      if (!stop && next?.job?.active) timer = window.setTimeout(tick, 2500);
    };
    void tick();
    return () => {
      stop = true;
      if (timer) window.clearTimeout(timer);
    };
  }, [relevant, load, status]);

  const job = data?.job;
  if (!relevant || !job || job.status === 'completed') return null;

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
          {job.status === 'failed' ? (job.quota ? 'AI quota reached' : 'Needs retry') : 'Live · in progress'}
        </Badge>
      </div>

      <div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--border-subtle)]">
          <div
            className={`h-full rounded-full transition-all duration-500 ${job.status === 'failed' ? 'bg-[#d42a4f]' : 'bg-[#3b82f6]'}`}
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
                  : p.status === 'running'
                    ? 'animate-pulse bg-sky-50 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300'
                    : 'bg-[var(--border-subtle)] text-[var(--text-muted)]'
            }`}
          >
            Part {p.index + 1} · {mmss(p.startSec)}
          </span>
        ))}
      </div>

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
        <div className="space-y-1.5">
          <div className="text-[12px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
            Key points so far
          </div>
          <ul className="list-disc space-y-1 pl-5 text-[13px] leading-relaxed">
            {data.keyPoints.slice(0, 12).map((k, i) => (
              <li key={`kp-${i}`}>
                <AiRevealText text={k} baseDelayMs={(i % 4) * 90} />
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {data?.decisions?.length ? (
        <div className="space-y-1.5">
          <div className="text-[12px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
            Decisions so far
          </div>
          <ul className="list-disc space-y-1 pl-5 text-[13px] leading-relaxed">
            {data.decisions.slice(0, 8).map((d, i) => (
              <li key={`dec-${i}`}>
                <AiRevealText text={d} baseDelayMs={(i % 4) * 90} />
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {data?.segments?.length ? (
        <div className="space-y-1.5">
          <div className="text-[12px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
            Transcript so far ({data.segments.length} lines)
          </div>
          <div className="max-h-80 space-y-2 overflow-y-auto pr-1 text-[13px] leading-relaxed">
            {data.segments.map((s, i) => (
              <div key={`seg-${i}`}>
                <span className="mr-2 font-mono text-[11px] text-[var(--text-muted)]">{s.start}</span>
                <span className="mr-1 font-medium">{s.speaker}:</span>
                <AiRevealText text={s.text} baseDelayMs={(i % 3) * 60} />
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {job.active && job.status !== 'failed' ? (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-3 rounded-xl border border-[#2563eb]/20 bg-[#eff6ff]/70 px-3.5 py-2.5 text-xs text-[#1e3a8a] dark:border-[#3b82f6]/25 dark:bg-[#172554]/40 dark:text-[#bfdbfe]"
        >
          <Sparkles className="h-4 w-4 shrink-0 animate-pulse text-[#2563eb] dark:text-[#60a5fa]" />
          <div className="min-w-0 flex-1">
            <div className="font-semibold">
              {job.status === 'analyzing'
                ? 'Generating final report…'
                : 'Processing other data…'}
            </div>
            <div className="text-[11px] opacity-85">
              Please wait while we are processing the remaining data. New sections will appear automatically as each part finishes.
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1" aria-hidden="true">
            <span className="ai-processing-dot h-1.5 w-1.5 rounded-full bg-[#2563eb] dark:bg-[#60a5fa]" style={{ animationDelay: '0ms' }} />
            <span className="ai-processing-dot h-1.5 w-1.5 rounded-full bg-[#2563eb] dark:bg-[#60a5fa]" style={{ animationDelay: '180ms' }} />
            <span className="ai-processing-dot h-1.5 w-1.5 rounded-full bg-[#2563eb] dark:bg-[#60a5fa]" style={{ animationDelay: '360ms' }} />
          </div>
        </div>
      ) : null}
    </div>
  );
}
