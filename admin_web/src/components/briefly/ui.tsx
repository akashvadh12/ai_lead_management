'use client';

import { ArrowDown, ArrowUp } from 'lucide-react';
import type { ReactNode } from 'react';

import { formatDuration as baseFormatDuration, formatShortDate } from '@/lib/formatters';
import { cn } from '@/lib/utils';

/** Briefly AI Operate-mode building blocks shared across workspace pages. */

export function PageHeading({
  title,
  subtitle,
  actions,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-[26px] leading-tight font-bold tracking-[-0.025em] text-[var(--text-primary)] sm:text-[28px]">
          {title}
        </h1>
        {subtitle ? <p className="mt-1.5 text-[14.5px] leading-relaxed text-[var(--text-secondary)]">{subtitle}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function Panel({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div
      className={cn(
        'rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5 sm:p-6',
        className,
      )}
    >
      {children}
    </div>
  );
}

export function PanelTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-[18px] leading-snug font-bold tracking-[-0.018em] text-[var(--text-primary)]">{children}</h2>
      {right}
    </div>
  );
}

export function TrendChip({ value, accent }: { value: number; accent?: boolean }) {
  const negative = value < 0;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums',
        negative
          ? 'bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-300'
          : accent
            ? 'bg-[#2563eb]/12 text-[#1d4ed8] dark:bg-[#3b82f6]/20 dark:text-[#93c5fd]'
            : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
      )}
    >
      {negative ? <ArrowDown className="h-3 w-3" /> : <ArrowUp className="h-3 w-3" />}
      {Math.abs(value)}%
    </span>
  );
}

export function StatCard({
  label,
  value,
  trend,
  icon,
  highlight,
  footnote = 'This month',
}: {
  label: string;
  value: ReactNode;
  trend?: number;
  icon?: ReactNode;
  highlight?: boolean;
  footnote?: string;
}) {
  return (
    <div
      className={cn(
        'flex flex-col justify-between gap-3.5 rounded-2xl border p-5',
        highlight
          ? 'border-[#2563eb]/30 bg-[#eff6ff]/75 dark:border-[#3b82f6]/35 dark:bg-[#172554]/45'
          : 'border-[var(--border-subtle)] bg-[var(--bg-card)]',
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span
          className={cn(
            'text-[13px] font-medium',
            highlight ? 'text-[#1d4ed8] dark:text-[#93c5fd]' : 'text-[var(--text-muted)]',
          )}
        >
          {label}
        </span>
        {icon ? (
          <span
            className={cn(
              'flex h-8 w-8 items-center justify-center rounded-xl',
              highlight
                ? 'bg-[#2563eb]/15 text-[#2563eb] dark:bg-[#3b82f6]/25 dark:text-[#93c5fd]'
                : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)]',
            )}
          >
            {icon}
          </span>
        ) : null}
      </div>
      <div className="text-[28px] leading-none font-semibold tracking-tight text-[var(--text-primary)] tabular-nums">
        {value}
      </div>
      <div className="flex items-center gap-2 text-xs">
        {trend !== undefined ? <TrendChip value={trend} accent={highlight} /> : null}
        <span className="text-[var(--text-muted)]">{footnote}</span>
      </div>
    </div>
  );
}

const STATUS_DOT: Record<string, { color: string; label: string }> = {
  completed: { color: 'bg-emerald-500', label: 'Completed' },
  done: { color: 'bg-emerald-500', label: 'Done' },
  sent: { color: 'bg-emerald-500', label: 'Sent' },
  final: { color: 'bg-emerald-500', label: 'Final' },
  approved: { color: 'bg-emerald-500', label: 'Approved' },
  active: { color: 'bg-emerald-500', label: 'Active' },
  transcribed: { color: 'bg-[#2563eb]', label: 'Transcribed' },
  recorded: { color: 'bg-amber-500', label: 'Audio ready' },
  discovery: { color: 'bg-[#2563eb]', label: 'Discovery' },
  planning: { color: 'bg-sky-500', label: 'Planning' },
  proposal: { color: 'bg-indigo-500', label: 'Proposal' },
  in_development: { color: 'bg-[#2563eb]', label: 'In development' },
  in_progress: { color: 'bg-amber-500', label: 'In progress' },
  testing: { color: 'bg-sky-500', label: 'Testing' },
  draft: { color: 'bg-amber-500', label: 'Draft' },
  todo: { color: 'bg-slate-400', label: 'To do' },
  processing: { color: 'bg-amber-500', label: 'In progress' },
  transcribing: { color: 'bg-amber-500', label: 'Transcribing' },
  analyzing: { color: 'bg-amber-500', label: 'Analyzing' },
  queued: { color: 'bg-amber-500', label: 'Queued' },
  on_hold: { color: 'bg-slate-400', label: 'On hold' },
  blocked: { color: 'bg-red-500', label: 'Blocked' },
  failed: { color: 'bg-red-500', label: 'Failed' },
  cancelled: { color: 'bg-red-500', label: 'Cancelled' },
  archived: { color: 'bg-slate-400', label: 'Archived' },
};

export function StatusDot({ status }: { status: string }) {
  const meta = STATUS_DOT[status] ?? { color: 'bg-slate-400', label: status.replace(/_/g, ' ') };
  return (
    <span className="inline-flex items-center gap-1.5 text-[13px] text-[var(--text-primary)]">
      <span className={cn('h-2 w-2 shrink-0 rounded-full', meta.color)} aria-hidden="true" />
      <span className="capitalize">{meta.label}</span>
    </span>
  );
}

/** Clean two-series bar chart for monthly session & analysis volume. */
export function ActivityBarChart({
  data,
  topKey,
  bottomKey,
  topLabel,
  bottomLabel,
  height = 180,
}: {
  data: Array<Record<string, number | string>>;
  topKey: string;
  bottomKey: string;
  topLabel: string;
  bottomLabel: string;
  height?: number;
}) {
  const max = Math.max(1, ...data.map((d) => Math.max(Number(d[topKey] ?? 0), Number(d[bottomKey] ?? 0))));
  const plotHeight = Math.max(80, height - 28);

  if (data.length === 0) {
    return (
      <div
        className="flex items-center justify-center rounded-xl border border-dashed border-[var(--border-subtle)] text-xs text-[var(--text-muted)]"
        style={{ height }}
      >
        No monthly activity data yet.
      </div>
    );
  }

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-4 text-xs text-[var(--text-muted)]">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-slate-800 dark:bg-slate-200" aria-hidden="true" />
          {bottomLabel}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-[#2563eb]" aria-hidden="true" />
          {topLabel}
        </span>
      </div>
      <div className="relative flex items-end gap-2.5 pt-2" style={{ height }}>
        <div
          className="pointer-events-none absolute inset-x-0 top-2 flex flex-col justify-between"
          style={{ height: plotHeight }}
          aria-hidden="true"
        >
          <div className="border-t border-dashed border-[var(--border-subtle)]" />
          <div className="border-t border-dashed border-[var(--border-subtle)]" />
          <div className="border-t border-[var(--border-subtle)]" />
        </div>
        {data.map((d) => {
          const top = Number(d[topKey] ?? 0);
          const bottom = Number(d[bottomKey] ?? 0);
          const topH = top > 0 ? Math.max(6, Math.round((top / max) * plotHeight)) : 3;
          const bottomH = bottom > 0 ? Math.max(6, Math.round((bottom / max) * plotHeight)) : 3;
          return (
            <div
              key={String(d.month)}
              className="relative z-10 flex flex-1 flex-col items-center justify-end gap-1.5"
              title={`${d.month}: ${bottom} ${bottomLabel}, ${top} ${topLabel}`}
            >
              <div className="flex items-end justify-center gap-1" style={{ height: plotHeight }}>
                <div
                  className={cn(
                    'w-2.5 rounded-t-md transition-all sm:w-3',
                    bottom > 0 ? 'bg-slate-800 dark:bg-slate-200' : 'bg-[var(--border-subtle)]',
                  )}
                  style={{ height: bottomH }}
                />
                <div
                  className={cn(
                    'w-2.5 rounded-t-md transition-all sm:w-3',
                    top > 0 ? 'bg-[#2563eb] dark:bg-[#3b82f6]' : 'bg-[var(--border-subtle)]',
                  )}
                  style={{ height: topH }}
                />
              </div>
              <span className="text-[11px] font-medium text-[var(--text-muted)]">{String(d.month)}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function EmptyState({ title, body, action }: { title: string; body?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-card)] px-6 py-12 text-center">
      <div className="text-[15px] font-semibold text-[var(--text-primary)]">{title}</div>
      {body ? <p className="max-w-md text-sm text-[var(--text-muted)]">{body}</p> : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}

export function formatDuration(seconds: number): string {
  return baseFormatDuration(seconds);
}

export function formatDate(iso?: string | null): string {
  return formatShortDate(iso);
}
