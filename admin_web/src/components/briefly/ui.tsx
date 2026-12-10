'use client';

import { ArrowDown, ArrowUp } from 'lucide-react';
import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

/** Phinova-style building blocks shared by every Briefly AI page. */

export function PageHeading({ title, subtitle, actions }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-[34px] leading-tight font-medium tracking-tight text-[var(--text-primary)]">{title}</h1>
        {subtitle ? <p className="mt-1 text-sm text-[var(--text-muted)]">{subtitle}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function Panel({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn('rounded-[20px] bg-[var(--bg-card)] p-6', className)}>{children}</div>;
}

export function PanelTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-4 flex items-center justify-between gap-3">
      <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">{children}</h3>
      {right}
    </div>
  );
}

export function TrendChip({ value, dark }: { value: number; dark?: boolean }) {
  const negative = value < 0;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[11px] font-semibold',
        negative
          ? 'bg-red-50 text-red-600 dark:bg-red-950/50 dark:text-red-400'
          : dark
            ? 'bg-white/15 text-white'
            : 'bg-[var(--bg-elevated)] text-[var(--text-primary)]',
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
        'flex flex-col justify-between gap-4 rounded-[20px] p-5',
        highlight ? 'bg-[#111111] text-white dark:bg-[#3b82f6]' : 'bg-[var(--bg-card)]',
      )}
    >
      <div className="flex items-center justify-between">
        <span className={cn('text-[13px]', highlight ? 'text-white/70' : 'text-[var(--text-muted)]')}>{label}</span>
        {icon ? (
          <span
            className={cn(
              'flex h-8 w-8 items-center justify-center rounded-full',
              highlight ? 'bg-white/10' : 'bg-[var(--bg-elevated)]',
            )}
          >
            {icon}
          </span>
        ) : null}
      </div>
      <div className="text-[28px] leading-none font-bold tracking-tight">{value}</div>
      <div className="flex items-center gap-2 text-[12px]">
        {trend !== undefined ? <TrendChip value={trend} dark={highlight} /> : null}
        <span className={highlight ? 'text-white/60' : 'text-[var(--text-muted)]'}>{footnote}</span>
      </div>
    </div>
  );
}

const STATUS_DOT: Record<string, { color: string; label: string }> = {
  completed: { color: 'bg-emerald-500', label: 'Completed' },
  sent: { color: 'bg-emerald-500', label: 'Sent' },
  final: { color: 'bg-emerald-500', label: 'Final' },
  transcribed: { color: 'bg-[#3b82f6]', label: 'Transcribed' },
  recorded: { color: 'bg-red-500', label: 'Pending' },
  draft: { color: 'bg-yellow-400', label: 'Draft' },
  processing: { color: 'bg-yellow-400', label: 'In Progress' },
  transcribing: { color: 'bg-yellow-400', label: 'Transcribing' },
  analyzing: { color: 'bg-yellow-400', label: 'Analyzing' },
  queued: { color: 'bg-yellow-400', label: 'Queued' },
  failed: { color: 'bg-red-500', label: 'Failed' },
  archived: { color: 'bg-gray-400', label: 'Archived' },
};

export function StatusDot({ status }: { status: string }) {
  const meta = STATUS_DOT[status] ?? { color: 'bg-gray-400', label: status.replace(/_/g, ' ') };
  return (
    <span className="inline-flex items-center gap-1.5 text-[13px] text-[var(--text-primary)] capitalize">
      <span className={cn('h-2 w-2 rounded-full', meta.color)} />
      {meta.label}
    </span>
  );
}

/** Stacked bar chart: blue hatched top series over a solid black bottom series. */
export function HatchedBarChart({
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
  const max = Math.max(1, ...data.map((d) => Number(d[topKey] ?? 0) + Number(d[bottomKey] ?? 0)));
  return (
    <div>
      <div className="mb-3 flex items-center gap-4 text-[12px] text-[var(--text-muted)]">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#3b82f6]" /> {topLabel}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#111111] dark:bg-white" /> {bottomLabel}
        </span>
      </div>
      <div className="flex items-end gap-3" style={{ height }}>
        {data.map((d) => {
          const top = Number(d[topKey] ?? 0);
          const bottom = Number(d[bottomKey] ?? 0);
          const topH = (top / max) * (height - 24);
          const bottomH = (bottom / max) * (height - 24);
          return (
            <div key={String(d.month)} className="flex flex-1 flex-col items-center justify-end gap-1" title={`${d.month}: ${top} ${topLabel}, ${bottom} ${bottomLabel}`}>
              <div className="flex w-full max-w-[34px] flex-col justify-end gap-1">
                <div className="hatch-blue rounded-[8px]" style={{ height: Math.max(top ? 6 : 2, topH) }} />
                <div className="rounded-[8px] bg-[#111111] dark:bg-white" style={{ height: Math.max(bottom ? 6 : 2, bottomH) }} />
              </div>
              <span className="text-[11px] text-[var(--text-muted)]">{String(d.month)}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function ProgressHatched({ value, max }: { value: number; max: number }) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <div className="flex h-3 w-full gap-1 overflow-hidden rounded-full">
      <div className="rounded-full bg-[#3b82f6]" style={{ width: `${pct}%` }} />
      <div className="hatch-grey flex-1 rounded-full" />
    </div>
  );
}

export function EmptyState({ title, body, action }: { title: string; body?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-[20px] bg-[var(--bg-card)] px-6 py-14 text-center">
      <div className="text-[15px] font-semibold text-[var(--text-primary)]">{title}</div>
      {body ? <p className="max-w-md text-sm text-[var(--text-muted)]">{body}</p> : null}
      {action}
    </div>
  );
}

export function formatDuration(seconds: number): string {
  if (!seconds) return '—';
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}:${String(s).padStart(2, '0')}`;
}

export function formatDate(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}
