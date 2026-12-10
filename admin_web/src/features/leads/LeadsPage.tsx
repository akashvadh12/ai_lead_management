'use client';

import { Archive, ArchiveRestore, MessageSquarePlus, Pencil, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';

import { RemoteUpdateBanner } from '@/components/briefly/RemoteUpdateBanner';
import { useRemoteEntityConflict } from '@/hooks/useRemoteEntityConflict';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Input, Select, Textarea } from '@/components/ui/input';
import { Drawer, Modal } from '@/components/ui/modal';
import { PageLoader } from '@/components/ui/page-loader';
import { useToast } from '@/components/ui/toast';
import { useAuth } from '@/features/auth/useAuth';
import type { OrgMemberDoc } from '@/features/organizations/types';
import { useOrg } from '@/features/organizations/useOrg';
import { useDebounce } from '@/hooks/useDebounce';
import { apiDelete, apiGet, apiPatch, apiPost } from '@/lib/api/client';
import { formatDate } from '@/lib/formatters';
import { notifySql, subscribeSql } from '@/lib/sqlSync';

const LEAD_STATUSES = ['new', 'contacted', 'discussion', 'proposal', 'negotiation', 'converted', 'lost'] as const;
const LEAD_PRIORITIES = ['low', 'medium', 'high', 'urgent'] as const;
const LEAD_SOURCES = ['website', 'referral', 'social_media', 'whatsapp', 'phone', 'email', 'event', 'advertisement', 'other'] as const;

interface LeadRow {
  id: string;
  name: string;
  companyName: string;
  contactPerson: string;
  email: string;
  phone: string;
  whatsapp: string;
  source: string;
  status: string;
  priority: string;
  assignedTo: string | null;
  assignedToName: string | null;
  description: string;
  tags: string[];
  archived: boolean;
  updatedAt?: string | null;
}

interface LeadNote {
  id: string;
  content: string;
  authorId: string;
  authorName: string;
  createdAt?: string | null;
}

const EMPTY_FORM = {
  name: '',
  companyName: '',
  contactPerson: '',
  email: '',
  phone: '',
  whatsapp: '',
  source: 'website',
  status: 'new',
  priority: 'medium',
  assignedTo: '',
  description: '',
  tags: '',
};

export function LeadsPage() {
  const { user } = useAuth();
  const { activeOrgId, can } = useOrg();
  const { toast } = useToast();
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname() || '/leads';

  const [rows, setRows] = useState<LeadRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [members, setMembers] = useState<OrgMemberDoc[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [showArchived, setShowArchived] = useState(false);

  const [modalOpen, setModalOpen] = useState(() => searchParams?.get('new') === '1');
  const [editingLead, setEditingLead] = useState<LeadRow | null>(null);
  const [formDirty, setFormDirty] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const [selectedLead, setSelectedLead] = useState<LeadRow | null>(null);
  const [notes, setNotes] = useState<LeadNote[]>([]);
  const [noteText, setNoteText] = useState('');
  const [addingNote, setAddingNote] = useState(false);
  const [confirmDeleteLead, setConfirmDeleteLead] = useState<LeadRow | null>(null);
  const [confirmDeleteNoteId, setConfirmDeleteNoteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const debouncedSearch = useDebounce(search.trim().toLowerCase(), 200);

  const loadLeads = useCallback(async () => {
    if (!activeOrgId) {
      setRows([]);
      setSelectedLead(null);
      setNotes([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await apiGet<{
        items: Array<{
          id: string;
          name: string;
          companyName: string;
          contactPerson: string;
          email: string;
          phone: string;
          whatsapp: string;
          source: string;
          status: string;
          priority: string;
          assignedToUid: string | null;
          assignedToName: string | null;
          description: string;
          tags: string[];
          archived: boolean;
          updatedAt?: string | null;
        }>;
      }>(`/organizations/${activeOrgId}/leads?archived=${String(showArchived)}&limit=200`);
      const next: LeadRow[] = (res.items ?? []).map((l) => ({
        id: l.id,
        name: l.name,
        companyName: l.companyName,
        contactPerson: l.contactPerson,
        email: l.email,
        phone: l.phone,
        whatsapp: l.whatsapp,
        source: l.source,
        status: l.status,
        priority: l.priority,
        assignedTo: l.assignedToUid ?? null,
        assignedToName: l.assignedToName ?? null,
        description: l.description,
        tags: l.tags ?? [],
        archived: l.archived,
        updatedAt: l.updatedAt,
      }));
      setRows(next);
      setSelectedLead((prev) => (prev ? (next.find((n) => n.id === prev.id) ?? null) : null));
    } catch {
      setRows([]);
      setSelectedLead(null);
      setNotes([]);
    } finally {
      setLoading(false);
    }
  }, [activeOrgId, showArchived]);

  useEffect(() => {
    void loadLeads();
    return subscribeSql('leads', () => void loadLeads());
  }, [loadLeads]);

  const loadMembers = useCallback(async () => {
    if (!activeOrgId || !can('members.view')) return;
    apiGet<{
      members: Array<{
        userId: string;
        name: string;
        email: string;
        role: OrgMemberDoc['role'];
        status: OrgMemberDoc['status'];
      }>;
    }>(`/organizations/${activeOrgId}/members`)
      .then((res) =>
        setMembers(
          (res.members ?? [])
            .filter((m) => m.status === 'active')
            .map((m) => ({
              id: m.userId,
              userId: m.userId,
              name: m.name,
              email: m.email,
              role: m.role,
              status: m.status,
            })),
        ),
      )
      .catch(() => {});
  }, [activeOrgId, can]);

  useEffect(() => {
    void loadMembers();
    return subscribeSql('team', () => void loadMembers());
  }, [loadMembers]);

  const loadNotes = useCallback(async () => {
    if (!activeOrgId || !selectedLead) {
      setNotes([]);
      return;
    }
    try {
      const detail = await apiGet<{ notes?: LeadNote[] }>(
        `/organizations/${activeOrgId}/leads/${selectedLead.id}`,
      );
      setNotes(detail.notes ?? []);
    } catch {}
  }, [activeOrgId, selectedLead]);

  useEffect(() => {
    void loadNotes();
    return subscribeSql('lead_notes', () => void loadNotes());
  }, [loadNotes]);

  const filtered = useMemo(() => {
    return rows.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (priorityFilter !== 'all' && r.priority !== priorityFilter) return false;
      if (!debouncedSearch) return true;
      return (
        r.name.toLowerCase().includes(debouncedSearch) ||
        r.companyName.toLowerCase().includes(debouncedSearch) ||
        r.contactPerson.toLowerCase().includes(debouncedSearch) ||
        (r.assignedToName ?? '').toLowerCase().includes(debouncedSearch)
      );
    });
  }, [rows, statusFilter, priorityFilter, debouncedSearch]);

  function openCreate() {
    setEditingLead(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  }

  const { hasRemoteUpdate: leadEditConflict, clearRemoteUpdate: clearLeadConflict } =
    useRemoteEntityConflict({
      active: modalOpen && Boolean(editingLead),
      entityType: 'lead',
      entityId: editingLead?.id,
      dirty: formDirty,
    });

  function openEdit(lead: LeadRow) {
    setEditingLead(lead);
    setForm({
      name: lead.name,
      companyName: lead.companyName,
      contactPerson: lead.contactPerson,
      email: lead.email,
      phone: lead.phone,
      whatsapp: lead.whatsapp,
      source: lead.source,
      status: lead.status,
      priority: lead.priority,
      assignedTo: lead.assignedTo ?? '',
      description: lead.description,
      tags: lead.tags.join(', '),
    });
    setFormDirty(false);
    clearLeadConflict();
    setModalOpen(true);
  }

  async function handleSaveLead(e: FormEvent) {
    e.preventDefault();
    if (!activeOrgId || !form.name.trim()) return;
    setSaving(true);
    try {
      const assignedMember = members.find((m) => m.userId === form.assignedTo);
      const tags = form.tags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 20);
      const assignedToUid = form.assignedTo ? form.assignedTo : null;
      const assignedToName = form.assignedTo ? (assignedMember?.name || assignedMember?.email || null) : null;

      const payload: Record<string, unknown> = {
        name: form.name.trim(),
        companyName: form.companyName.trim(),
        contactPerson: form.contactPerson.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        whatsapp: form.whatsapp.trim(),
        source: form.source,
        status: form.status,
        priority: form.priority,
        description: form.description.trim(),
        tags,
      };
      if (can('leads.assign')) {
        payload.assignedToUid = assignedToUid;
        payload.assignedToName = assignedToName;
      }

      if (editingLead) {
        await apiPatch(`/organizations/${activeOrgId}/leads/${editingLead.id}`, payload);
        toast('Lead updated', 'success');
      } else {
        await apiPost(`/organizations/${activeOrgId}/leads`, payload);
        toast('Lead created', 'success');
      }
      notifySql('leads');
      setModalOpen(false);
      if (searchParams?.get('new')) {
        router.replace(pathname);
      }
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to save lead', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function toggleArchive(lead: LeadRow) {
    if (!activeOrgId) return;
    try {
      await apiPatch(`/organizations/${activeOrgId}/leads/${lead.id}`, { archived: !lead.archived });
      notifySql('leads');
      toast(lead.archived ? 'Lead restored' : 'Lead archived', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Archive action failed', 'error');
    }
  }

  async function handleDeleteLead(lead: LeadRow) {
    if (!activeOrgId) return;
    setDeleting(true);
    try {
      await apiDelete(`/organizations/${activeOrgId}/leads/${lead.id}`);
      notifySql('leads', 'projects', 'activity');
      toast('Lead permanently deleted', 'success');
      setConfirmDeleteLead(null);
      setSelectedLead(null);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Delete failed', 'error');
    } finally {
      setDeleting(false);
    }
  }

  async function handleAddNote(e: FormEvent) {
    e.preventDefault();
    if (!activeOrgId || !user || !selectedLead || !noteText.trim()) return;
    setAddingNote(true);
    try {
      await apiPost(`/organizations/${activeOrgId}/leads/${selectedLead.id}/notes`, {
        content: noteText.trim(),
      });
      setNoteText('');
      notifySql('lead_notes');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not add note', 'error');
    } finally {
      setAddingNote(false);
    }
  }

  async function handleDeleteNote(noteId: string) {
    if (!activeOrgId || !selectedLead) return;
    setDeleting(true);
    try {
      await apiDelete(`/organizations/${activeOrgId}/leads/${selectedLead.id}/notes/${noteId}`);
      notifySql('lead_notes');
      setConfirmDeleteNoteId(null);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not delete note', 'error');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">Leads</h1>
          <p className="text-sm text-[var(--text-muted)]">
            Client pipeline, assignments, internal notes, and archiving.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant={showArchived ? 'solid' : 'outline'}
            onClick={() => setShowArchived((s) => !s)}
          >
            {showArchived ? <ArchiveRestore className="h-3.5 w-3.5" /> : <Archive className="h-3.5 w-3.5" />}
            {showArchived ? 'Viewing Archived' : 'Archived'}
          </Button>
          {can('leads.create') && (
            <Button size="sm" onClick={openCreate}>
              <Plus className="h-3.5 w-3.5" />
              New Lead
            </Button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="w-full sm:w-72">
          <Input
            placeholder="Search leads, company, assignee…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Select className="w-40" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="all">All statuses</option>
          {LEAD_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s.replace('_', ' ')}
            </option>
          ))}
        </Select>
        <Select className="w-40" value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)}>
          <option value="all">All priorities</option>
          {LEAD_PRIORITIES.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </Select>
        {(search || statusFilter !== 'all' || priorityFilter !== 'all') && (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setSearch('');
              setStatusFilter('all');
              setPriorityFilter('all');
            }}
          >
            <RotateCcw className="h-3.5 w-3.5" /> Clear filters
          </Button>
        )}
      </div>

      {loading && rows.length === 0 ? (
        <PageLoader sublabel="Loading leads and pipeline records" />
      ) : (
      <Card>
        <CardHeader>
          <CardTitle>
            {showArchived ? 'Archived Leads' : 'Active Leads'} ({filtered.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[var(--border-subtle)] text-xs uppercase text-[var(--text-muted)]">
              <tr>
                <th className="py-2 pr-4">Lead</th>
                <th className="py-2 pr-4">Company</th>
                <th className="py-2 pr-4">Status</th>
                <th className="py-2 pr-4">Priority</th>
                <th className="py-2 pr-4">Assigned</th>
                <th className="py-2 pr-4">Updated</th>
                <th className="py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {filtered.map((lead) => (
                <tr
                  key={lead.id}
                  onClick={() => setSelectedLead(lead)}
                  className="cursor-pointer transition-colors hover:bg-[var(--bg-elevated)]/50"
                >
                  <td className="py-3 pr-4">
                    <button
                      type="button"
                      onClick={() => setSelectedLead(lead)}
                      className="cursor-pointer text-left font-semibold text-[var(--text-primary)] hover:text-[#2563eb] hover:underline"
                    >
                      {lead.name}
                    </button>
                  </td>
                  <td className="py-3 pr-4 text-[var(--text-muted)]">{lead.companyName || '—'}</td>
                  <td className="py-3 pr-4">
                    <Badge tone={lead.status === 'converted' ? 'success' : lead.status === 'lost' ? 'danger' : 'brand'}>
                      {lead.status}
                    </Badge>
                  </td>
                  <td className="py-3 pr-4">
                    <Badge
                      tone={lead.priority === 'urgent' || lead.priority === 'high' ? 'warning' : 'neutral'}
                    >
                      {lead.priority}
                    </Badge>
                  </td>
                  <td className="py-3 pr-4 text-[var(--text-muted)]">{lead.assignedToName || 'Unassigned'}</td>
                  <td className="py-3 pr-4 text-xs text-[var(--text-muted)]">{formatDate(lead.updatedAt)}</td>
                  <td className="py-3 text-right" onClick={(e) => e.stopPropagation()}>
                    <div className="inline-flex items-center gap-1">
                      {can('leads.update') && (
                        <Button variant="ghost" size="sm" onClick={() => openEdit(lead)} title="Edit" aria-label={`Edit ${lead.name}`}>
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                      )}
                      {can('leads.archive') && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => void toggleArchive(lead)}
                          title={lead.archived ? 'Restore' : 'Archive'}
                          aria-label={`${lead.archived ? 'Restore' : 'Archive'} ${lead.name}`}
                        >
                          {lead.archived ? <ArchiveRestore className="h-3.5 w-3.5" /> : <Archive className="h-3.5 w-3.5" />}
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-[var(--text-muted)]">
                    No leads match your filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingLead ? 'Edit Lead' : 'New Lead'}
        subtitle="Capture client details, pipeline status, and ownership."
        maxWidth="max-w-xl"
      >
        <form
          onSubmit={handleSaveLead}
          onChange={() => setFormDirty(true)}
          className="space-y-4"
        >
          <RemoteUpdateBanner
            show={leadEditConflict}
            label="This lead was updated on another device."
            onReload={() => {
              const latest = editingLead ? rows.find((r) => r.id === editingLead.id) : null;
              if (latest) openEdit(latest);
            }}
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label htmlFor="lead-name" className="text-xs font-medium text-[var(--text-muted)]">Lead Name *</label>
              <Input
                id="lead-name"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Acme Health Portal"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="lead-company" className="text-xs font-medium text-[var(--text-muted)]">Company</label>
              <Input
                id="lead-company"
                value={form.companyName}
                onChange={(e) => setForm({ ...form, companyName: e.target.value })}
                placeholder="Acme Pvt Ltd"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="lead-contact-person" className="text-xs font-medium text-[var(--text-muted)]">Contact Person</label>
              <Input id="lead-contact-person" value={form.contactPerson} onChange={(e) => setForm({ ...form, contactPerson: e.target.value })} />
            </div>
            <div className="space-y-1">
              <label htmlFor="lead-email" className="text-xs font-medium text-[var(--text-muted)]">Email</label>
              <Input id="lead-email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
            <div className="space-y-1">
              <label htmlFor="lead-phone" className="text-xs font-medium text-[var(--text-muted)]">Phone</label>
              <Input id="lead-phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </div>
            <div className="space-y-1">
              <label htmlFor="lead-whatsapp" className="text-xs font-medium text-[var(--text-muted)]">WhatsApp</label>
              <Input id="lead-whatsapp" value={form.whatsapp} onChange={(e) => setForm({ ...form, whatsapp: e.target.value })} />
            </div>
            <div className="space-y-1">
              <label htmlFor="lead-source" className="text-xs font-medium text-[var(--text-muted)]">Source</label>
              <Select id="lead-source" value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })}>
                {LEAD_SOURCES.map((s) => (
                  <option key={s} value={s}>
                    {s.replace('_', ' ')}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1">
              <label htmlFor="lead-status" className="text-xs font-medium text-[var(--text-muted)]">Status</label>
              <Select id="lead-status" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                {LEAD_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1">
              <label htmlFor="lead-priority" className="text-xs font-medium text-[var(--text-muted)]">Priority</label>
              <Select id="lead-priority" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
                {LEAD_PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </Select>
            </div>
            {can('leads.assign') && (
              <div className="space-y-1">
                <label htmlFor="lead-assigned-to" className="text-xs font-medium text-[var(--text-muted)]">Assign To</label>
                <Select id="lead-assigned-to" value={form.assignedTo} onChange={(e) => setForm({ ...form, assignedTo: e.target.value })}>
                  <option value="">Unassigned</option>
                  {members.map((m) => (
                    <option key={m.userId} value={m.userId}>
                      {m.name || m.email}
                    </option>
                  ))}
                </Select>
              </div>
            )}
          </div>

          <div className="space-y-1">
            <label htmlFor="lead-tags" className="text-xs font-medium text-[var(--text-muted)]">Tags (comma separated)</label>
            <Input
              id="lead-tags"
              value={form.tags}
              onChange={(e) => setForm({ ...form, tags: e.target.value })}
              placeholder="mobile-app, healthcare, urgent"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="lead-description" className="text-xs font-medium text-[var(--text-muted)]">Description</label>
            <Textarea
              id="lead-description"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Client requirements and context…"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving…' : editingLead ? 'Save Changes' : 'Create Lead'}
            </Button>
          </div>
        </form>
      </Modal>

      <Drawer
        open={Boolean(selectedLead)}
        onClose={() => setSelectedLead(null)}
        title={selectedLead?.name ?? ''}
        subtitle={selectedLead?.companyName || selectedLead?.contactPerson || 'Lead Details'}
        headerActions={
          selectedLead && (
            <>
              {can('leads.update') && (
                <Button size="sm" variant="outline" onClick={() => openEdit(selectedLead)}>
                  <Pencil className="h-3.5 w-3.5" /> Edit
                </Button>
              )}
              {can('leads.delete') && (
                <Button size="sm" variant="destructive" onClick={() => setConfirmDeleteLead(selectedLead)}>
                  <Trash2 className="h-3.5 w-3.5" /> Delete
                </Button>
              )}
            </>
          )
        }
      >
        {selectedLead && (
          <div className="space-y-6">
            <div className="flex flex-wrap gap-2">
              <Badge tone="brand">{selectedLead.status}</Badge>
              <Badge tone="warning">{selectedLead.priority}</Badge>
              <Badge tone="neutral">{selectedLead.source}</Badge>
              {selectedLead.archived && <Badge tone="danger">Archived</Badge>}
              {selectedLead.tags.map((t) => (
                <Badge key={t} tone="magenta">
                  {t}
                </Badge>
              ))}
            </div>

            <div className="grid gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 p-4 text-sm sm:grid-cols-2">
              <div>
                <span className="text-xs text-[var(--text-muted)]">Contact Person</span>
                <div className="font-medium text-[var(--text-primary)]">{selectedLead.contactPerson || '—'}</div>
              </div>
              <div>
                <span className="text-xs text-[var(--text-muted)]">Assigned Member</span>
                <div className="font-medium text-[var(--text-primary)]">
                  {selectedLead.assignedToName || 'Unassigned'}
                </div>
              </div>
              <div>
                <span className="text-xs text-[var(--text-muted)]">Email</span>
                <div className="font-medium text-[var(--text-primary)]">{selectedLead.email || '—'}</div>
              </div>
              <div>
                <span className="text-xs text-[var(--text-muted)]">Phone / WhatsApp</span>
                <div className="font-medium text-[var(--text-primary)]">
                  {[selectedLead.phone, selectedLead.whatsapp].filter(Boolean).join(' / ') || '—'}
                </div>
              </div>
            </div>

            {selectedLead.description && (
              <div>
                <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                  Description
                </h3>
                <p className="whitespace-pre-wrap text-sm text-[var(--text-primary)]">{selectedLead.description}</p>
              </div>
            )}

            <div className="space-y-3 border-t border-[var(--border-subtle)] pt-4">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                Internal Notes ({notes.length})
              </h3>
              {can('leads.notes') && (
                <form onSubmit={handleAddNote} className="space-y-2">
                  <Textarea
                    placeholder="Add an internal follow-up note…"
                    value={noteText}
                    onChange={(e) => setNoteText(e.target.value)}
                  />
                  <Button type="submit" size="sm" disabled={addingNote || !noteText.trim()}>
                    <MessageSquarePlus className="h-3.5 w-3.5" />
                    {addingNote ? 'Posting…' : 'Add Note'}
                  </Button>
                </form>
              )}
              <div className="space-y-2">
                {notes.map((n) => (
                  <div
                    key={n.id}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 text-sm"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                      <span className="font-semibold text-[var(--text-primary)]">{n.authorName}</span>
                      <div className="flex items-center gap-2">
                        <span>{formatDate(n.createdAt)}</span>
                        {(n.authorId === user?.uid || can('leads.delete')) && (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteNoteId(n.id)}
                            className="cursor-pointer text-[#d42a4f] hover:underline"
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </div>
                    <p className="mt-1 whitespace-pre-wrap text-[var(--text-primary)]">{n.content}</p>
                  </div>
                ))}
                {notes.length === 0 && (
                  <p className="text-xs text-[var(--text-muted)]">No internal notes yet.</p>
                )}
              </div>
            </div>
          </div>
        )}
      </Drawer>

      <ConfirmDialog
        open={Boolean(confirmDeleteLead)}
        onClose={() => setConfirmDeleteLead(null)}
        title="Delete lead permanently?"
        description={
          confirmDeleteLead
            ? `Permanently delete "${confirmDeleteLead.name}" and all of its internal notes and linked projects? This cannot be undone.`
            : ''
        }
        confirmLabel="Delete lead"
        busy={deleting}
        onConfirm={async () => {
          if (confirmDeleteLead) await handleDeleteLead(confirmDeleteLead);
        }}
      />

      <ConfirmDialog
        open={Boolean(confirmDeleteNoteId)}
        onClose={() => setConfirmDeleteNoteId(null)}
        title="Delete internal note?"
        description="This note will be permanently removed from the lead history."
        confirmLabel="Delete note"
        busy={deleting}
        onConfirm={async () => {
          if (confirmDeleteNoteId) await handleDeleteNote(confirmDeleteNoteId);
        }}
      />
    </div>
  );
}
