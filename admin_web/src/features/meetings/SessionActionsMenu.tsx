'use client';

import { FolderInput, FolderMinus, MoreVertical, Pencil, SquareArrowOutUpRight, Trash2 } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { useToast } from '@/components/ui/toast';
import { useAuth } from '@/features/auth/useAuth';
import { useOrg } from '@/features/organizations/useOrg';
import { apiDelete, apiGet, apiPatch } from '@/lib/api/client';
import { notifySql } from '@/lib/sqlSync';

interface ProjectOption {
  id: string;
  name: string;
  leadName?: string;
}

const MENU_WIDTH = 220;

/** The ⋮ button on a session row: open, move to a project, rename, delete. */
export function SessionActionsMenu({
  orgId,
  session,
  onOpen,
  onChanged,
  onDeleted,
}: {
  orgId: string;
  session: { id: string; title: string; projectId?: string | null; createdBy: string };
  onOpen: () => void;
  onChanged: () => void;
  onDeleted: (sessionId: string) => void;
}) {
  const { user, isSuperadmin } = useAuth();
  const { can } = useOrg();
  const { toast } = useToast();
  const [at, setAt] = useState<{ top: number; left: number } | null>(null);
  const [dialog, setDialog] = useState<'project' | 'rename' | 'delete' | null>(null);
  const [title, setTitle] = useState('');
  const [projects, setProjects] = useState<ProjectOption[] | null>(null);
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);

  // Same rules as the server.
  const mine = isSuperadmin || session.createdBy === user?.uid;
  const canEdit = mine || can('meetings.record');
  const canDelete = mine || can('projects.manage');
  const path = `/organizations/${orgId}/meetings/${session.id}`;

  async function change(run: () => Promise<unknown>, done: string, after: () => void) {
    setBusy(true);
    try {
      await run();
      notifySql('meetings', 'analyses', 'projects');
      toast(done, 'success');
      setDialog(null);
      after();
    } catch (e) {
      toast(e instanceof Error ? e.message : 'That did not work.', 'error');
    } finally {
      setBusy(false);
    }
  }

  function pickProject() {
    setDialog('project');
    setQuery('');
    setProjects(null);
    apiGet<{ items: ProjectOption[] }>(`/organizations/${orgId}/projects?limit=200`)
      .then((r) => setProjects(r.items ?? []))
      .catch((e) => {
        setProjects([]);
        toast(e instanceof Error ? e.message : 'Could not load projects.', 'error');
      });
  }

  const item = (icon: ReactNode, label: string, run: () => void, danger = false) => (
    <button
      type="button"
      role="menuitem"
      onClick={() => {
        setAt(null);
        run();
      }}
      className={`flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] hover:bg-[var(--bg-elevated)] ${
        danger ? 'text-[#d42a4f]' : 'text-[var(--text-primary)]'
      }`}
    >
      {icon}
      {label}
    </button>
  );

  const q = query.trim().toLowerCase();
  const shown = (projects ?? []).filter(
    (p) => p.id !== session.projectId && (!q || `${p.name} ${p.leadName ?? ''}`.toLowerCase().includes(q)),
  );

  return (
    // Clicks in the menu and dialogs must not also open the row behind them.
    <span onClick={(e) => e.stopPropagation()} className="inline-block text-left font-normal">
      <Button
        size="icon"
        variant="ghost"
        aria-label={`Options for ${session.title}`}
        aria-haspopup="menu"
        aria-expanded={at !== null}
        onClick={(e) => {
          const box = e.currentTarget.getBoundingClientRect();
          // Fixed position so scrolling containers cannot clip the menu; flips up near the bottom.
          const height = 210;
          setAt({
            top: box.bottom + height > window.innerHeight ? Math.max(8, box.top - height) : box.bottom + 4,
            left: Math.max(8, box.right - MENU_WIDTH),
          });
        }}
      >
        <MoreVertical className="h-4 w-4" />
      </Button>

      {at &&
        createPortal(
          <>
            <div className="fixed inset-0 z-40" onClick={() => setAt(null)} aria-hidden="true" />
            <div
              role="menu"
              style={{ top: at.top, left: at.left, width: MENU_WIDTH }}
              className="fixed z-50 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-1 shadow-xl"
            >
              {item(<SquareArrowOutUpRight className="h-4 w-4" />, 'Open', onOpen)}
              {canEdit &&
                item(<FolderInput className="h-4 w-4" />, session.projectId ? 'Move to another project' : 'Add to project', pickProject)}
              {canEdit &&
                session.projectId &&
                item(<FolderMinus className="h-4 w-4" />, 'Remove from project', () =>
                  void change(() => apiPatch(path, { projectId: null, leadId: null }), 'Removed from the project', onChanged),
                )}
              {canEdit &&
                item(<Pencil className="h-4 w-4" />, 'Rename', () => {
                  setTitle(session.title);
                  setDialog('rename');
                })}
              {canDelete && item(<Trash2 className="h-4 w-4" />, 'Delete', () => setDialog('delete'), true)}
            </div>
          </>,
          document.body,
        )}

      <Modal open={dialog === 'project'} onClose={() => setDialog(null)} title="Add to project" maxWidth="max-w-md">
        <div className="space-y-2">
          <Input placeholder="Search project or client…" value={query} onChange={(e) => setQuery(e.target.value)} />
          <div className="max-h-72 space-y-1 overflow-y-auto">
            {projects === null && <p className="py-4 text-center text-sm text-[var(--text-muted)]">Loading projects…</p>}
            {projects !== null && !shown.length && (
              <p className="py-4 text-center text-sm text-[var(--text-muted)]">No projects found.</p>
            )}
            {shown.map((p) => (
              <button
                key={p.id}
                type="button"
                disabled={busy}
                onClick={() => void change(() => apiPatch(path, { projectId: p.id }), `Added to ${p.name}`, onChanged)}
                className="block w-full cursor-pointer rounded-lg px-3 py-2 text-left hover:bg-[var(--bg-elevated)] disabled:opacity-50"
              >
                <span className="block text-sm font-medium text-[var(--text-primary)]">{p.name}</span>
                {p.leadName && <span className="block text-xs text-[var(--text-muted)]">{p.leadName}</span>}
              </button>
            ))}
          </div>
        </div>
      </Modal>

      <Modal open={dialog === 'rename'} onClose={() => setDialog(null)} title="Rename session" maxWidth="max-w-md">
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (title.trim()) void change(() => apiPatch(path, { title: title.trim() }), 'Renamed', onChanged);
          }}
        >
          <Input aria-label="Session name" maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} />
          <div className="flex justify-end">
            <Button type="submit" size="sm" disabled={busy || !title.trim()}>
              Save
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={dialog === 'delete'}
        onClose={() => setDialog(null)}
        title="Delete session?"
        description={`Permanently delete "${session.title}" along with its audio recording, transcript, and analysis? This cannot be undone.`}
        confirmLabel="Delete session"
        busy={busy}
        onConfirm={() => change(() => apiDelete(path), 'Session deleted', () => onDeleted(session.id))}
      />
    </span>
  );
}
