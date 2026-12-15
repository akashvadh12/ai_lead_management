'use client';

import { Bookmark, History, Loader2, Pencil, RotateCcw, X } from 'lucide-react';
import { useEffect, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import type { DocumentPersistence, RevisionSummary } from '@/lib/pdfdoc/editor/persistence';
import { withTranscripts } from '@/lib/pdfdoc/transcripts';
import type { PageDoc } from '@/lib/pdfdoc/types';
import { cn } from '@/lib/utils';
import { PagePreview } from './PagePreview';

const REASON: Record<string, string> = { create: 'Created', save: 'Saved', restore: 'Restored', ai_sync: 'AI update' };

function when(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
}

/** Past versions with timestamps; preview one, name it, and restore it as a new version. */
export function HistoryPanel({
  persistence,
  currentRevision,
  canRestore,
  onRestore,
  onClose,
  resolveAsset,
  canLabel = false,
  refreshKey = 0,
}: {
  persistence: DocumentPersistence;
  currentRevision: number;
  canRestore: boolean;
  onRestore: (revision: number) => Promise<void>;
  onClose: () => void;
  resolveAsset: (assetId: string) => string | undefined;
  /** May name versions (documents.edit and a persistence that supports it). */
  canLabel?: boolean;
  /** Bump to reload the list (e.g. after "Save named version" in the toolbar). */
  refreshKey?: number;
}) {
  const [namedOnly, setNamedOnly] = useState(false);
  const [naming, setNaming] = useState<{ revision: number; text: string } | null>(null);
  const [savingName, setSavingName] = useState(false);
  const [items, setItems] = useState<RevisionSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [preview, setPreview] = useState<{ revision: number; doc: PageDoc } | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [confirm, setConfirm] = useState<number | null>(null);
  const [restoring, setRestoring] = useState(false);

  useEffect(() => {
    let cancelled = false;
    persistence
      .listRevisions()
      .then((list) => {
        if (cancelled) return;
        setItems(list);
        setError(null);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Could not load the history.');
      });
    return () => {
      cancelled = true;
    };
  }, [persistence, currentRevision, refreshKey]);

  async function saveLabel(revision: number, label: string | null) {
    if (!persistence.labelRevision) return;
    setSavingName(true);
    try {
      const res = await persistence.labelRevision(revision, label);
      setItems((list) => list?.map((r) => (r.revision === revision ? { ...r, label: res.label } : r)) ?? list);
      setNaming(null);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not name this version.');
    } finally {
      setSavingName(false);
    }
  }

  const namedCount = items?.filter((r) => r.label).length ?? 0;
  const shown = items && namedOnly ? items.filter((r) => r.label) : items;

  async function select(revision: number) {
    setSelected(revision);
    if (preview?.revision === revision) return;
    setPreviewing(true);
    try {
      setPreview({ revision, doc: withTranscripts(await persistence.getRevision(revision), false) });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not open this version.');
    } finally {
      setPreviewing(false);
    }
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-4 py-2.5">
        <span className="flex items-center gap-1.5 text-[13px] font-semibold">
          <History className="h-4 w-4 text-[#2563eb]" /> Version history
        </span>
        <button type="button" onClick={onClose} aria-label="Close history" className="rounded-lg p-1 text-[var(--text-muted)] hover:bg-[var(--bg-elevated)]">
          <X className="h-4 w-4" />
        </button>
      </div>
      {items && (
        <div className="flex items-center gap-1 border-b border-[var(--border-subtle)] px-3 py-1.5" role="group" aria-label="Filter versions">
          {([
            [false, `All (${items.length})`],
            [true, `Named only (${namedCount})`],
          ] as const).map(([v, label]) => (
            <button
              key={String(v)}
              type="button"
              aria-pressed={namedOnly === v}
              onClick={() => setNamedOnly(v)}
              className={cn('rounded-md px-2 py-1 text-[11px] font-medium', namedOnly === v ? 'bg-[#2563eb]/10 text-[#2563eb]' : 'text-[var(--text-muted)] hover:bg-[var(--bg-elevated)]')}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      {error && <div className="mx-4 mt-3 rounded-lg bg-red-500/10 px-3 py-2 text-[12px] text-red-600">{error}</div>}
      {!items && !error && (
        <div className="flex items-center gap-2 px-4 py-6 text-[12px] text-[var(--text-muted)]">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading versions…
        </div>
      )}
      {shown && (
        <ul className="flex-1 space-y-1 overflow-y-auto px-2 py-2" data-testid="history-list">
          {shown.map((r) => {
            const isCurrent = r.revision === currentRevision;
            const open = selected === r.revision;
            return (
              <li key={r.revision}>
                <button
                  type="button"
                  onClick={() => void select(r.revision)}
                  className={cn(
                    'w-full rounded-lg px-3 py-2 text-left transition',
                    open ? 'bg-[#2563eb]/10' : 'hover:bg-[var(--bg-elevated)]',
                    r.label && !open && 'border-l-2 border-amber-500 bg-amber-500/5',
                  )}
                >
                  {r.label && (
                    <div className="mb-0.5 flex items-center gap-1.5" data-testid="named-version">
                      <Bookmark className="h-3.5 w-3.5 shrink-0 fill-amber-500 text-amber-500" />
                      <span className="truncate text-[12.5px] font-semibold text-[var(--text-primary)]">{r.label}</span>
                    </div>
                  )}
                  <div className="flex items-center justify-between gap-2">
                    <span className={cn('text-[12px] font-medium', r.label ? 'text-[var(--text-muted)]' : 'text-[var(--text-primary)]')}>
                      {REASON[r.reason] ?? r.reason}
                      {r.restoredFrom ? ` v${r.restoredFrom}` : ''}
                    </span>
                    <span className="font-mono text-[10px] text-[var(--text-muted)]">v{r.revision}</span>
                  </div>
                  <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
                    <span>{when(r.createdAt)}</span>
                    {r.createdBy && <span className="truncate">· {r.createdBy}</span>}
                    {isCurrent && <span className="ml-auto rounded bg-emerald-500/15 px-1.5 text-[10px] font-semibold text-emerald-600">Current</span>}
                  </div>
                </button>
                {open && (
                  <div className="space-y-2 px-3 pt-1 pb-3">
                    {canLabel && persistence.labelRevision && (
                      naming?.revision === r.revision ? (
                        <form
                          className="flex items-center gap-1"
                          onSubmit={(e) => {
                            e.preventDefault();
                            void saveLabel(r.revision, naming.text.trim() || null);
                          }}
                        >
                          <Input aria-label="Version name" autoFocus maxLength={80} className="h-8 text-[12px]" placeholder="e.g. Sent to client" value={naming.text} onChange={(e) => setNaming({ revision: r.revision, text: e.target.value })} />
                          <Button size="sm" type="submit" variant="default" disabled={savingName}>
                            {savingName ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Save'}
                          </Button>
                        </form>
                      ) : (
                        <div className="flex items-center gap-2">
                          <button type="button" className="inline-flex items-center gap-1 text-[11px] font-medium text-[#2563eb]" onClick={() => setNaming({ revision: r.revision, text: r.label ?? '' })}>
                            <Pencil className="h-3 w-3" /> {r.label ? 'Rename' : 'Name this version'}
                          </button>
                          {r.label && (
                            <button type="button" className="text-[11px] text-[var(--text-muted)] hover:text-red-600" disabled={savingName} onClick={() => void saveLabel(r.revision, null)}>
                              Remove name
                            </button>
                          )}
                        </div>
                      )
                    )}
                    {previewing || preview?.revision !== r.revision ? (
                      <div className="flex items-center gap-2 py-4 text-[11px] text-[var(--text-muted)]">
                        <Loader2 className="h-3.5 w-3.5 animate-spin" /> Opening…
                      </div>
                    ) : (
                      <>
                        <div className="flex gap-2 overflow-x-auto pb-1">
                          {preview.doc.pages.slice(0, 3).map((p) => (
                            <div key={p.id} className="shrink-0 rounded border border-[var(--border-subtle)]">
                              <PagePreview page={p} theme={preview.doc.theme} width={92} resolveAsset={resolveAsset} />
                            </div>
                          ))}
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)]">
                          {preview.doc.pages.length} page(s){preview.doc.pages.length > 3 ? ' · first 3 shown' : ''}
                        </div>
                        {canRestore && !isCurrent && (
                          <Button size="sm" variant="outline" onClick={() => setConfirm(r.revision)}>
                            <RotateCcw className="h-3.5 w-3.5" /> Restore this version
                          </Button>
                        )}
                      </>
                    )}
                  </div>
                )}
              </li>
            );
          })}
          {!shown.length && <li className="px-3 py-4 text-[12px] text-[var(--text-muted)]">{namedOnly ? 'No named versions yet. Open a version and choose “Name this version”, or use “Save named version”.' : 'No versions yet.'}</li>}
        </ul>
      )}
      <ConfirmDialog
        open={confirm !== null}
        onClose={() => setConfirm(null)}
        tone="default"
        busy={restoring}
        title={`Restore version ${confirm ?? ''}?`}
        description="The document will go back to how it looked in that version. Your current version stays in the history, so you can undo this by restoring it again."
        confirmLabel="Restore"
        onConfirm={async () => {
          if (confirm === null) return;
          setRestoring(true);
          try {
            await onRestore(confirm);
            setConfirm(null);
            setSelected(null);
            setPreview(null);
          } finally {
            setRestoring(false);
          }
        }}
      />
    </div>
  );
}
