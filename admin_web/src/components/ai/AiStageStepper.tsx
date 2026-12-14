'use client';

import { ArrowRight, ExternalLink, Loader2, Sparkles } from 'lucide-react';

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
  thinking?: string;
  stages: AiStageStepView[];
  model?: string;
  traceId?: string;
  traceUrl?: string;
  error?: string;
  startedAt: string;
  updatedAt: string;
}

/**
 * Compact single-line inline AI status strip.
 *
 * Shows minimal stage progress dots, the active stage pill, human-readable
 * live action/thinking narration, what comes next, and an optional Langfuse
 * trace link — designed to fit cleanly anywhere AI is working.
 */
export function AiStageStepper({ stage }: { stage: AiStageView | null | undefined }) {
  if (!stage) return null;
  const isError = Boolean(stage.error) || stage.stages.some((s) => s.status === 'failed');
  const activeStep = stage.stages.find((s) => s.status === 'running') ?? stage.stages.find((s) => s.id === stage.currentStage);

  return (
    <div
      className={`flex items-center gap-2 overflow-hidden rounded-lg border px-3 py-1.5 text-[11.5px] transition-colors ${
        isError
          ? 'border-[#d42a4f]/30 bg-[#d42a4f]/5'
          : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)]'
      }`}
      title={[stage.headline, stage.detail, stage.nextUp ? `Next: ${stage.nextUp}` : '']
        .filter(Boolean)
        .join(' · ')}
    >
      {/* AI badge + spinner */}
      <span className="inline-flex shrink-0 items-center gap-1 font-semibold text-[var(--accent-primary,#6366f1)]">
        {stage.active ? (
          <Loader2 className="h-3 w-3 animate-spin" />
        ) : (
          <Sparkles className="h-3 w-3" />
        )}
        <span>AI</span>
      </span>

      {/* Compact progress dots */}
      <span className="hidden shrink-0 items-center gap-1 sm:inline-flex" aria-hidden="true">
        {stage.stages.map((step) => (
          <span
            key={step.id}
            title={`${step.label}: ${step.status}`}
            className={`h-1.5 w-1.5 rounded-full transition-colors ${
              step.status === 'running'
                ? 'scale-125 bg-[var(--accent-primary,#6366f1)]'
                : step.status === 'done'
                  ? 'bg-emerald-500'
                  : step.status === 'failed'
                    ? 'bg-[#d42a4f]'
                    : 'bg-[var(--border-subtle)]'
            }`}
          />
        ))}
      </span>

      {/* Active stage pill */}
      {activeStep ? (
        <span className="shrink-0 rounded-full bg-[var(--accent-primary,#6366f1)]/12 px-2 py-0.5 text-[10.5px] font-semibold text-[var(--accent-primary,#6366f1)]">
          {activeStep.label}
        </span>
      ) : null}

      {/* Single-line live narration */}
      <span className="min-w-0 flex-1 truncate text-[var(--text-primary)]">
        <span className="font-medium">{stage.headline}</span>
        {stage.thinking || stage.detail ? (
          <span className="ml-1.5 text-[var(--text-muted)]">
            · {stage.thinking || stage.detail}
          </span>
        ) : null}
      </span>

      {/* Next step */}
      {stage.nextUp ? (
        <span className="hidden shrink-0 items-center gap-1 text-[10.5px] text-[var(--text-muted)] md:inline-flex">
          <ArrowRight className="h-2.5 w-2.5 opacity-70" />
          <span className="max-w-[180px] truncate">{stage.nextUp}</span>
        </span>
      ) : null}

      {/* Optional Langfuse trace link */}
      {stage.traceUrl ? (
        <a
          href={stage.traceUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex shrink-0 items-center gap-0.5 text-[10.5px] font-medium text-[var(--text-muted)] hover:text-[var(--accent-primary,#6366f1)]"
          title="Open Langfuse trace"
        >
          <span>Trace</span>
          <ExternalLink className="h-2.5 w-2.5" />
        </a>
      ) : null}
    </div>
  );
}
