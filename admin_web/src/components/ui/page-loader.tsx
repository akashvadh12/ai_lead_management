'use client';

import { useEffect, useState } from 'react';

import { cn } from '@/lib/utils';

export const LOADING_QUOTES = [
  'Thanks for waiting — your data is on its way.',
  'Gathering the latest updates for you…',
  'Almost there — lining everything up cleanly.',
  'Pulling fresh records from your workspace…',
  'Just a moment — syncing your live view.',
] as const;

let nextQuoteIndex = 0;

function pickNextQuoteIndex(): number {
  const idx = nextQuoteIndex % LOADING_QUOTES.length;
  nextQuoteIndex = (nextQuoteIndex + 1) % LOADING_QUOTES.length;
  return idx;
}

interface PageLoaderProps {
  /** Optional override for the secondary caption below the rotating message. */
  sublabel?: string;
  /** Compact mode for inline sections/cards instead of full-page centering. */
  compact?: boolean;
  className?: string;
}

export function PageLoader({ sublabel, compact = false, className }: PageLoaderProps) {
  const [quoteIdx, setQuoteIdx] = useState<number>(() => pickNextQuoteIndex());

  useEffect(() => {
    const id = window.setInterval(() => {
      setQuoteIdx((prev) => (prev + 1) % LOADING_QUOTES.length);
    }, 3500);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'flex w-full flex-col items-center justify-center text-center',
        compact ? 'min-h-[180px] py-8' : 'min-h-[340px] py-16',
        className,
      )}
    >
      <div className="relative flex h-12 w-12 items-center justify-center">
        <span
          aria-hidden="true"
          className="absolute inset-0 rounded-full border-2 border-[#2563eb]/20 dark:border-[#60a5fa]/20"
        />
        <span
          aria-hidden="true"
          className="absolute inset-0 animate-spin rounded-full border-2 border-transparent border-t-[#2563eb] border-r-[#2563eb]/50 dark:border-t-[#60a5fa] dark:border-r-[#60a5fa]/50"
          style={{ animationDuration: '750ms' }}
        />
        <span
          aria-hidden="true"
          className="h-2.5 w-2.5 animate-pulse rounded-full bg-[#2563eb] dark:bg-[#60a5fa]"
        />
      </div>

      <p
        key={quoteIdx}
        className="mt-4 max-w-sm text-sm font-semibold text-[var(--text-primary)] transition-opacity duration-300"
      >
        {LOADING_QUOTES[quoteIdx]}
      </p>
      {sublabel && (
        <p className="mt-1 text-xs text-[var(--text-muted)]">{sublabel}</p>
      )}
    </div>
  );
}
