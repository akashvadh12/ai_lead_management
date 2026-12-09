import { httpsCallable } from 'firebase/functions';
import { Pencil, Plus, Sparkles, Trash2, Users } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';

import { dataConnect, functions } from '@/app/firebase';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Select, Textarea } from '@/components/ui/input';
import { Drawer, Modal } from '@/components/ui/modal';
import { useToast } from '@/components/ui/toast';
import {
  createProject,
  listLeads,
  listOrgMembers,
  listOrgProjects,
  listProjectAnalyses,
  updateProject,
} from '@/dataconnect-generated';
import { useAuth } from '@/features/auth/useAuth';
import type { OrgMemberDoc } from '@/features/organizations/types';
import { useOrg } from '@/features/organizations/useOrg';
import { generateProjectOverviewWithAi } from '@/lib/ai/client';
import { loadAiSettings } from '@/lib/ai/settings';
import { formatDate, formatMoney } from '@/lib/formatters';
import { notifySql, subscribeSql } from '@/lib/sqlSync';

const PROJECT_CATEGORIES = ['website', 'mobile_app', 'web_app', 'ecommerce', 'software', 'design', 'marketing', 'other'] as const;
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
  overview: string;
  overviewVersion: number;
  updatedAt?: string | null;
}

interface LeadOption {
  id: string;
  name: string;
}

interface AnalysisItem {
  id: string;
  title: string;
  summary: string;
  createdByName: string;
  createdAt?: string | null;
  analysis?: Record<string, unknown>;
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

function parseArr(raw: string): string[] {
  try {
    const p = JSON.parse(raw);
    return Array.isArray(p) ? p.map(String) : [];
  } catch {
    return [];
  }
}

export function ProjectsPage() {
  const { user } = useAuth();
  const { activeOrgId, can } = useOrg();
  const { toast } = useToast();

  const [projects, setProjects] = useState<ProjectRow[]>([]);
  const [leads, setLeads] = useState<LeadOption[]>([]);
  const [members, setMembers] = useState<OrgMemberDoc[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ProjectRow | null>(null);
  const [form, setForm] = useState(EMPTY_PROJECT);
  const [saving, setSaving] = useState(false);

  const [selected, setSelected] = useState<ProjectRow | null>(null);
  const [activeTab, setActiveTab] = useState<'overview' | 'specs' | 'analyses' | 'team'>('overview');
  const [analyses, setAnalyses] = useState<AnalysisItem[]>([]);
  const [generatingOverview, setGeneratingOverview] = useState(false);

  const canViewAll = can('projects.view');

  const loadProjects = useCallback(async () => {
    if (!activeOrgId || !user) return;
    try {
      const res = await listOrgProjects(dataConnect, { organizationId: activeOrgId });
      const next: ProjectRow[] = res.data.projects
        .map((p) => ({
          id: p.id,
          leadId: p.leadId,
          leadName: p.leadName,
          name: p.name,
          description: p.description,
          category: p.category,
          status: p.status,
          objectives: p.objectives,
          scope: p.scope,
          deliverables: p.deliverables,
          budget: p.budget ?? null,
          currency: p.currency,
          timeline: p.timeline,
          technologies: parseArr(p.technologiesJson),
          assignedTeam: parseArr(p.assignedTeamJson),
          overview: p.overview,
          overviewVersion: p.overviewVersion,
          updatedAt: p.updatedAt,
        }))
        .filter((p) => canViewAll || p.assignedTeam.includes(user.uid));
      setProjects(next);
      setSelected((prev) => (prev ? (next.find((p) => p.id === prev.id) ?? null) : null));
    } catch {}
  }, [activeOrgId, user, canViewAll]);

  useEffect(() => {
    void loadProjects();
    return subscribeSql('projects', () => void loadProjects());
  }, [loadProjects]);

  useEffect(() => {
    if (!activeOrgId) return;
    if (can('leads.view')) {
      listLeads(dataConnect, { organizationId: activeOrgId, archived: false })
        .then((res) => setLeads(res.data.leads.map((l) => ({ id: l.id, name: l.name }))))
        .catch(() => {});
    }
    if (can('members.view')) {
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
    }
  }, [activeOrgId, can]);

  const loadAnalyses = useCallback(async () => {
    if (!selected) {
      setAnalyses([]);
      return;
    }
    try {
      const res = await listProjectAnalyses(dataConnect, { projectId: selected.id });
      setAnalyses(
        res.data.aiAnalyses.map((a) => {
          let analysis: Record<string, unknown> = {};
          try {
            analysis = JSON.parse(a.analysisJson) as Record<string, unknown>;
          } catch {}
          return {
            id: a.id,
            title: a.title,
            summary: String(analysis.summary ?? ''),
            createdByName: a.createdByName,
            createdAt: a.createdAt,
            analysis,
          };
        }),
      );
    } catch {}
  }, [selected]);

  useEffect(() => {
    void loadAnalyses();
    return subscribeSql('analyses', () => void loadAnalyses());
  }, [loadAnalyses]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (!q) return true;
      return p.name.toLowerCase().includes(q) || p.leadName.toLowerCase().includes(q);
    });
  }, [projects, search, statusFilter]);

  function openCreate() {
    setEditing(null);
    setForm({ ...EMPTY_PROJECT, leadId: leads[0]?.id ?? '' });
    setModalOpen(true);
  }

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
    setModalOpen(true);
  }

  async function handleSaveProject(e: FormEvent) {
    e.preventDefault();
    if (!activeOrgId || !form.name.trim()) return;
    setSaving(true);
    try {
      const lead = leads.find((l) => l.id === form.leadId);
      const technologies = form.technologies
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 30);
      const parsedBudget = form.budget.trim() === '' ? null : Number(form.budget);

      if (editing) {
        await updateProject(dataConnect, {
          id: editing.id,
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
          technologiesJson: JSON.stringify(technologies),
        });
        toast('Project updated', 'success');
      } else {
        if (!form.leadId) throw new Error('Select an active lead first.');
        await createProject(dataConnect, {
          organizationId: activeOrgId,
          leadId: form.leadId,
          leadName: lead?.name ?? '',
          name: form.name.trim(),
          description: form.description.trim(),
          category: form.category,
          status: form.status,
          objectives: form.objectives.trim(),
          scope: form.scope.trim(),
          deliverables: form.deliverables.trim(),
          budget: parsedBudget,
          currency: (form.currency || 'INR').slice(0, 3).toUpperCase(),
          timeline: form.timeline.trim(),
          technologiesJson: JSON.stringify(technologies),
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

  async function handleToggleTeamMember(memberUid: string) {
    if (!selected) return;
    const exists = selected.assignedTeam.includes(memberUid);
    const nextTeam = exists
      ? selected.assignedTeam.filter((id) => id !== memberUid)
      : [...selected.assignedTeam, memberUid];
    try {
      await updateProject(dataConnect, {
        id: selected.id,
        assignedTeamJson: JSON.stringify(nextTeam),
      });
      notifySql('projects');
      toast('Project team updated', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not update team', 'error');
    }
  }

  async function handleGenerateOverview() {
    if (!selected) return;
    setGeneratingOverview(true);
    try {
      const settings = loadAiSettings();
      const overview = await generateProjectOverviewWithAi({
        settings,
        project: {
          name: selected.name,
          leadName: selected.leadName,
          category: selected.category,
          status: selected.status,
          description: selected.description,
          objectives: selected.objectives,
          scope: selected.scope,
          deliverables: selected.deliverables,
          budget: selected.budget,
          currency: selected.currency,
          timeline: selected.timeline,
          technologies: selected.technologies,
        },
        analyses: [...analyses].reverse().map((a) => ({ title: a.title, ...(a.analysis ?? {}) })),
      });
      await updateProject(dataConnect, {
        id: selected.id,
        overview: overview.slice(0, 20000),
        overviewVersion: selected.overviewVersion + 1,
      });
      notifySql('projects');
      toast('Project AI overview refreshed', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not generate AI overview', 'error');
    } finally {
      setGeneratingOverview(false);
    }
  }

  async function handleDeleteProject(project: ProjectRow) {
    if (!activeOrgId) return;
    if (!window.confirm(`Permanently delete project "${project.name}" and its AI analyses?`)) return;
    try {
      await httpsCallable(functions, 'deleteProject')({
        organizationId: activeOrgId,
        leadId: project.leadId,
        projectId: project.id,
      });
      notifySql('projects', 'analyses', 'activity');
      toast('Project deleted', 'success');
      setSelected(null);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Delete failed', 'error');
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">Projects</h1>
          <p className="text-sm text-[var(--text-muted)]">
            Client deliverables, team assignments, and versioned AI project overviews.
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
          <Input placeholder="Search project or lead…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Select className="w-44" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="all">All statuses</option>
          {PROJECT_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s.replace('_', ' ')}
            </option>
          ))}
        </Select>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Projects ({filtered.length})</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[var(--border-subtle)] text-xs uppercase text-[var(--text-muted)]">
              <tr>
                <th className="py-2 pr-4">Project</th>
                <th className="py-2 pr-4">Lead</th>
                <th className="py-2 pr-4">Category</th>
                <th className="py-2 pr-4">Status</th>
                <th className="py-2 pr-4">Budget</th>
                <th className="py-2 pr-4">Team</th>
                <th className="py-2">Updated</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {filtered.map((p) => (
                <tr
                  key={p.id}
                  onClick={() => {
                    setSelected(p);
                    setActiveTab('overview');
                  }}
                  className="cursor-pointer transition-colors hover:bg-[var(--bg-elevated)]/50"
                >
                  <td className="py-3 pr-4 font-semibold text-[var(--text-primary)]">{p.name}</td>
                  <td className="py-3 pr-4 text-[var(--text-muted)]">{p.leadName || '—'}</td>
                  <td className="py-3 pr-4 text-[var(--text-muted)]">{p.category.replace('_', ' ')}</td>
                  <td className="py-3 pr-4">
                    <Badge tone={p.status === 'completed' ? 'success' : p.status === 'cancelled' ? 'danger' : 'brand'}>
                      {p.status.replace('_', ' ')}
                    </Badge>
                  </td>
                  <td className="py-3 pr-4 font-mono text-xs text-[var(--text-muted)]">
                    {formatMoney(p.budget, p.currency)}
                  </td>
                  <td className="py-3 pr-4 text-xs text-[var(--text-muted)]">{p.assignedTeam.length} assigned</td>
                  <td className="py-3 text-xs text-[var(--text-muted)]">{formatDate(p.updatedAt)}</td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-[var(--text-muted)]">
                    No projects found.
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
        title={editing ? 'Edit Project' : 'New Project'}
        subtitle="Define scope, budget, timeline, and technology stack."
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleSaveProject} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            {!editing && (
              <div className="space-y-1 sm:col-span-2">
                <label className="text-xs font-medium text-[var(--text-muted)]">Client / Lead *</label>
                <Select required value={form.leadId} onChange={(e) => setForm({ ...form, leadId: e.target.value })}>
                  <option value="">Select lead…</option>
                  {leads.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name}
                    </option>
                  ))}
                </Select>
              </div>
            )}
            <div className="space-y-1 sm:col-span-2">
              <label className="text-xs font-medium text-[var(--text-muted)]">Project Name *</label>
              <Input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Patient Booking Portal"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-[var(--text-muted)]">Category</label>
              <Select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                {PROJECT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c.replace('_', ' ')}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-[var(--text-muted)]">Status</label>
              <Select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                {PROJECT_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s.replace('_', ' ')}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-[var(--text-muted)]">Budget</label>
              <Input
                type="number"
                min="0"
                value={form.budget}
                onChange={(e) => setForm({ ...form, budget: e.target.value })}
                placeholder="150000"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-[var(--text-muted)]">Timeline</label>
              <Input
                value={form.timeline}
                onChange={(e) => setForm({ ...form, timeline: e.target.value })}
                placeholder="8 weeks"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--text-muted)]">Technologies (comma separated)</label>
            <Input
              value={form.technologies}
              onChange={(e) => setForm({ ...form, technologies: e.target.value })}
              placeholder="React, Flutter, Firebase"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--text-muted)]">Description</label>
            <Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--text-muted)]">Scope &amp; Deliverables</label>
            <Textarea value={form.scope} onChange={(e) => setForm({ ...form, scope: e.target.value })} />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving…' : editing ? 'Save Changes' : 'Create Project'}
            </Button>
          </div>
        </form>
      </Modal>

      <Drawer
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.name ?? ''}
        subtitle={selected ? `${selected.leadName || 'Lead'} · ${selected.status.replace('_', ' ')}` : ''}
        headerActions={
          selected && (
            <>
              {can('projects.update') && (
                <Button size="sm" variant="outline" onClick={() => openEdit(selected)}>
                  <Pencil className="h-3.5 w-3.5" /> Edit
                </Button>
              )}
              {can('projects.delete') && (
                <Button size="sm" variant="destructive" onClick={() => void handleDeleteProject(selected)}>
                  <Trash2 className="h-3.5 w-3.5" /> Delete
                </Button>
              )}
            </>
          )
        }
      >
        {selected && (
          <div className="space-y-5">
            <div className="flex flex-wrap gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-1">
              {(['overview', 'specs', 'analyses', 'team'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setActiveTab(tab)}
                  className={`flex-1 rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition-all cursor-pointer ${
                    activeTab === tab
                      ? 'brand-gradient text-white'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {tab === 'analyses' ? `AI Analyses (${analyses.length})` : tab}
                </button>
              ))}
            </div>

            {activeTab === 'overview' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="text-xs text-[var(--text-muted)]">
                    Version <span className="font-mono font-semibold">v{selected.overviewVersion}</span> · Consolidated from{' '}
                    {analyses.length} meeting analysis record(s)
                  </div>
                  {can('projects.update') && (
                    <Button size="sm" onClick={() => void handleGenerateOverview()} disabled={generatingOverview}>
                      <Sparkles className="h-3.5 w-3.5" />
                      {generatingOverview ? 'Generating…' : 'Refresh AI Overview'}
                    </Button>
                  )}
                </div>
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 p-4">
                  {selected.overview ? (
                    <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-[var(--text-primary)]">
                      {selected.overview}
                    </pre>
                  ) : (
                    <p className="text-sm text-[var(--text-muted)]">
                      No AI overview generated yet. Link meetings to this project and click Refresh AI Overview.
                    </p>
                  )}
                </div>
              </div>
            )}

            {activeTab === 'specs' && (
              <div className="space-y-4 text-sm">
                <div className="grid gap-3 rounded-xl border border-[var(--border-subtle)] p-4 sm:grid-cols-2">
                  <div>
                    <span className="text-xs text-[var(--text-muted)]">Budget</span>
                    <div className="font-semibold text-[var(--text-primary)]">
                      {formatMoney(selected.budget, selected.currency)}
                    </div>
                  </div>
                  <div>
                    <span className="text-xs text-[var(--text-muted)]">Timeline</span>
                    <div className="font-semibold text-[var(--text-primary)]">{selected.timeline || '—'}</div>
                  </div>
                </div>
                {selected.technologies.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {selected.technologies.map((t) => (
                      <Badge key={t} tone="brand">
                        {t}
                      </Badge>
                    ))}
                  </div>
                )}
                {selected.description && (
                  <div>
                    <h4 className="mb-1 text-xs font-semibold uppercase text-[var(--text-muted)]">Description</h4>
                    <p className="whitespace-pre-wrap text-[var(--text-primary)]">{selected.description}</p>
                  </div>
                )}
                {selected.scope && (
                  <div>
                    <h4 className="mb-1 text-xs font-semibold uppercase text-[var(--text-muted)]">Scope</h4>
                    <p className="whitespace-pre-wrap text-[var(--text-primary)]">{selected.scope}</p>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'analyses' && (
              <div className="space-y-3">
                {analyses.map((a) => (
                  <div key={a.id} className="rounded-xl border border-[var(--border-subtle)] p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[var(--text-primary)]">{a.title}</span>
                      <span className="text-xs text-[var(--text-muted)]">{formatDate(a.createdAt)}</span>
                    </div>
                    {a.summary && <p className="mt-1.5 text-sm text-[var(--text-muted)]">{a.summary}</p>}
                  </div>
                ))}
                {analyses.length === 0 && (
                  <p className="py-6 text-center text-sm text-[var(--text-muted)]">
                    No AI meeting analyses linked to this project yet.
                  </p>
                )}
              </div>
            )}

            {activeTab === 'team' && (
              <div className="space-y-2">
                <div className="mb-2 flex items-center gap-2 text-xs text-[var(--text-muted)]">
                  <Users className="h-3.5 w-3.5" />
                  Select organization members assigned to this project.
                </div>
                {members.map((m) => {
                  const assigned = selected.assignedTeam.includes(m.userId);
                  return (
                    <label
                      key={m.userId}
                      className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] px-3 py-2.5 text-sm"
                    >
                      <div>
                        <div className="font-medium text-[var(--text-primary)]">{m.name || m.email}</div>
                        <div className="text-xs text-[var(--text-muted)]">{m.email}</div>
                      </div>
                      <input
                        type="checkbox"
                        checked={assigned}
                        disabled={!can('projects.manage')}
                        onChange={() => void handleToggleTeamMember(m.userId)}
                        className="h-4 w-4 accent-[#6a2de0]"
                      />
                    </label>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </Drawer>
    </div>
  );
}
