import { httpsCallable } from 'firebase/functions';
import { Archive, ArchiveRestore, MessageSquarePlus, Pencil, Plus, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';

import { dataConnect, functions } from '@/app/firebase';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Select, Textarea } from '@/components/ui/input';
import { Drawer, Modal } from '@/components/ui/modal';
import { useToast } from '@/components/ui/toast';
import {
  addLeadNote,
  createLead,
  deleteLeadNote,
  listLeadNotes,
  listLeads,
  listOrgMembers,
  updateLead,
} from '@/dataconnect-generated';
import { useAuth } from '@/features/auth/useAuth';
import type { OrgMemberDoc } from '@/features/organizations/types';
import { useOrg } from '@/features/organizations/useOrg';
import { useDebounce } from '@/hooks/useDebounce';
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
  const { activeOrgId, member, can } = useOrg();
  const { toast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [rows, setRows] = useState<LeadRow[]>([]);
  const [members, setMembers] = useState<OrgMemberDoc[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [showArchived, setShowArchived] = useState(false);

  const [modalOpen, setModalOpen] = useState(() => searchParams.get('new') === '1');
  const [editingLead, setEditingLead] = useState<LeadRow | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const [selectedLead, setSelectedLead] = useState<LeadRow | null>(null);
  const [notes, setNotes] = useState<LeadNote[]>([]);
  const [noteText, setNoteText] = useState('');
  const [addingNote, setAddingNote] = useState(false);

  const debouncedSearch = useDebounce(search.trim().toLowerCase(), 200);

  const loadLeads = useCallback(async () => {
    if (!activeOrgId) return;
    try {
      const res = await listLeads(dataConnect, { organizationId: activeOrgId, archived: showArchived });
      const next: LeadRow[] = res.data.leads.map((l) => {
        let tags: string[] = [];
        try {
          const parsed = JSON.parse(l.tagsJson);
          if (Array.isArray(parsed)) tags = parsed.map(String);
        } catch {}
        return {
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
          tags,
          archived: l.archived,
          updatedAt: l.updatedAt,
        };
      });
      setRows(next);
      setSelectedLead((prev) => (prev ? (next.find((n) => n.id === prev.id) ?? null) : null));
    } catch {}
  }, [activeOrgId, showArchived]);

  useEffect(() => {
    void loadLeads();
    return subscribeSql('leads', () => void loadLeads());
  }, [loadLeads]);

  useEffect(() => {
    if (!activeOrgId || !can('members.view')) return;
    listOrgMembers(dataConnect, { organizationId: activeOrgId })
      .then((res) =>
        setMembers(
          res.data.organizationMembers
            .filter((m) => m.status === 'active')
            .map((m) => ({
              id: m.userUid,
              userId: m.userUid,
              name: m.name,
              email: m.email,
              role: m.role as OrgMemberDoc['role'],
              status: m.status as OrgMemberDoc['status'],
            })),
        ),
      )
      .catch(() => {});
  }, [activeOrgId, can]);

  const loadNotes = useCallback(async () => {
    if (!selectedLead) {
      setNotes([]);
      return;
    }
    try {
      const res = await listLeadNotes(dataConnect, { leadId: selectedLead.id });
      setNotes(
        res.data.leadNotes.map((n) => ({
          id: n.id,
          content: n.content,
          authorId: n.authorId,
          authorName: n.authorName,
          createdAt: n.createdAt,
        })),
      );
    } catch {}
  }, [selectedLead]);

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

      if (editingLead) {
        await updateLead(dataConnect, {
          id: editingLead.id,
          name: form.name.trim(),
          companyName: form.companyName.trim(),
          contactPerson: form.contactPerson.trim(),
          email: form.email.trim(),
          phone: form.phone.trim(),
          whatsapp: form.whatsapp.trim(),
          source: form.source,
          status: form.status,
          priority: form.priority,
          assignedToUid,
          assignedToName,
          description: form.description.trim(),
          tagsJson: JSON.stringify(tags),
        });
        toast('Lead updated', 'success');
      } else {
        await createLead(dataConnect, {
          organizationId: activeOrgId,
          name: form.name.trim(),
          companyName: form.companyName.trim(),
          contactPerson: form.contactPerson.trim(),
          email: form.email.trim(),
          phone: form.phone.trim(),
          whatsapp: form.whatsapp.trim(),
          source: form.source,
          status: form.status,
          priority: form.priority,
          assignedToUid,
          assignedToName,
          description: form.description.trim(),
          tagsJson: JSON.stringify(tags),
        });
        toast('Lead created', 'success');
      }
      notifySql('leads');
      setModalOpen(false);
      if (searchParams.has('new')) {
        searchParams.delete('new');
        setSearchParams(searchParams, { replace: true });
      }
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to save lead', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function toggleArchive(lead: LeadRow) {
    try {
      await updateLead(dataConnect, { id: lead.id, archived: !lead.archived });
      notifySql('leads');
      toast(lead.archived ? 'Lead restored' : 'Lead archived', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Archive action failed', 'error');
    }
  }

  async function handleDeleteLead(lead: LeadRow) {
    if (!activeOrgId) return;
    if (!window.confirm(`Permanently delete lead "${lead.name}" and all its notes and projects?`)) return;
    try {
      await httpsCallable(functions, 'deleteLead')({ organizationId: activeOrgId, leadId: lead.id });
      notifySql('leads', 'projects', 'activity');
      toast('Lead permanently deleted', 'success');
      setSelectedLead(null);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Delete failed', 'error');
    }
  }

  async function handleAddNote(e: FormEvent) {
    e.preventDefault();
    if (!activeOrgId || !user || !selectedLead || !noteText.trim()) return;
    setAddingNote(true);
    try {
      await addLeadNote(dataConnect, {
        organizationId: activeOrgId,
        leadId: selectedLead.id,
        content: noteText.trim(),
        authorName: member?.name || user.displayName || user.email || 'Member',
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
    try {
      await deleteLeadNote(dataConnect, { id: noteId });
      notifySql('lead_notes');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not delete note', 'error');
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
      </div>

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
                  <td className="py-3 pr-4 font-semibold text-[var(--text-primary)]">{lead.name}</td>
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
                        <Button variant="ghost" size="sm" onClick={() => openEdit(lead)} title="Edit">
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                      )}
                      {can('leads.archive') && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => void toggleArchive(lead)}
                          title={lead.archived ? 'Restore' : 'Archive'}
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

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingLead ? 'Edit Lead' : 'New Lead'}
        subtitle="Capture client details, pipeline status, and ownership."
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleSaveLead} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label className="text-xs font-medium text-[var(--text-muted)]">Lead Name *</label>
              <Input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Acme Health Portal"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-[var(--text-muted)]">Company</label>
              <Input
                value={form.companyName}
                onChange={(e) => setForm({ ...form, companyName: e.target.value })}
                placeholder="Acme Pvt Ltd"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-[var(--text-muted)]">Contact Person</label>
              <Input value={form.contactPerson} onChange={(e) => setForm({ ...form, contactPerson: e.target.value })} />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-[var(--text-muted)]">Email</label>
              <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-[var(--text-muted)]">Phone</label>
              <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-[var(--text-muted)]">WhatsApp</label>
              <Input value={form.whatsapp} onChange={(e) => setForm({ ...form, whatsapp: e.target.value })} />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-[var(--text-muted)]">Source</label>
              <Select value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })}>
                {LEAD_SOURCES.map((s) => (
                  <option key={s} value={s}>
                    {s.replace('_', ' ')}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-[var(--text-muted)]">Status</label>
              <Select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                {LEAD_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-[var(--text-muted)]">Priority</label>
              <Select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
                {LEAD_PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </Select>
            </div>
            {can('leads.assign') && (
              <div className="space-y-1">
                <label className="text-xs font-medium text-[var(--text-muted)]">Assign To</label>
                <Select value={form.assignedTo} onChange={(e) => setForm({ ...form, assignedTo: e.target.value })}>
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
            <label className="text-xs font-medium text-[var(--text-muted)]">Tags (comma separated)</label>
            <Input
              value={form.tags}
              onChange={(e) => setForm({ ...form, tags: e.target.value })}
              placeholder="mobile-app, healthcare, urgent"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--text-muted)]">Description</label>
            <Textarea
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
                <Button size="sm" variant="destructive" onClick={() => void handleDeleteLead(selectedLead)}>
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
                            onClick={() => void handleDeleteNote(n.id)}
                            className="text-[#d42a4f] hover:underline"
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
    </div>
  );
}
