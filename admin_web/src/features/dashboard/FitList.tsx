'use client';

/**
 * Size-aware building blocks for dashboard cards.
 *
 * - `useBoxSize`  : live width/height of an element.
 * - `FillArea`    : a flex-1 region that fills spare card height; its children get the measured size
 *                   (used for charts that must resize with the card).
 * - `FitList`     : a list with fixed-height rows that shows as many rows as the card currently has room for.
 *                   Without a user-chosen height it shows `defaultItems` rows (so the card is exactly as tall as
 *                   before); with a chosen height it shows more rows when the card is taller and fewer
 *                   (down to `minRows`) when it is shorter.
 */

import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';

import { cn } from '@/lib/utils';

export function useBoxSize<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const update = () => setSize((previous) => (previous.width === element.clientWidth && previous.height === element.clientHeight ? previous : { width: element.clientWidth, height: element.clientHeight }));
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return [ref, size] as const;
}

export function FillArea({ minHeight, className, children }: { minHeight: number; className?: string; children: (size: { width: number; height: number }) => ReactNode }) {
  const [ref, size] = useBoxSize<HTMLDivElement>();
  return (
    <div ref={ref} className={cn('relative min-w-0 flex-1', className)} style={{ minHeight }}>
      <div className="absolute inset-0 overflow-hidden">{children(size)}</div>
    </div>
  );
}

interface FitListProps<T> {
  items: T[];
  renderItem: (item: T, index: number) => ReactNode;
  getKey: (item: T, index: number) => string;
  /** Height of one row in px (rows are fixed-height so the fit is exact). */
  rowHeight: number;
  gap?: number;
  /** Rows shown when the card has no chosen height (decides the natural card height). */
  defaultItems: number;
  /** Fewest rows the card can be shrunk to. */
  minRows?: number;
  maxItems?: number;
  /** The card has a chosen height. */
  custom: boolean;
  /** When the list is at least this wide it flows into two columns. */
  twoColumnsFrom?: number;
  divided?: boolean;
}

export function FitList<T>({ items, renderItem, getKey, rowHeight, gap = 0, defaultItems, minRows = 2, maxItems = 12, custom, twoColumnsFrom, divided }: FitListProps<T>) {
  const [ref, size] = useBoxSize<HTMLDivElement>();
  const columns = twoColumnsFrom && size.width >= twoColumnsFrom ? 2 : 1;
  const cap = Math.min(items.length, maxItems);
  const defaultRows = Math.max(1, Math.ceil(Math.min(defaultItems, cap) / columns));
  const naturalRows = custom ? Math.min(minRows, defaultRows) : defaultRows;
  const minHeight = naturalRows * rowHeight + (naturalRows - 1) * gap;
  const fitRows = Math.max(1, Math.floor((size.height + gap) / (rowHeight + gap)));
  const rows = custom ? fitRows : defaultRows;
  const shown = items.slice(0, Math.min(cap, rows * columns));
  const style: CSSProperties = { gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, gridAutoRows: rowHeight, gap, minHeight };
  return (
    <div ref={ref} className="relative min-w-0 flex-1" style={{ minHeight }}>
      <div className={cn('absolute inset-0 grid content-start overflow-hidden', divided && columns === 1 && '[&>*:not(:last-child)]:border-b [&>*]:border-[var(--border-subtle)]')} style={{ ...style, minHeight: undefined }}>
        {shown.map((item, index) => <div key={getKey(item, index)} className="min-w-0 [&>*]:h-full">{renderItem(item, index)}</div>)}
      </div>
    </div>
  );
}
