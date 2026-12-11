'use client';

import { AlertTriangle, RefreshCw } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export function ErrorBanner({
  title = 'Could not load data',
  message,
  onRetry,
  className,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
  className?: string;
}) {
  return (
    <div
      role="alert"
      className={cn(
        'flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50/90 px-4 py-3.5 text-sm text-red-900 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200',
        className,
      )}
    >
      <div className="flex items-start gap-2.5">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" aria-hidden="true" />
        <div>
          <p className="font-semibold">{title}</p>
          <p className="mt-0.5 text-xs opacity-90">{message}</p>
        </div>
      </div>
      {onRetry ? (
        <Button size="sm" variant="outline" onClick={onRetry}>
          <RefreshCw className="h-3.5 w-3.5" />
          Retry
        </Button>
      ) : null}
    </div>
  );
}

export function StatCardsSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div
      className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4"
      aria-busy="true"
      aria-label="Loading metrics"
    >
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="h-[118px] animate-pulse rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5"
        >
          <div className="flex items-center justify-between">
            <div className="h-3.5 w-24 rounded bg-[var(--bg-elevated)]" />
            <div className="h-8 w-8 rounded-xl bg-[var(--bg-elevated)]" />
          </div>
          <div className="mt-4 h-7 w-16 rounded bg-[var(--bg-elevated)]" />
          <div className="mt-3 h-3 w-28 rounded bg-[var(--bg-elevated)]" />
        </div>
      ))}
    </div>
  );
}

export function TableSkeleton({ rows = 6, cols = 5 }: { rows?: number; cols?: number }) {
  return (
    <div
      className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)]"
      aria-busy="true"
      aria-label="Loading table"
    >
      <div className="border-b border-[var(--border-subtle)] px-5 py-3.5">
        <div className="h-4 w-40 animate-pulse rounded bg-[var(--bg-elevated)]" />
      </div>
      <div className="divide-y divide-[var(--border-subtle)]">
        {Array.from({ length: rows }).map((_, r) => (
          <div key={r} className="grid gap-4 px-5 py-3.5" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
            {Array.from({ length: cols }).map((__, c) => (
              <div
                key={c}
                className={cn(
                  'h-3.5 animate-pulse rounded bg-[var(--bg-elevated)]',
                  c === 0 ? 'w-3/4' : 'w-1/2',
                )}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function PaginationFooter({
  count,
  label,
  hasMore,
  loadingMore,
  onLoadMore,
}: {
  count: number;
  label: string;
  hasMore: boolean;
  loadingMore: boolean;
  onLoadMore: () => void;
}) {
  return (
    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3 text-xs text-[var(--text-muted)]">
      <span className="tabular-nums">
        Showing <strong className="font-semibold text-[var(--text-primary)]">{count}</strong> {label}
        {hasMore ? ' (more available)' : ''}
      </span>
      {hasMore ? (
        <Button size="sm" variant="outline" disabled={loadingMore} onClick={onLoadMore}>
          {loadingMore ? 'Loading…' : 'Load more'}
        </Button>
      ) : null}
    </div>
  );
}
