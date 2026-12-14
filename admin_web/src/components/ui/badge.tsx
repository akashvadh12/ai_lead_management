import { cva, type VariantProps } from 'class-variance-authority';
import type { HTMLAttributes } from 'react';

import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold tracking-tight border',
  {
    variants: {
      tone: {
        neutral:
          'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-muted)]',
        brand:
          'border-[#3b82f6]/20 bg-[#eff6ff] text-[#1d4ed8] dark:border-[#60a5fa]/20 dark:bg-[#172554] dark:text-[#bfdbfe]',
        magenta:
          'border-fuchsia-500/25 bg-fuchsia-50 text-fuchsia-800 dark:border-fuchsia-400/25 dark:bg-fuchsia-950/60 dark:text-fuchsia-300',
        success:
          'border-[#2e8b57]/20 bg-emerald-50 text-emerald-800 dark:border-emerald-400/20 dark:bg-emerald-950/60 dark:text-emerald-300',
        warning:
          'border-[#d5a852]/30 bg-[#f7ecd6] text-[#705014] dark:border-[#d5a852]/30 dark:bg-[#3d2e12] dark:text-[#f0cd83]',
        danger:
          'border-[#d42a4f]/25 bg-[#fde3e8] text-[#8d142f] dark:border-[#f58a9e]/25 dark:bg-[#4f1625] dark:text-[#f89dad]',
        info:
          'border-sky-500/20 bg-sky-50 text-sky-800 dark:border-sky-400/20 dark:bg-sky-950/60 dark:text-sky-300',
      },
    },
    defaultVariants: {
      tone: 'neutral',
    },
  },
);

export interface BadgeProps
  extends HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, tone, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ tone }), className)} {...props} />;
}
