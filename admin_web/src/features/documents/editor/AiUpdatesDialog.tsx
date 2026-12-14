'use client';

import { Check, GitMerge, Sparkles, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import type { EditorAction } from '@/lib/pdfdoc/editor/state';
import type { PendingUpdate } from '@/lib/pdfdoc/sync';
import { cn } from '@/lib/utils';

function when(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
}

/**
 * "AI has an update" review: your version next to the new AI version for each box with a
 * pending update, with Accept (use AI), Merge (keep yours and add the new AI items) and
 * Dismiss (keep yours).
 */
export function AiUpdatesDialog({
  updates,
  focusId,
  readOnly,
  dispatch,
  onClose,
}: {
  updates: PendingUpdate[];
  focusId: string | null;
  readOnly: boolean;
  dispatch: (a: EditorAction) => void;
  onClose: () => void;
}) {
  const [activeId, setActiveId] = useState<string | null>(focusId);
  const active = useMemo(() => updates.find((u) => u.elementId === activeId) ?? updates[0] ?? null, [activeId, updates]);

  useEffect(() => {
    if (!updates.length) onClose();
  }, [onClose, updates.length]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  if (!active) return null;
  const act = (type: 'acceptAi' | 'mergeAi' | 'dismissAi') => {
    const idx = updates.findIndex((u) => u.elementId === active.elementId);
    const next = updates[idx + 1] ?? updates[idx - 1] ?? null;
    dispatch({ type, id: active.elementId });
    setActiveId(next?.elementId ?? null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label="AI updates" data-testid="ai-updates-dialog" className="flex max-h-[86vh] w-[min(980px,96vw)] flex-col overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] shadow-2xl">
        <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] px-4 py-3">
          <Sparkles className="h-4 w-4 text-[#2563eb]" />
          <h2 className="text-[14px] font-semibold">AI updates</h2>
          <span className="text-[12px] text-[var(--text-muted)]">
            {updates.length} {updates.length === 1 ? 'box has' : 'boxes have'} new AI content you have not reviewed
          </span>
          <div className="ml-auto flex items-center gap-1.5">
            {!readOnly && updates.length > 1 && (
              <Button size="sm" variant="outline" onClick={() => dispatch({ type: 'acceptAllAi' })}>
                <Check className="h-3.5 w-3.5" /> Accept all
              </Button>
            )}
            <Button variant="ghost" size="icon" aria-label="Close" onClick={onClose}>
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>
        <div className="flex min-h-0 flex-1">
          {updates.length > 1 && (
            <nav className="w-[210px] shrink-0 overflow-y-auto border-r border-[var(--border-subtle)] p-2">
              {updates.map((u) => (
                <button
                  key={u.elementId}
                  type="button"
                  onClick={() => setActiveId(u.elementId)}
                  className={cn('mb-0.5 w-full rounded-lg px-2.5 py-1.5 text-left text-[12px] hover:bg-[var(--bg-elevated)]', u.elementId === active.elementId && 'bg-[#2563eb]/10 text-[#2563eb]')}
                >
                  <span className="block truncate font-medium">{u.title}</span>
                  <span className="text-[10px] text-[var(--text-muted)]">Page {u.pageIndex + 1}</span>
                </button>
              ))}
            </nav>
          )}
          <div className="flex min-w-0 flex-1 flex-col p-4">
            <div className="mb-2 flex items-baseline gap-2">
              <h3 className="truncate text-[13px] font-semibold">{active.title}</h3>
              <span className="text-[11px] text-[var(--text-muted)]">
                Page {active.pageIndex + 1}
                {when(active.at) ? ` · updated ${when(active.at)}` : ''}
              </span>
            </div>
            <div className="grid min-h-0 flex-1 grid-cols-2 gap-3">
              <section className="flex min-h-0 flex-col rounded-xl border border-[var(--border-subtle)]">
                <h4 className="border-b border-[var(--border-subtle)] px-3 py-1.5 text-[11px] font-semibold text-[#d97706]">Your version</h4>
                <p data-testid="ai-compare-mine" className="min-h-[120px] flex-1 overflow-y-auto px-3 py-2 text-[12px] whitespace-pre-wrap">{active.mine}</p>
              </section>
              <section className="flex min-h-0 flex-col rounded-xl border border-[#2563eb]/40">
                <h4 className="border-b border-[#2563eb]/30 px-3 py-1.5 text-[11px] font-semibold text-[#2563eb]">New AI version</h4>
                <p data-testid="ai-compare-ai" className="min-h-[120px] flex-1 overflow-y-auto px-3 py-2 text-[12px] whitespace-pre-wrap">{active.ai}</p>
              </section>
            </div>
            {!readOnly && (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Button size="sm" variant="solid" onClick={() => act('acceptAi')} title="Replace your text with the new AI version">
                  <Check className="h-3.5 w-3.5" /> Accept
                </Button>
                <Button size="sm" variant="outline" onClick={() => act('mergeAi')} title="Keep your text and add the new AI items it does not have">
                  <GitMerge className="h-3.5 w-3.5" /> Merge
                </Button>
                <Button size="sm" variant="ghost" onClick={() => act('dismissAi')} title="Keep your text and ignore this AI update">
                  Dismiss
                </Button>
                <span className="text-[11px] text-[var(--text-muted)]">Merge keeps your text and adds the new AI items.</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
