'use client';

import { RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { AiStageStepper, type AiStageView } from '@/components/ai/AiStageStepper';
import { useAiStageStream } from '@/lib/ai/useAiStageStream';
import { apiGet, apiPost } from '@/lib/api/client';
import { Countdown, QUEUE_AMBER_CHIP } from '@/features/meetings/QueueCountdown';

interface PlanJobView {
  status: 'queued' | 'running' | 'completed' | 'failed';
  active: boolean;
  total: number;
  done: number;
  failed: number;
  queued?: number;
  nextAttemptAt?: string | null;
  quota: boolean;
  error: string;
  label: string;
  sections: Array<{ id: string; label: string; status: 'pending' | 'queued' | 'running' | 'done' | 'failed'; nextAttemptAt?: string | null; error: string }>;
}

/**
 * Live progress of a plan being written section by section. The plan itself
 * (shown by PlanView below) fills in as each section lands; this card shows the
 * Draft badge, the section checklist and a retry for failed sections.
 * Renders nothing for finished or older plans.
 */
export function PlanProgress({
  orgId,
  projectId,
  planId,
  onSectionDone,
}: {
  orgId: string;
  projectId: string;
  planId: string;
  /** Called when more sections have finished (or the job ended) so the plan can be re-fetched. */
  onSectionDone: () => void;
}) {
  const [job, setJob] = useState<PlanJobView | null>(null);
  const [aiStage, setAiStage] = useState<AiStageView | null>(null);
  const streamedStage = useAiStageStream({
    orgId,
    pipeline: 'plan',
    entityId: planId,
    enabled: Boolean(job?.active || aiStage?.active),
  });
  const liveStage = streamedStage ?? aiStage;
  const [retrying, setRetrying] = useState(false);
  const doneRef = useRef(-1);
  const cbRef = useRef(onSectionDone);
  useEffect(() => {
    cbRef.current = onSectionDone;
  }, [onSectionDone]);
  const base = `/organizations/${orgId}/projects/${projectId}/plans/${planId}/progress`;

  const load = useCallback(async (): Promise<PlanJobView | null> => {
    try {
      const res = await apiGet<{ job: PlanJobView | null; aiStage?: AiStageView | null }>(base, { fresh: true });
      const next = res.job;
      setJob(next);
      setAiStage(res.aiStage ?? null);
      if (next) {
        const marker = next.done * 10 + (next.active ? 0 : 1);
        if (doneRef.current !== -1 && marker !== doneRef.current) cbRef.current();
        doneRef.current = marker;
      }
      return next;
    } catch {
      return null;
    }
  }, [base]);

  useEffect(() => {
    doneRef.current = -1;
    let stop = false;
    let timer: number | undefined;
    const tick = async () => {
      const next = await load();
      if (!stop && next?.active) timer = window.setTimeout(tick, 2500);
    };
    void tick();
    return () => {
      stop = true;
      if (timer) window.clearTimeout(timer);
    };
  }, [load]);

  async function retry() {
    setRetrying(true);
    try {
      await apiPost(`${base}/retry`, {});
      const poll = async () => {
        const next = await load();
        if (next?.active) window.setTimeout(poll, 2500);
      };
      await poll();
    } finally {
      setRetrying(false);
    }
  }

  if (!job || job.status === 'completed') {
    if (!liveStage?.active) return null;
    return (
      <div className="mb-4">
        <AiStageStepper stage={liveStage} />
      </div>
    );
  }
  const failed = job.status === 'failed';
  const queued = job.active && (job.queued ?? 0) > 0;
  const pct = Math.round((job.done / job.total) * 100);

  return (
    <div className="mb-4 space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4">
      {liveStage ? <AiStageStepper stage={liveStage} /> : null}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-[13px] font-semibold">Writing the plan section by section</div>
        <Badge tone={failed ? 'danger' : 'warning'}>{failed ? (job.quota ? 'AI quota reached' : 'Needs retry') : queued ? 'Queued · AI limit' : 'Draft · in progress'}</Badge>
      </div>
      <div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--border-subtle)]">
          <div className={`h-full rounded-full transition-all ${failed ? 'bg-[#d42a4f]' : queued ? 'bg-amber-500' : 'bg-[#3b82f6]'}`} style={{ width: `${Math.max(6, pct)}%` }} />
        </div>
        <div className="mt-1.5 text-[12px] text-[var(--text-muted)]">
          {job.label} · {job.done}/{job.total} sections
        </div>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {job.sections.map((s) => (
          <span
            key={s.id}
            title={s.error}
            className={`rounded-md px-2 py-0.5 text-[11px] ${
              s.status === 'done'
                ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                : s.status === 'failed'
                  ? 'bg-[#fde3e8] text-[#8d142f] dark:bg-[#4f1625] dark:text-[#f89dad]'
                  : s.status === 'queued'
                    ? QUEUE_AMBER_CHIP
                  : s.status === 'running'
                    ? 'bg-sky-50 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300'
                    : 'bg-[var(--border-subtle)] text-[var(--text-muted)]'
            }`}
          >
            {s.label}
            {s.status === 'queued' ? (
              <>
                {' '}· Queued · retrying in <Countdown at={s.nextAttemptAt} />
              </>
            ) : null}
          </span>
        ))}
      </div>
      {queued ? (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-amber-300/50 bg-amber-50/70 px-3.5 py-2.5 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-950/30 dark:text-amber-200">
          <span className="min-w-0 flex-1 font-medium">AI limit reached — sections are queued and will continue automatically</span>
          <Button size="sm" variant="outline" disabled={retrying} onClick={() => void retry()}>
            <RefreshCw className="mr-1 h-3.5 w-3.5" /> Retry now
          </Button>
        </div>
      ) : null}
      {failed ? (
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-[12px] text-[#8d142f] dark:text-[#f89dad]">{job.error}</span>
          <Button size="sm" disabled={retrying} onClick={() => void retry()}>
            <RefreshCw className="mr-1 h-3.5 w-3.5" /> {retrying ? 'Retrying…' : 'Retry failed sections'}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
