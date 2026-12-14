'use client';

import { ArrowUpRight, Pencil, Plus, RotateCcw } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';

import { RemoteUpdateBanner } from '@/components/briefly/RemoteUpdateBanner';
import { useRemoteEntityConflict } from '@/hooks/useRemoteEntityConflict';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Select, Textarea } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { PageLoader } from '@/components/ui/page-loader';
import { useToast } from '@/components/ui/toast';
import { useAuth } from '@/features/auth/useAuth';
import { useOrg } from '@/features/organizations/useOrg';
import { apiGet, apiPatch, apiPost } from '@/lib/api/client';
import { formatDate, formatMoney } from '@/lib/formatters';
import { notifySql, subscribeSql } from '@/lib/sqlSync';

const PROJECT_CATEGORIES = [
  'website',
  'mobile_app',
  'web_app',
  'ecommerce',
  'software',
  'design',
  'marketing',
  'other',
] as const;

const PROJECT_STATUSES = [
  'discovery',
  'planning',
  'proposal',
  'approved',
  'in_development',
  'testing',
  'completed',
  'on_hold',
  'cancelled',
] as const;

interface ProjectRow {
  id: string;
  leadId: string;
  leadName: string;
  name: string;
  description: string;
  category: string;
  status: string;
  objectives: string;
  scope: string;
  deliverables: string;
  budget: number | null;
  currency: string;
  timeline: string;
  technologies: string[];
  assignedTeam: string[];
  updatedAt?: string | null;
}

interface LeadOption {
  id: string;
  name: string;
}

const EMPTY_PROJECT = {
  leadId: '',
  name: '',
  category: 'web_app',
  status: 'discovery',
  description: '',
  objectives: '',
  scope: '',
  deliverables: '',
  budget: '',
  currency: 'INR',
  timeline: '',
  technologies: '',
};

export function ProjectsPage() {
  const { user } = useAuth();
  const { activeOrgId, can } = useOrg();
  const { toast } = useToast();

  const [projects, setProjects] = useState<ProjectRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [leads, setLeads] = useState<LeadOption[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ProjectRow | null>(null);
  const [formDirty, setFormDirty] = useState(false);
  const [form, setForm] = useState(EMPTY_PROJECT);
  const [saving, setSaving] = useState(false);

  const loadProjects = useCallback(async () => {
    if (!activeOrgId || !user) {
      setProjects([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await apiGet<{ items: ProjectRow[] }>(
        `/organizations/${activeOrgId}/projects?limit=200`,
      );
      setProjects(res.items ?? []);
    } catch {
      setProjects([]);
    } finally {
      setLoading(false);
    }
  }, [activeOrgId, user]);

  useEffect(() => {
    setProjects([]);
    void loadProjects();
    return subscribeSql('projects', () => void loadProjects());
  }, [loadProjects]);

  const loadLeadsOptions = useCallback(async () => {
    if (!activeOrgId || !can('leads.view')) {
      setLeads([]);
      return;
    }
    apiGet<{ items: LeadOption[] }>(`/organizations/${activeOrgId}/leads?archived=false&limit=200`)
      .then((res) => setLeads((res.items ?? []).map((l) => ({ id: l.id, name: l.name }))))
      .catch(() => setLeads([]));
  }, [activeOrgId, can]);

  useEffect(() => {
    void loadLeadsOptions();
    return subscribeSql('leads', () => void loadLeadsOptions());
  }, [loadLeadsOptions]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (!q) return true;
      return p.name.toLowerCase().includes(q) || p.leadName.toLowerCase().includes(q);
    });
  }, [projects, search, statusFilter]);

  const hasFilters = Boolean(search.trim()) || statusFilter !== 'all';

  function openCreate() {
    setEditing(null);
    setForm({ ...EMPTY_PROJECT, leadId: leads[0]?.id ?? '' });
    setModalOpen(true);
  }

  const { hasRemoteUpdate: projectConflict, clearRemoteUpdate: clearProjectConflict } =
    useRemoteEntityConflict({
      active: modalOpen && Boolean(editing),
      entityType: 'project',
      entityId: editing?.id,
      dirty: formDirty,
    });

  function openEdit(project: ProjectRow) {
    setEditing(project);
    setForm({
      leadId: project.leadId,
      name: project.name,
      category: project.category,
      status: project.status,
      description: project.description,
      objectives: project.objectives,
      scope: project.scope,
      deliverables: project.deliverables,
      budget: project.budget != null ? String(project.budget) : '',
      currency: project.currency || 'INR',
      timeline: project.timeline,
      technologies: project.technologies.join(', '),
    });
    setFormDirty(false);
    clearProjectConflict();
    setModalOpen(true);
  }

  async function handleSaveProject(e: FormEvent) {
    e.preventDefault();
    if (!activeOrgId || !form.name.trim()) return;
    setSaving(true);
    try {
      const technologies = form.technologies
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 30);
      const parsedBudget = form.budget.trim() === '' ? null : Number(form.budget);
      const basePayload = {
        name: form.name.trim(),
        category: form.category,
        status: form.status,
        description: form.description.trim(),
        objectives: form.objectives.trim(),
        scope: form.scope.trim(),
        deliverables: form.deliverables.trim(),
        budget: parsedBudget,
        currency: (form.currency || 'INR').slice(0, 3).toUpperCase(),
        timeline: form.timeline.trim(),
        technologies,
      };

      if (editing) {
        await apiPatch(`/organizations/${activeOrgId}/projects/${editing.id}`, basePayload);
        toast('Project updated', 'success');
      } else {
        if (!form.leadId) throw new Error('Select an active lead first.');
        await apiPost(`/organizations/${activeOrgId}/projects`, {
          leadId: form.leadId,
          ...basePayload,
        });
        toast('Project created', 'success');
      }
      notifySql('projects');
      setModalOpen(false);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to save project', 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">Projects</h1>
          <p className="text-sm text-[var(--text-muted)]">
            Client projects with recorded sessions, transcripts, analyses, specs, team, and versioned AI plans.
          </p>
        </div>
        {can('projects.create') && (
          <Button size="sm" onClick={openCreate}>
            <Plus className="h-3.5 w-3.5" />
            New Project
          </Button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="w-full sm:w-72">
          <Input placeholder="Search project or client…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Select className="w-44" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="all">All statuses</option>
          {PROJECT_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s.replace('_', ' ')}
            </option>
          ))}
        </Select>
        {hasFilters && (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setSearch('');
              setStatusFilter('all');
            }}
          >
            <RotateCcw className="h-3.5 w-3.5" /> Clear filters
          </Button>
        )}
      </div>

      {loading && projects.length === 0 ? (
        <PageLoader sublabel="Loading organization projects" />
      ) : (
      <Card>
        <CardHeader>
          <CardTitle>Projects ({filtered.length})</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[var(--border-subtle)] text-xs text-[var(--text-muted)] uppercase">
              <tr>
                <th className="py-2 pr-4">Project</th>
                <th className="py-2 pr-4">Client</th>
                <th className="py-2 pr-4">Category</th>
                <th className="py-2 pr-4">Status</th>
                <th className="py-2 pr-4">Budget</th>
                <th className="py-2 pr-4">Team</th>
                <th className="py-2 pr-4">Updated</th>
                <th className="py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {filtered.map((p) => (
                <tr key={p.id} className="transition-colors hover:bg-[var(--bg-elevated)]/50">
                  <td className="py-3 pr-4">
                    <Link
                      href={`/projects/${p.id}`}
                      className="font-semibold text-[var(--text-primary)] hover:text-[#2563eb] hover:underline"
                    >
                      {p.name}
                    </Link>
                  </td>
                  <td className="py-3 pr-4 text-[var(--text-muted)]">{p.leadName || '—'}</td>
                  <td className="py-3 pr-4 capitalize text-[var(--text-muted)]">{p.category.replace('_', ' ')}</td>
                  <td className="py-3 pr-4">
                    <Badge tone={p.status === 'completed' ? 'success' : p.status === 'cancelled' ? 'danger' : 'brand'}>
                      {p.status.replace('_', ' ')}
                    </Badge>
                  </td>
                  <td className="py-3 pr-4 font-mono text-xs text-[var(--text-muted)]">
                    {formatMoney(p.budget, p.currency)}
                  </td>
                  <td className="py-3 pr-4 text-xs text-[var(--text-muted)]">{p.assignedTeam.length} assigned</td>
                  <td className="py-3 pr-4 text-xs text-[var(--text-muted)]">{formatDate(p.updatedAt)}</td>
                  <td className="py-3 text-right">
                    <div className="inline-flex items-center gap-1">
                      {can('projects.update') && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openEdit(p)}
                          aria-label={`Edit ${p.name}`}
                          title="Edit project"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                      )}
                      <Link
                        href={`/projects/${p.id}`}
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-2.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                      >
                        Open <ArrowUpRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-[var(--text-muted)]">
                    {hasFilters ? 'No projects match your current filters.' : 'No projects yet.'}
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
        title={editing ? 'Edit Project' : 'New Project'}
        subtitle="Define scope, budget, timeline, and technology stack."
        maxWidth="max-w-xl"
      >
        <form
          onSubmit={handleSaveProject}
          onChange={() => setFormDirty(true)}
          className="space-y-4"
        >
          <RemoteUpdateBanner
            show={projectConflict}
            label="This project was updated on another device."
            onReload={() => {
              const latest = editing ? projects.find((p) => p.id === editing.id) : null;
              if (latest) openEdit(latest);
            }}
          />
          <div className="grid gap-3 sm:grid-cols-2">
            {!editing && (
              <div className="space-y-1 sm:col-span-2">
                <label htmlFor="project-lead" className="text-xs font-medium text-[var(--text-muted)]">Client / Lead *</label>
                {leads.length === 0 ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-50/70 px-3 py-2.5 text-xs text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
                    <span>Create an active client/lead before adding a project.</span>
                    {can('leads.create') && (
                      <Link
                        href="/leads?new=1"
                        onClick={() => setModalOpen(false)}
                        className="font-semibold underline hover:no-underline"
                      >
                        Create a lead first →
                      </Link>
                    )}
                  </div>
                ) : (
                  <Select id="project-lead" required value={form.leadId} onChange={(e) => setForm({ ...form, leadId: e.target.value })}>
                    <option value="">Select client…</option>
                    {leads.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.name}
                      </option>
                    ))}
                  </Select>
                )}
              </div>
            )}
            <div className="space-y-1 sm:col-span-2">
              <label htmlFor="project-name" className="text-xs font-medium text-[var(--text-muted)]">Project Name *</label>
              <Input
                id="project-name"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Patient Booking Portal"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="project-category" className="text-xs font-medium text-[var(--text-muted)]">Category</label>
              <Select id="project-category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                {PROJECT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c.replace('_', ' ')}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1">
              <label htmlFor="project-status" className="text-xs font-medium text-[var(--text-muted)]">Status</label>
              <Select id="project-status" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                {PROJECT_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s.replace('_', ' ')}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1">
              <label htmlFor="project-budget" className="text-xs font-medium text-[var(--text-muted)]">Budget</label>
              <Input
                id="project-budget"
                type="number"
                min="0"
                value={form.budget}
                onChange={(e) => setForm({ ...form, budget: e.target.value })}
                placeholder="150000"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="project-timeline" className="text-xs font-medium text-[var(--text-muted)]">Timeline</label>
              <Input
                id="project-timeline"
                value={form.timeline}
                onChange={(e) => setForm({ ...form, timeline: e.target.value })}
                placeholder="8 weeks"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label htmlFor="project-technologies" className="text-xs font-medium text-[var(--text-muted)]">Technologies (comma separated)</label>
            <Input
              id="project-technologies"
              value={form.technologies}
              onChange={(e) => setForm({ ...form, technologies: e.target.value })}
              placeholder="React, Flutter, Firebase"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="project-description" className="text-xs font-medium text-[var(--text-muted)]">Description</label>
            <Textarea id="project-description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
          <div className="space-y-1">
            <label htmlFor="project-scope" className="text-xs font-medium text-[var(--text-muted)]">Scope &amp; Deliverables</label>
            <Textarea id="project-scope" value={form.scope} onChange={(e) => setForm({ ...form, scope: e.target.value })} />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving || (!editing && leads.length === 0)}>
              {saving ? 'Saving…' : editing ? 'Save Changes' : 'Create Project'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
