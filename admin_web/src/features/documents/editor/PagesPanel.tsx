'use client';

import { ChevronDown, ChevronUp, Copy, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';

import type { EditorAction } from '@/lib/pdfdoc/editor/state';
import type { PageDoc } from '@/lib/pdfdoc/types';
import { cn } from '@/lib/utils';
import { PagePreview } from './PagePreview';

const THUMB_W = 124;

/** Page thumbnails: select, add, duplicate, drag to reorder, delete. */
export function PagesPanel({
  doc,
  pageIndex,
  dispatch,
  readOnly,
  resolveAsset,
  touch = false,
}: {
  doc: PageDoc;
  pageIndex: number;
  dispatch: (a: EditorAction) => void;
  readOnly: boolean;
  resolveAsset: (assetId: string) => string | undefined;
  /** Coarse pointer: page actions always visible with larger hit targets (HTML drag-and-drop doesn't work on touch). */
  touch?: boolean;
}) {
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const [dropAt, setDropAt] = useState<number | null>(null);
  const count = doc.pages.length;

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-3 py-2">
        <span className="text-[11px] font-semibold tracking-wider text-[var(--text-muted)] uppercase">Pages · {count}</span>
        {!readOnly && (
          <button
            type="button"
            className="inline-flex h-7 items-center gap-1 rounded-lg px-2 text-[11px] font-medium text-[#2563eb] hover:bg-[#2563eb]/10"
            onClick={() => dispatch({ type: 'addPage', after: pageIndex })}
            title="Add a blank page after this one"
          >
            <Plus className="h-3.5 w-3.5" /> Add
          </button>
        )}
      </div>
      <ol className="flex-1 space-y-3 overflow-y-auto px-3 py-3" aria-label="Pages">
        {doc.pages.map((page, i) => (
          <li
            key={page.id}
            draggable={!readOnly && !touch}
            onDragStart={(e) => {
              setDragFrom(i);
              e.dataTransfer.effectAllowed = 'move';
              e.dataTransfer.setData('text/plain', String(i));
            }}
            onDragOver={(e) => {
              if (dragFrom === null) return;
              e.preventDefault();
              setDropAt(i);
            }}
            onDragLeave={() => setDropAt((d) => (d === i ? null : d))}
            onDrop={(e) => {
              e.preventDefault();
              if (dragFrom !== null && dragFrom !== i) dispatch({ type: 'movePage', from: dragFrom, to: i });
              setDragFrom(null);
              setDropAt(null);
            }}
            onDragEnd={() => {
              setDragFrom(null);
              setDropAt(null);
            }}
            className={cn('group relative', dragFrom === i && 'opacity-40')}
          >
            {dropAt === i && dragFrom !== null && dragFrom !== i && (
              <div className={cn('absolute right-0 left-0 h-0.5 rounded bg-[#2563eb]', dragFrom > i ? '-top-2' : '-bottom-2')} />
            )}
            <button
              type="button"
              onClick={() => dispatch({ type: 'setPage', index: i })}
              aria-label={`Page ${i + 1}`}
              aria-current={i === pageIndex ? 'page' : undefined}
              className={cn(
                'mx-auto block overflow-hidden rounded-md border-2 transition',
                i === pageIndex ? 'border-[#2563eb] shadow-md' : 'border-transparent shadow-sm hover:border-[#93c5fd]',
              )}
            >
              <PagePreview page={page} theme={doc.theme} width={THUMB_W} resolveAsset={resolveAsset} pageNumber={{ page: i + 1, pages: doc.pages.length }} />
            </button>
            <div className="mt-1 flex items-center justify-between px-1 text-[11px] text-[var(--text-muted)]">
              <span className="font-medium">{i + 1}</span>
              {!readOnly && (
                <span className={cn('flex gap-0.5 transition', touch ? 'opacity-100 [&>button]:p-1.5' : 'opacity-0 group-focus-within:opacity-100 group-hover:opacity-100')}>
                  <button type="button" title="Move up" aria-label={`Move page ${i + 1} up`} disabled={i === 0} className="rounded p-0.5 hover:bg-[var(--bg-elevated)] disabled:opacity-30" onClick={() => dispatch({ type: 'movePage', from: i, to: i - 1 })}>
                    <ChevronUp className="h-3.5 w-3.5" />
                  </button>
                  <button type="button" title="Move down" aria-label={`Move page ${i + 1} down`} disabled={i === count - 1} className="rounded p-0.5 hover:bg-[var(--bg-elevated)] disabled:opacity-30" onClick={() => dispatch({ type: 'movePage', from: i, to: i + 1 })}>
                    <ChevronDown className="h-3.5 w-3.5" />
                  </button>
                  <button type="button" title="Duplicate page" aria-label={`Duplicate page ${i + 1}`} className="rounded p-0.5 hover:bg-[var(--bg-elevated)]" onClick={() => dispatch({ type: 'duplicatePage', index: i })}>
                    <Copy className="h-3.5 w-3.5" />
                  </button>
                  <button type="button" title="Delete page" aria-label={`Delete page ${i + 1}`} disabled={count <= 1} className="rounded p-0.5 hover:bg-[var(--bg-elevated)] hover:text-red-600 disabled:opacity-30" onClick={() => dispatch({ type: 'deletePage', index: i })}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </span>
              )}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
