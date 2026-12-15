'use client';

import { ChevronDown, ChevronUp, GripVertical, ListTree, X } from 'lucide-react';
import { useMemo, useState } from 'react';

import type { EditorAction } from '@/lib/pdfdoc/editor/state';
import { listStructure } from '@/lib/pdfdoc/structure';
import { isTranscriptKey } from '@/lib/pdfdoc/transcripts';
import type { PageDoc } from '@/lib/pdfdoc/types';
import { cn } from '@/lib/utils';

/** The PDF's sections (summary, requirements…): switch each on or off, move it up or down (drag on desktop). The transcript is not listed: it is opted into when exporting. */
export function StructurePanel({
  doc,
  dispatch,
  readOnly,
  touch = false,
  onClose,
}: {
  doc: PageDoc;
  dispatch: (a: EditorAction) => void;
  readOnly: boolean;
  /** Coarse pointer: HTML drag-and-drop does not work on touch, so only the arrows are offered. */
  touch?: boolean;
  onClose: () => void;
}) {
  const all = useMemo(() => listStructure(doc), [doc]);
  const items = useMemo(() => all.filter((s) => !isTranscriptKey(s.key)), [all]);
  /** Position in the full list (the transcript is in it, just not shown here). */
  const slot = (key: string) => all.findIndex((s) => s.key === key);
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const [dropAt, setDropAt] = useState<number | null>(null);
  const on = items.filter((i) => !i.hidden).length;

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-3 py-2">
        <span className="flex items-center gap-1.5 text-[13px] font-semibold">
          <ListTree className="h-4 w-4 text-[#2563eb]" /> Sections
        </span>
        <button type="button" onClick={onClose} aria-label="Close sections" className="rounded-lg p-1 text-[var(--text-muted)] hover:bg-[var(--bg-elevated)]">
          <X className="h-4 w-4" />
        </button>
      </div>
      <p className="px-3 pt-2 pb-1 text-[11px] text-[var(--text-muted)]">
        {on} of {items.length} in the PDF. Switch a section off to leave it out; move it to change the order.
      </p>
      {items.length === 0 ? (
        <p className="px-3 py-4 text-[12px] text-[var(--text-muted)]">This document has no generated sections.</p>
      ) : (
        <ol className="flex-1 space-y-1.5 overflow-y-auto px-3 py-2" aria-label="Sections">
          {items.map((s, i) => (
            <li
              key={s.key}
              draggable={!readOnly && !touch}
              onDragStart={(e) => {
                setDragFrom(i);
                e.dataTransfer.effectAllowed = 'move';
                e.dataTransfer.setData('text/plain', s.key);
              }}
              onDragOver={(e) => {
                if (dragFrom === null) return;
                e.preventDefault();
                setDropAt(i);
              }}
              onDrop={(e) => {
                e.preventDefault();
                if (dragFrom !== null && dragFrom !== i) dispatch({ type: 'moveSection', key: items[dragFrom]!.key, to: slot(items[i]!.key) });
                setDragFrom(null);
                setDropAt(null);
              }}
              onDragEnd={() => {
                setDragFrom(null);
                setDropAt(null);
              }}
              className={cn(
                'flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-1.5 py-1.5',
                dragFrom === i && 'opacity-40',
                dropAt === i && dragFrom !== null && dragFrom !== i && 'border-[#2563eb]',
              )}
            >
              {!touch && !readOnly && <GripVertical className="h-4 w-4 shrink-0 cursor-grab text-[var(--text-muted)]" aria-hidden="true" />}
              <span className={cn('min-w-0 flex-1 truncate text-[13px]', s.hidden && 'text-[var(--text-muted)] line-through')} title={s.title}>
                {s.title}
              </span>
              {!readOnly && (
                <>
                  <button
                    type="button"
                    aria-label={`Move ${s.title} up`}
                    title="Move up"
                    disabled={i === 0}
                    className={cn('rounded p-1 hover:bg-[var(--bg-elevated)] disabled:opacity-30', touch && 'p-2')}
                    onClick={() => dispatch({ type: 'moveSection', key: s.key, to: slot(items[i - 1]!.key) })}
                  >
                    <ChevronUp className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Move ${s.title} down`}
                    title="Move down"
                    disabled={i === items.length - 1}
                    className={cn('rounded p-1 hover:bg-[var(--bg-elevated)] disabled:opacity-30', touch && 'p-2')}
                    onClick={() => dispatch({ type: 'moveSection', key: s.key, to: slot(items[i + 1]!.key) })}
                  >
                    <ChevronDown className="h-4 w-4" />
                  </button>
                </>
              )}
              <button
                type="button"
                role="switch"
                aria-checked={!s.hidden}
                aria-label={`${s.title} in the PDF`}
                title={s.hidden ? 'Show in PDF' : 'Hide from PDF'}
                disabled={readOnly}
                onClick={() => dispatch({ type: 'setSectionHidden', key: s.key, hidden: !s.hidden })}
                className={cn('relative h-5 w-9 shrink-0 rounded-full transition disabled:opacity-50', s.hidden ? 'bg-[var(--border-subtle)]' : 'bg-[#2563eb]')}
              >
                <span className={cn('absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform', !s.hidden && 'translate-x-4')} />
              </button>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
