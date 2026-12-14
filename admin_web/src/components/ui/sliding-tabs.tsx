'use client';

import { useCallback, useLayoutEffect, useRef, useState, type ReactNode } from 'react';

import { cn } from '@/lib/utils';

export interface SlidingTabItem<T extends string = string> {
  id: T;
  label: string;
  icon?: ReactNode;
  badge?: number | string;
}

interface SlidingTabsProps<T extends string> {
  items: ReadonlyArray<SlidingTabItem<T>>;
  value: T;
  onChange: (value: T) => void;
  ariaLabel?: string;
  /** 'pill' = rounded-full dark/brand capsule, 'segment' = rounded-xl card segmented bar */
  variant?: 'pill' | 'segment';
  className?: string;
}

export function SlidingTabs<T extends string>({
  items,
  value,
  onChange,
  ariaLabel = 'Tabs',
  variant = 'segment',
  className,
}: SlidingTabsProps<T>) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const buttonRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [indicator, setIndicator] = useState<{ left: number; width: number; ready: boolean }>({
    left: 0,
    width: 0,
    ready: false,
  });

  const measure = useCallback(() => {
    const container = containerRef.current;
    const activeBtn = buttonRefs.current[value];
    if (!container || !activeBtn) return;
    setIndicator({
      left: activeBtn.offsetLeft,
      width: activeBtn.offsetWidth,
      ready: true,
    });
  }, [value]);

  useLayoutEffect(() => {
    measure();
    const container = containerRef.current;
    if (!container || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => measure());
    ro.observe(container);
    return () => ro.disconnect();
  }, [measure, items]);

  const isPill = variant === 'pill';

  return (
    <div
      ref={containerRef}
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        'relative inline-flex max-w-full items-center gap-1 overflow-x-auto border border-[var(--border-subtle)] bg-[var(--bg-card)] p-1',
        isPill ? 'rounded-full' : 'rounded-2xl',
        className,
      )}
    >
      {/* Smooth sliding active highlight */}
      <span
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute top-1 bottom-1 left-0 z-0 shadow-xs will-change-transform',
          isPill
            ? 'rounded-full bg-[#2563eb] dark:bg-[#3b82f6]'
            : 'rounded-xl bg-[#2563eb] dark:bg-[#3b82f6]',
          indicator.ready
            ? 'opacity-100 transition-[transform,width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]'
            : 'opacity-0',
        )}
        style={{
          transform: `translate3d(${indicator.left}px, 0, 0)`,
          width: `${indicator.width}px`,
        }}
      />

      {items.map((item, idx) => {
        const active = item.id === value;
        return (
          <button
            key={item.id}
            ref={(el) => {
              buttonRefs.current[item.id] = el;
            }}
            type="button"
            role="tab"
            aria-selected={active}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(item.id)}
            onKeyDown={(e) => {
              if (items.length <= 1) return;
              let nextIdx: number | null = null;
              if (e.key === 'ArrowRight') nextIdx = (idx + 1) % items.length;
              else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + items.length) % items.length;
              else if (e.key === 'Home') nextIdx = 0;
              else if (e.key === 'End') nextIdx = items.length - 1;
              if (nextIdx !== null) {
                e.preventDefault();
                const nextItem = items[nextIdx];
                onChange(nextItem.id);
                buttonRefs.current[nextItem.id]?.focus();
              }
            }}
            className={cn(
              'relative z-10 inline-flex shrink-0 cursor-pointer items-center gap-2 font-medium whitespace-nowrap transition-colors duration-200',
              isPill ? 'rounded-full px-4 py-1.5 text-[13px]' : 'rounded-xl px-3.5 py-2 text-xs',
              active
                ? 'text-white'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
            )}
          >
            {item.icon}
            <span>{item.label}</span>
            {item.badge !== undefined && (
              <span
                className={cn(
                  'rounded-full px-1.5 py-0.5 text-[10px] font-semibold transition-colors duration-200',
                  active
                    ? 'bg-white/20 text-white'
                    : 'bg-[var(--bg-elevated)] text-[var(--text-muted)]',
                )}
              >
                {item.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
