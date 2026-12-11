'use client';

import { ArrowRight, Check, Loader2, Sparkles, X } from 'lucide-react';

export interface AiStageStepView {
  id: string;
  label: string;
  status: 'pending' | 'running' | 'done' | 'skipped' | 'failed';
}

export interface AiStageView {
  pipeline: 'meeting' | 'plan';
  entityId: string;
  active: boolean;
  currentStage: string;
  headline: string;
  detail: string;
  nextUp: string;
  stages: AiStageStepView[];
  model?: string;
  error?: string;
  startedAt: string;
  updatedAt: string;
}

/**
 * Compact inline AI stage stepper.
 *
 * Shows a minimal horizontal strip of pipeline stages alongside human-readable
 * live narration of what the AI is fetching/doing right now and what it will do next.
 */
export function AiStageStepper({ stage }: { stage: AiStageView | null | undefined }) {
  if (!stage) return null;
  const isError = Boolean(stage.error) || stage.stages.some((s) => s.status === 'failed');

  return (
    <div
      className={`rounded-xl border px-3.5 py-3 text-[12px] transition-colors ${
        isError
          ? 'border-[#d42a4f]/30 bg-[#d42a4f]/5'
          : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)]'
      }`}
    >
      {/* Compact stage pills */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="inline-flex items-center gap-1 pr-1 text-[11px] font-semibold text-[var(--text-primary)]">
          <Sparkles className="h-3.5 w-3.5 text-[var(--accent-primary,#6366f1)]" />
          AI
        </span>
        {stage.stages.map((step, idx) => {
          const isRunning = step.status === 'running';
          const isDone = step.status === 'done';
          const isFailed = step.status === 'failed';
          const isSkipped = step.status === 'skipped';
          return (
            <div key={step.id} className="inline-flex items-center gap-1">
              {idx > 0 ? (
                <span className="text-[10px] text-[var(--text-muted)] opacity-50">→</span>
              ) : null}
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium transition-colors ${
                  isRunning
                    ? 'bg-[var(--accent-primary,#6366f1)]/15 text-[var(--accent-primary,#6366f1)] ring-1 ring-[var(--accent-primary,#6366f1)]/30'
                    : isDone
                      ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                      : isFailed
                        ? 'bg-[#d42a4f]/15 text-[#d42a4f]'
                        : isSkipped
                          ? 'bg-transparent text-[var(--text-muted)] line-through opacity-50'
                          : 'bg-[var(--bg-surface,transparent)] text-[var(--text-muted)]'
                }`}
              >
                {isRunning ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : isDone ? (
                  <Check className="h-3 w-3" />
                ) : isFailed ? (
                  <X className="h-3 w-3" />
                ) : null}
                {step.label}
              </span>
            </div>
          );
        })}
      </div>

      {/* Human-readable live narration: Now + Next */}
      <div className="mt-2.5 flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-3">
        <div className="min-w-0">
          <span className="font-medium text-[var(--text-primary)]">{stage.headline}</span>
          {stage.detail ? (
            <span className="ml-1.5 text-[var(--text-muted)]">· {stage.detail}</span>
          ) : null}
        </div>
        {stage.nextUp ? (
          <div className="inline-flex shrink-0 items-center gap-1 text-[11px] text-[var(--text-muted)]">
            <ArrowRight className="h-3 w-3 opacity-70" />
            <span>Next: {stage.nextUp}</span>
          </div>
        ) : null}
      </div>
    </div>
  );
}
