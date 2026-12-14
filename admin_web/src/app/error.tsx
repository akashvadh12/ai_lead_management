'use client';

import Link from 'next/link';
import { useEffect } from 'react';

import { Button } from '@/components/ui/button';

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Unhandled route error:', error);
  }, [error]);

  return (
    <div className="flex min-h-[60vh] items-center justify-center p-6">
      <div className="surface-card w-full max-w-md rounded-2xl p-8 text-center shadow-lg">
        <p className="text-xs font-semibold tracking-wider text-[#d42a4f] uppercase">Something went wrong</p>
        <h1 className="mt-2 text-xl font-semibold text-[var(--text-primary)]">We hit an unexpected error</h1>
        <p className="mt-2 text-sm text-[var(--text-muted)]">
          {error.message || 'Try reloading this view or return to the workspace overview.'}
        </p>
        <div className="mt-6 flex items-center justify-center gap-3">
          <Button onClick={reset}>Try again</Button>
          <Link
            href="/"
            className="inline-flex h-9 items-center justify-center rounded-xl border border-[var(--border-strong)] px-4 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
          >
            Back to overview
          </Link>
        </div>
      </div>
    </div>
  );
}
