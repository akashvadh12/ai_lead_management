'use client';

import { FolderOpen, Loader2, Plus, Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { useToast } from '@/components/ui/toast';
import { useOrg } from '@/features/organizations/useOrg';
import { apiGet } from '@/lib/api/client';
import { brieflyApi, type SessionRecord } from '@/lib/briefly/api';
import { filterProjectOptions } from '@/lib/briefly/project-filter';
import { notifySql } from '@/lib/sqlSync';
import { cn } from '@/lib/utils';

interface ProjectOption {
  id: string;
  name: string;
  leadName: string;
}

interface LeadOption {
  id: string;
  name: string;
}

/** The search box appears once the project list is longer than this. */
const SEARCH_FROM = 6;

/**
 * "Move to project": pick an existing project, or create a new one right here, and move the
 * session into it. Works for sessions with no project and for re-assigning ones that have one.
 */
export function MoveSessionDialog({
  open,
  onClose,
  orgId,
  session,
  onMoved,
}: {
  open: boolean;
  onClose: () => void;
  orgId: string;
  session: Pick<SessionRecord, 'id' | 'title'> & Partial<Pick<SessionRecord, 'projectId' | 'projectName' | 'leadId'>>;
  onMoved: (next: SessionRecord) => void;
}) {
  const { can } = useOrg();
  const { toast } = useToast();
  const [projects, setProjects] = useState<ProjectOption[] | null>(null);
  const [leads, setLeads] = useState<LeadOption[]>([]);
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [leadId, setLeadId] = useState(session.leadId ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const canCreate = can('projects.create');

  // Mounted only while open (see callers), so state starts fresh each time.
  useEffect(() => {
    let cancelled = false;
    apiGet<{ items: ProjectOption[] }>(`/organizations/${orgId}/projects?limit=200`)
      .then((res) => !cancelled && setProjects(res.items ?? []))
      .catch(() => !cancelled && setProjects([]));
    return () => {
      cancelled = true;
    };
  }, [orgId]);

  useEffect(() => {
    if (!creating || !can('leads.view')) return;
    let cancelled = false;
    apiGet<{ items: LeadOption[] }>(`/organizations/${orgId}/leads?archived=false&limit=200`)
      .then((res) => !cancelled && setLeads((res.items ?? []).map((l) => ({ id: l.id, name: l.name }))))
      .catch(() => !cancelled && setLeads([]));
    return () => {
      cancelled = true;
    };
  }, [creating, orgId, can]);

  const visible = useMemo(() => filterProjectOptions(projects ?? [], query), [projects, query]);

  async function submit() {
    setBusy(true);
    setError('');
    try {
      const body = creating
        ? { newProject: { name: newName.trim(), ...(leadId ? { leadId } : {}) } }
        : { projectId: selectedId };
      const next = await brieflyApi.moveSession(orgId, session.id, body);
      notifySql('meetings', 'analyses', 'projects', 'dashboard');
      toast(next.projectName ? `Moved to ${next.projectName}` : 'Session updated', 'success');
      onMoved(next);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not move the session.');
    } finally {
      setBusy(false);
    }
  }

  const canSubmit = creating ? newName.trim().length > 0 && Boolean(leadId) : Boolean(selectedId);

  return (
    <Modal
      open={open}
      onClose={() => {
        if (!busy) onClose();
      }}
      title="Move to project"
      subtitle={session.projectName ? `${session.title} · now in ${session.projectName}` : `${session.title} · not in a project`}
      footer={
        <>
          <Button type="button" variant="outline" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button type="button" onClick={() => void submit()} disabled={busy || !canSubmit}>
            {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {creating ? 'Create & move' : 'Move'}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        {creating ? (
          <div className="space-y-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-[var(--text-muted)]" htmlFor="move-new-project-name">
                New project name
              </label>
              <Input
                id="move-new-project-name"
                autoFocus
                maxLength={160}
                placeholder="e.g. Urgent client call"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-[var(--text-muted)]">Client</label>
              <Select value={leadId} onChange={(e) => setLeadId(e.target.value)}>
                <option value="">Choose a client…</option>
                {session.leadId && !leads.some((l) => l.id === session.leadId) && (
                  <option value={session.leadId}>Session client</option>
                )}
                {leads.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </Select>
            </div>
            <button
              type="button"
              className="text-xs font-medium text-[#2563eb] hover:underline"
              onClick={() => setCreating(false)}
              disabled={busy}
            >
              ← Back to existing projects
            </button>
          </div>
        ) : (
          <>
            {canCreate && (
              <button
                type="button"
                onClick={() => setCreating(true)}
                className="flex w-full items-center gap-3 rounded-xl border border-dashed border-[var(--border-strong)] px-3 py-2.5 text-left text-sm font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-elevated)]/60"
              >
                <Plus className="h-4 w-4 text-[#2563eb]" /> Create new project
              </button>
            )}
            {(projects?.length ?? 0) > SEARCH_FROM && (
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
                <Input
                  className="pl-9"
                  placeholder="Search projects or clients"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  aria-label="Search projects"
                />
              </div>
            )}
            {projects === null ? (
              <div className="flex items-center gap-2 py-6 text-sm text-[var(--text-muted)]">
                <Loader2 className="h-4 w-4 animate-spin" /> Loading projects…
              </div>
            ) : visible.length === 0 ? (
              <div className="py-6 text-center text-sm text-[var(--text-muted)]">
                {projects.length === 0 ? 'No projects yet.' : 'No projects match your search.'}
              </div>
            ) : (
              <ul className="max-h-72 space-y-1 overflow-y-auto" role="listbox" aria-label="Projects">
                {visible.map((p) => {
                  const current = p.id === session.projectId;
                  const selected = p.id === selectedId;
                  return (
                    <li key={p.id}>
                      <button
                        type="button"
                        role="option"
                        aria-selected={selected}
                        disabled={current}
                        onClick={() => setSelectedId(p.id)}
                        className={cn(
                          'flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left text-sm transition-colors',
                          selected
                            ? 'border-[#2563eb] bg-[#2563eb]/8'
                            : 'border-transparent hover:bg-[var(--bg-elevated)]/60',
                          current && 'cursor-default opacity-60',
                        )}
                      >
                        <FolderOpen className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium text-[var(--text-primary)]">{p.name}</span>
                          {p.leadName && <span className="block truncate text-xs text-[var(--text-muted)]">{p.leadName}</span>}
                        </span>
                        {current && <span className="text-xs text-[var(--text-muted)]">Current</span>}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </>
        )}
        {error && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700 dark:bg-red-950/40 dark:text-red-300">
            {error}
          </p>
        )}
      </div>
    </Modal>
  );
}
