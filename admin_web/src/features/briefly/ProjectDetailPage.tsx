'use client';

import {
  ArrowLeft,
  AudioLines,
  ClipboardList,
  Loader2,
  Mic,
  Pencil,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';

import { AppConfig } from '@/app/config';
import { EmptyState, Panel, PanelTitle, StatCard, StatusDot } from '@/components/briefly/ui';
import { RemoteUpdateBanner } from '@/components/briefly/RemoteUpdateBanner';
import { useRemoteEntityConflict } from '@/hooks/useRemoteEntityConflict';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Input, Select, Textarea } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { SlidingTabs } from '@/components/ui/sliding-tabs';
import { ToggleSwitch } from '@/components/ui/switch';
import { useToast } from '@/components/ui/toast';
import { EditPdfButton } from '@/features/documents/EditPdfButton';
import { openProjectPdfDocument } from '@/features/documents/openers';
import { AudioRecorderModal } from '@/features/meetings/AudioRecorderModal';
import type { OrgMemberDoc } from '@/features/organizations/types';
import { useOrg } from '@/features/organizations/useOrg';
import { generateProjectOverviewWithAi } from '@/lib/ai/client';
import { apiDelete, apiGet, apiPatch } from '@/lib/api/client';
import { brieflyApi, type SessionRecord } from '@/lib/briefly/api';
import { formatDate, formatDuration, formatMoney } from '@/lib/formatters';
import { DOC_LANGUAGES, type DocLanguage } from '@/lib/pdf/labels';
import type { ProjectPlanRecord } from '@/lib/plans/types';
import { notifySql, subscribeSql } from '@/lib/sqlSync';
import { cn } from '@/lib/utils';
import { PlanProgress } from './PlanProgress';
import { PlanView } from './PlanView';
import { SendDialog } from './SendDialog';
import { SessionActionsMenu } from '@/features/meetings/SessionActionsMenu';
import { SessionPanel } from './SessionPanel';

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

interface ProjectAnalysisRow {
  id: string;
  title: string;
  analysis?: Record<string, unknown> | null;
  createdByName?: string;
  createdAt?: string | null;
}

interface ProjectInfo {
  id: string;
  leadId: string;
  leadName: string;
  name: string;
  description: string;
  status: string;
  category: string;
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
  analyses?: ProjectAnalysisRow[];
  updatedAt: string;
}

type DetailTab = 'sessions' | 'plans' | 'overview' | 'team';

export function ProjectDetailPage({ projectId }: { projectId: string }) {
  const { activeOrgId, can } = useOrg();
  const { toast } = useToast();
  const router = useRouter();
  const search = useSearchParams();

  const [project, setProject] = useState<ProjectInfo | null>(null);
  const [sessions, setSessions] = useState<SessionRecord[]>([]);
  const [plans, setPlans] = useState<ProjectPlanRecord[]>([]);
  const [members, setMembers] = useState<OrgMemberDoc[]>([]);
  const [savingTeam, setSavingTeam] = useState(false);

  const initialTab = (): DetailTab => {
    const t = search.get('tab');
    if (t === 'plans' || t === 'overview' || t === 'team') return t;
    if (search.get('plan')) return 'plans';
    return 'sessions';
  };

  const [tab, setTab] = useState<DetailTab>(initialTab);
  const [selectedSession, setSelectedSession] = useState<string | null>(search.get('session'));
  const [selectedPlan, setSelectedPlan] = useState<string | null>(search.get('plan'));
  const [loading, setLoading] = useState(true);

  const [genOpen, setGenOpen] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [instructions, setInstructions] = useState('');
  const [startDate, setStartDate] = useState('');
  const [reviseFrom, setReviseFrom] = useState(false);
  const [planLang, setPlanLang] = useState<DocLanguage>('en');
  const [sendOpen, setSendOpen] = useState(false);
  const [recordOpen, setRecordOpen] = useState(false);

  const [generatingOverview, setGeneratingOverview] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [editDirty, setEditDirty] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editForm, setEditForm] = useState({
    name: '',
    category: 'web_app',
    status: 'discovery',
    budget: '',
    currency: 'INR',
    timeline: '',
    technologies: '',
    description: '',
    objectives: '',
    scope: '',
    deliverables: '',
  });
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deletingProject, setDeletingProject] = useState(false);

  const canEdit = can('projects.update');
  const canManageTeam = can('projects.manage');
  const canDelete = can('projects.delete');
  const canRecord = can('meetings.record');

  const queryTab = search.get('tab');
  const querySession = search.get('session');
  const queryPlan = search.get('plan');

  useEffect(() => {
    if (queryTab === 'plans' || queryPlan) {
      setTab('plans');
    } else if (queryTab === 'overview' || queryTab === 'team' || queryTab === 'sessions') {
      setTab(queryTab);
    } else if (querySession) {
      setTab('sessions');
    }
    if (querySession) setSelectedSession(querySession);
    if (queryPlan) setSelectedPlan(queryPlan);
  }, [queryTab, querySession, queryPlan]);

  const load = useCallback(async () => {
    if (!activeOrgId) {
      setProject(null);
      setSessions([]);
      setPlans([]);
      return;
    }
    setLoading(true);
    try {
      const [p, s, pl] = await Promise.all([
        apiGet<ProjectInfo>(`/organizations/${activeOrgId}/projects/${projectId}`),
        brieflyApi.projectSessions(activeOrgId, projectId),
        brieflyApi.projectPlans(activeOrgId, projectId).catch(() => ({ items: [] as ProjectPlanRecord[] })),
      ]);
      setProject(p);
      setSessions(s.items);
      setPlans(pl.items);
      setSelectedSession((cur) => {
        if (cur && s.items.some((item) => item.id === cur || item.analysisId === cur)) return cur;
        return s.items[0]?.id ?? null;
      });
      setSelectedPlan((cur) => {
        if (cur && pl.items.some((item) => item.id === cur)) return cur;
        return pl.items[0]?.id ?? null;
      });
    } catch (e) {
      setProject(null);
      setSessions([]);
      setPlans([]);
      toast(e instanceof Error ? e.message : 'Failed to load project', 'error');
    } finally {
      setLoading(false);
    }
  }, [activeOrgId, projectId, toast]);

  useEffect(() => {
    setProject(null);
    setSessions([]);
    setPlans([]);
    void load();
    const unsubProj = subscribeSql('projects', () => void load());
    const unsubMeet = subscribeSql('meetings', () => void load());
    const unsubPlans = subscribeSql('plans', () => void load());
    const unsubAnalyses = subscribeSql('analyses', () => void load());
    return () => {
      unsubProj();
      unsubMeet();
      unsubPlans();
      unsubAnalyses();
    };
  }, [load]);

  useEffect(() => {
    if (!activeOrgId || !can('members.view')) {
      setMembers([]);
      return;
    }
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
      .catch(() => setMembers([]));
  }, [activeOrgId, can]);

  const session =
    sessions.find((s) => s.id === selectedSession || (selectedSession && s.analysisId === selectedSession)) ?? null;
  const plan = plans.find((p) => p.id === selectedPlan) ?? null;

  useEffect(() => {
    if (!activeOrgId || !plan || plan.plan !== null) return;
    let cancelled = false;
    brieflyApi
      .plan(activeOrgId, projectId, plan.id)
      .then((hydrated) => {
        if (!cancelled) {
          setPlans((ps) => ps.map((item) => (item.id === hydrated.id ? hydrated : item)));
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [activeOrgId, projectId, plan]);

  const analysed = sessions.filter((s) => s.analysis).length;
  const minutes = Math.round(sessions.reduce((n, s) => n + (s.durationSeconds || 0), 0) / 60);
  const team = useMemo(() => project?.assignedTeam ?? [], [project]);
  const canGeneratePlan =
    analysed > 0 || Boolean(project?.overview?.trim()) || Boolean(project?.description?.trim());

  async function refreshPlan(planId: string) {
    if (!activeOrgId) return;
    try {
      const fresh = await brieflyApi.plan(activeOrgId, projectId, planId);
      setPlans((ps) => ps.map((item) => (item.id === fresh.id ? fresh : item)));
    } catch {
      // keep the last view; the next poll retries
    }
  }

  async function generate() {
    if (!activeOrgId) return;
    setGenerating(true);
    try {
      const created = await brieflyApi.generatePlan(activeOrgId, projectId, {
        instructions: instructions.trim() || undefined,
        startDate: startDate || undefined,
        reviseFromPlanId: reviseFrom && plan ? plan.id : undefined,
        language: planLang,
      });
      setPlans((p) => [created, ...p]);
      setSelectedPlan(created.id);
      setTab('plans');
      setGenOpen(false);
      setInstructions('');
      const started = !created.summary && (created.plan?.phases.length ?? 0) === 0;
      toast(
        started
          ? `Plan v${created.version} started. Sections appear as they are written.`
          : `Plan v${created.version} generated`,
        'success',
      );
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Plan generation failed', 'error');
    } finally {
      setGenerating(false);
    }
  }

  async function markFinal() {
    if (!activeOrgId || !plan) return;
    try {
      const next = await brieflyApi.updatePlan(activeOrgId, projectId, plan.id, { status: 'final' });
      setPlans((ps) => ps.map((p) => (p.id === next.id ? next : p)));
      toast('Plan marked final', 'success');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Update failed', 'error');
    }
  }

  const { hasRemoteUpdate: editConflict, clearRemoteUpdate: clearEditConflict } = useRemoteEntityConflict({
    active: editOpen,
    entityType: 'project',
    entityId: project?.id,
    dirty: editDirty,
  });

  function openEditModal() {
    if (!project) return;
    setEditForm({
      name: project.name,
      category: project.category || 'web_app',
      status: project.status || 'discovery',
      budget: project.budget != null ? String(project.budget) : '',
      currency: project.currency || 'INR',
      timeline: project.timeline || '',
      technologies: (project.technologies ?? []).join(', '),
      description: project.description || '',
      objectives: project.objectives || '',
      scope: project.scope || '',
      deliverables: project.deliverables || '',
    });
    setEditDirty(false);
    clearEditConflict();
    setEditOpen(true);
  }

  async function handleSaveEdit(e: FormEvent) {
    e.preventDefault();
    if (!activeOrgId || !project || !editForm.name.trim()) return;
    setSavingEdit(true);
    try {
      const technologies = editForm.technologies
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 30);
      const parsedBudget = editForm.budget.trim() === '' ? null : Number(editForm.budget);
      await apiPatch(`/organizations/${activeOrgId}/projects/${project.id}`, {
        name: editForm.name.trim(),
        category: editForm.category,
        status: editForm.status,
        budget: parsedBudget,
        currency: (editForm.currency || 'INR').slice(0, 3).toUpperCase(),
        timeline: editForm.timeline.trim(),
        technologies,
        description: editForm.description.trim(),
        objectives: editForm.objectives.trim(),
        scope: editForm.scope.trim(),
        deliverables: editForm.deliverables.trim(),
      });
      notifySql('projects');
      toast('Project updated', 'success');
      setEditOpen(false);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not update project', 'error');
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleToggleTeamMember(memberUid: string, assigned: boolean) {
    if (!activeOrgId || !project || savingTeam) return;
    const nextTeam = assigned
      ? [...new Set([...project.assignedTeam, memberUid])]
      : project.assignedTeam.filter((id) => id !== memberUid);
    setSavingTeam(true);
    try {
      await apiPatch(`/organizations/${activeOrgId}/projects/${project.id}`, {
        assignedTeam: nextTeam,
      });
      setProject((cur) => (cur ? { ...cur, assignedTeam: nextTeam } : cur));
      notifySql('projects');
      toast('Project team updated', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not update team', 'error');
    } finally {
      setSavingTeam(false);
    }
  }

  async function handleGenerateOverview() {
    if (!activeOrgId || !project) return;
    setGeneratingOverview(true);
    try {
      const sessionAnalyses = sessions
        .filter((s) => s.analysis)
        .map((s) => ({ title: s.title, ...(s.analysis ?? {}) }));
      const storedAnalyses = (project.analyses ?? []).map((a) => ({
        title: a.title,
        ...(a.analysis ?? {}),
      }));
      const overview = await generateProjectOverviewWithAi({
        project: {
          name: project.name,
          leadName: project.leadName,
          category: project.category,
          status: project.status,
          description: project.description,
          objectives: project.objectives,
          scope: project.scope,
          deliverables: project.deliverables,
          budget: project.budget,
          currency: project.currency,
          timeline: project.timeline,
          technologies: project.technologies,
        },
        analyses: [...sessionAnalyses, ...storedAnalyses],
      });
      await apiPatch(`/organizations/${activeOrgId}/projects/${project.id}`, {
        overview: overview.slice(0, 20000),
        overviewVersion: (project.overviewVersion ?? 0) + 1,
      });
      notifySql('projects');
      toast('Project AI overview refreshed', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not generate AI overview', 'error');
    } finally {
      setGeneratingOverview(false);
    }
  }

  async function handleDeleteProject() {
    if (!activeOrgId || !project) return;
    setDeletingProject(true);
    try {
      await apiDelete(`/organizations/${activeOrgId}/projects/${project.id}`);
      notifySql('projects', 'analyses', 'activity');
      toast('Project deleted', 'success');
      router.push('/projects');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Delete failed', 'error');
      setDeletingProject(false);
    }
  }

  if (!activeOrgId) return null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link
            href="/projects"
            className="mb-1.5 inline-flex items-center gap-1 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> All projects
          </Link>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
            {project?.name ?? (loading ? 'Loading…' : 'Project')}
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-3 text-[13px] text-[var(--text-muted)]">
            {project && <StatusDot status={project.status} />}
            {project?.leadName && <span>Client: {project.leadName}</span>}
            {project?.category && <span className="capitalize">{project.category.replace('_', ' ')}</span>}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canRecord && (
            <Button size="sm" variant="outline" onClick={() => setRecordOpen(true)}>
              <Mic className="h-3.5 w-3.5" /> Record / Upload session
            </Button>
          )}
          {project && (
            <EditPdfButton
              orgId={activeOrgId}
              label="Project PDF"
              scope={{ kind: 'project', id: project.id }}
              disabled={analysed === 0}
              disabledReason="Analyse at least one session first"
              open={(audience, language) => openProjectPdfDocument({ orgId: activeOrgId, project, sessions, audience, language })}
            />
          )}
          {canEdit && (
            <Button
              size="sm"
              onClick={() => setGenOpen(true)}
              disabled={!canGeneratePlan}
              title={
                !canGeneratePlan
                  ? 'Analyze at least one session or add a project description before generating a plan'
                  : undefined
              }
            >
              <Sparkles className="h-3.5 w-3.5" /> Generate plan
            </Button>
          )}
          {canEdit && project && (
            <Button size="sm" variant="outline" onClick={openEditModal}>
              <Pencil className="h-3.5 w-3.5" /> Edit
            </Button>
          )}
          {canDelete && project && (
            <Button
              size="sm"
              variant="destructive"
              aria-label="Delete project"
              onClick={() => setConfirmDeleteOpen(true)}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Sessions" value={sessions.length} icon={<AudioLines className="h-4 w-4" />} />
        <StatCard label="Analysed" value={analysed} />
        <StatCard label="Recorded minutes" value={minutes} />
        <StatCard highlight label="Plan versions" value={plans.length} icon={<ClipboardList className="h-4 w-4" />} />
      </div>

      <SlidingTabs
        ariaLabel="Project sections"
        value={tab}
        onChange={setTab}
        items={[
          { id: 'sessions', label: 'Sessions', badge: sessions.length },
          { id: 'plans', label: 'Plans', badge: plans.length },
          { id: 'overview', label: 'Overview & Specs' },
          { id: 'team', label: 'Team', badge: team.length },
        ]}
      />

      {tab === 'sessions' && (
        <div className="grid gap-5 xl:grid-cols-[320px_1fr]">
          <Panel className="p-3">
            <div className="max-h-[70vh] space-y-1 overflow-y-auto">
              {sessions.map((s) => (
                <div key={s.id} className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setSelectedSession(s.id)}
                  className={cn(
                    'min-w-0 flex-1 cursor-pointer rounded-xl px-3 py-2.5 text-left transition-colors',
                    s.id === session?.id
                      ? 'bg-[#2563eb]/10 text-[#2563eb] dark:bg-[#3b82f6]/15 dark:text-[#60a5fa]'
                      : 'hover:bg-[var(--bg-elevated)]',
                  )}
                >
                  <div className="truncate text-[13px] font-semibold">{s.title}</div>
                  <div className="mt-0.5 flex items-center gap-2 text-[11px] text-[var(--text-muted)]">
                    <span>{formatDate(s.createdAt)}</span>
                    <span>{formatDuration(s.durationSeconds)}</span>
                    <span className="capitalize">{s.status}</span>
                  </div>
                </button>
                {activeOrgId && (
                  <SessionActionsMenu
                    orgId={activeOrgId}
                    session={s}
                    onOpen={() => setSelectedSession(s.id)}
                    onChanged={() => void load()}
                    onDeleted={(id) => {
                      setSessions((ss) => ss.filter((x) => x.id !== id));
                      if (selectedSession === id) setSelectedSession(null);
                    }}
                  />
                )}
                </div>
              ))}
              {!sessions.length && !loading && (
                <EmptyState
                  title="No sessions yet"
                  body={`Record or upload a session here, or capture one from the ${AppConfig.appName} mobile app.`}
                  action={
                    canRecord ? (
                      <Button size="sm" onClick={() => setRecordOpen(true)}>
                        <Mic className="h-3.5 w-3.5" /> Record / Upload session
                      </Button>
                    ) : undefined
                  }
                />
              )}
              {loading && (
                <div className="flex justify-center py-6">
                  <Loader2 className="h-4 w-4 animate-spin text-[var(--text-muted)]" />
                </div>
              )}
            </div>
          </Panel>
          <Panel>
            {session ? (
              <SessionPanel
                key={session.id}
                orgId={activeOrgId}
                session={session}
                teamUids={team}
                onChanged={(next) => setSessions((ss) => ss.map((s) => (s.id === next.id ? next : s)))}
                onDeleted={(deletedId) => {
                  setSessions((ss) => {
                    const remaining = ss.filter((s) => s.id !== deletedId);
                    setSelectedSession(remaining[0]?.id ?? null);
                    return remaining;
                  });
                }}
              />
            ) : (
              <EmptyState title="Select a session" body="Pick a session to play audio, view transcripts and analyses." />
            )}
          </Panel>
        </div>
      )}

      {tab === 'plans' && (
        <div className="grid gap-5 xl:grid-cols-[280px_1fr]">
          <Panel className="p-3">
            <PanelTitle>Versions</PanelTitle>
            <div className="space-y-1">
              {plans.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelectedPlan(p.id)}
                  className={cn(
                    'w-full cursor-pointer rounded-xl px-3 py-2.5 text-left transition-colors',
                    p.id === selectedPlan
                      ? 'bg-[#2563eb]/10 text-[#2563eb] dark:bg-[#3b82f6]/15 dark:text-[#60a5fa]'
                      : 'hover:bg-[var(--bg-elevated)]',
                  )}
                >
                  <div className="flex items-center justify-between text-[13px] font-semibold">
                    <span>Version {p.version}</span>
                    <span className="text-[11px] capitalize opacity-80">{p.status}</span>
                  </div>
                  <div className="mt-0.5 truncate text-[11px] text-[var(--text-muted)]">
                    {formatDate(p.createdAt)} · {p.createdByName || 'Member'}
                  </div>
                </button>
              ))}
              {!plans.length && (
                <EmptyState title="No plans yet" body="Generate a structured plan from this project's analysed sessions." />
              )}
            </div>
          </Panel>
          <Panel>
            {plan ? (
              <>
              {activeOrgId ? (
                <PlanProgress
                  key={plan.id}
                  orgId={activeOrgId}
                  projectId={projectId}
                  planId={plan.id}
                  onSectionDone={() => void refreshPlan(plan.id)}
                />
              ) : null}
              <PlanView
                plan={plan}
                canEdit={canEdit || can('projects.share')}
                onMarkFinal={canEdit ? () => void markFinal() : undefined}
                onSend={() => setSendOpen(true)}
                projectName={project?.name}
              />
              </>
            ) : (
              <EmptyState title="Select a plan version" body="Plans are versioned; every regeneration creates a new version." />
            )}
          </Panel>
        </div>
      )}

      {tab === 'overview' && project && (
        <div className="grid gap-5 lg:grid-cols-3">
          <Panel className="space-y-4 lg:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-[var(--text-primary)]">AI Project Overview</h2>
                <p className="text-xs text-[var(--text-muted)]">
                  Version <span className="font-mono font-semibold">v{project.overviewVersion ?? 0}</span> · Consolidated
                  from {analysed} analysed session(s)
                </p>
              </div>
              {canEdit && (
                <Button size="sm" onClick={() => void handleGenerateOverview()} disabled={generatingOverview}>
                  <Sparkles className="h-3.5 w-3.5" />
                  {generatingOverview ? 'Generating…' : 'Refresh AI Overview'}
                </Button>
              )}
            </div>
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 p-4">
              {project.overview ? (
                <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-[var(--text-primary)]">
                  {project.overview}
                </pre>
              ) : (
                <p className="text-sm text-[var(--text-muted)]">
                  No AI overview generated yet. Record and analyse a session, then click Refresh AI Overview.
                </p>
              )}
            </div>
          </Panel>

          <Panel className="space-y-4 text-sm">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">Project Specifications</h2>
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 p-3.5">
              <div>
                <span className="text-xs text-[var(--text-muted)]">Budget</span>
                <div className="font-semibold text-[var(--text-primary)]">
                  {formatMoney(project.budget, project.currency)}
                </div>
              </div>
              <div>
                <span className="text-xs text-[var(--text-muted)]">Timeline</span>
                <div className="font-semibold text-[var(--text-primary)]">{project.timeline || '—'}</div>
              </div>
            </div>

            {project.technologies?.length > 0 && (
              <div>
                <div className="mb-1.5 text-xs font-semibold text-[var(--text-muted)] uppercase">Technologies</div>
                <div className="flex flex-wrap gap-1.5">
                  {project.technologies.map((t) => (
                    <Badge key={t} tone="brand">
                      {t}
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            {project.description && (
              <div>
                <div className="mb-1 text-xs font-semibold text-[var(--text-muted)] uppercase">Description</div>
                <p className="whitespace-pre-wrap text-[var(--text-secondary)]">{project.description}</p>
              </div>
            )}

            {project.objectives && (
              <div>
                <div className="mb-1 text-xs font-semibold text-[var(--text-muted)] uppercase">Objectives</div>
                <p className="whitespace-pre-wrap text-[var(--text-secondary)]">{project.objectives}</p>
              </div>
            )}

            {project.scope && (
              <div>
                <div className="mb-1 text-xs font-semibold text-[var(--text-muted)] uppercase">Scope</div>
                <p className="whitespace-pre-wrap text-[var(--text-secondary)]">{project.scope}</p>
              </div>
            )}

            {project.deliverables && (
              <div>
                <div className="mb-1 text-xs font-semibold text-[var(--text-muted)] uppercase">Deliverables</div>
                <p className="whitespace-pre-wrap text-[var(--text-secondary)]">{project.deliverables}</p>
              </div>
            )}
          </Panel>
        </div>
      )}

      {tab === 'team' && project && (
        <Panel className="space-y-3">
          <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
            <Users className="h-4 w-4" />
            {canManageTeam
              ? 'Toggle organization members assigned to this project.'
              : 'Members assigned to this project.'}
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {members.map((m) => {
              const assigned = project.assignedTeam.includes(m.userId);
              return (
                <div
                  key={m.userId}
                  className={cn(
                    'flex items-center justify-between rounded-xl border border-[var(--border-subtle)] px-3.5 py-2.5 text-sm',
                    canManageTeam && 'hover:bg-[var(--bg-elevated)]/50',
                  )}
                >
                  <div className="min-w-0">
                    <div className="truncate font-medium text-[var(--text-primary)]">{m.name || m.email}</div>
                    <div className="truncate text-xs text-[var(--text-muted)]">{m.email}</div>
                  </div>
                  <ToggleSwitch
                    aria-label={`${assigned ? 'Unassign' : 'Assign'} ${m.name || m.email} ${assigned ? 'from' : 'to'} this project`}
                    checked={assigned}
                    disabled={!canManageTeam || savingTeam}
                    onChange={(next) => void handleToggleTeamMember(m.userId, next)}
                  />
                </div>
              );
            })}
            {members.length === 0 && (
              <p className="py-4 text-sm text-[var(--text-muted)]">
                {team.length} member(s) assigned. You need team directory access to view the full member list.
              </p>
            )}
          </div>
        </Panel>
      )}

      {/* Generate Plan Modal */}
      <Modal
        open={genOpen}
        onClose={() => !generating && setGenOpen(false)}
        title="Generate project plan"
        subtitle={`Uses analyses from ${analysed} analysed session(s) plus project specs. Creates version ${(plans[0]?.version ?? 0) + 1}.`}
        footer={
          <>
            <Button variant="outline" onClick={() => setGenOpen(false)} disabled={generating}>
              Cancel
            </Button>
            <Button onClick={() => void generate()} disabled={generating}>
              {generating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
              {generating ? 'Starting…' : 'Generate'}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <label className="block text-[12px] font-medium text-[var(--text-muted)]">
            Start date
            <Input type="date" className="mt-1" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          </label>
          <label className="block text-[12px] font-medium text-[var(--text-muted)]">
            Plan language
            <Select className="mt-1" value={planLang} onChange={(e) => setPlanLang(e.target.value as DocLanguage)}>
              {DOC_LANGUAGES.map((l) => (
                <option key={l.key} value={l.key}>
                  {l.label}
                  {l.key === 'hi' ? ' (Devanagari)' : l.key === 'hinglish' ? ' (Roman script)' : ''}
                </option>
              ))}
            </Select>
          </label>
          <label className="block text-[12px] font-medium text-[var(--text-muted)]">
            Instructions (optional)
            <Textarea
              className="mt-1"
              placeholder="e.g. Two-week sprints, MVP by March, include QA phase"
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
            />
          </label>
          {plan && (
            <div className="flex items-center justify-between gap-4 text-[13px]">
              <span>Revise from version {plan.version} (keep structure, apply new information)</span>
              <ToggleSwitch
                aria-label={`Revise from version ${plan.version}`}
                checked={reviseFrom}
                onChange={setReviseFrom}
              />
            </div>
          )}
        </div>
      </Modal>

      {/* Edit Project Modal */}
      <Modal
        open={editOpen}
        onClose={() => !savingEdit && setEditOpen(false)}
        title="Edit Project"
        subtitle="Update scope, budget, timeline, and technology stack."
        maxWidth="max-w-xl"
      >
        <form
          onSubmit={handleSaveEdit}
          onChange={() => setEditDirty(true)}
          className="space-y-4"
        >
          <RemoteUpdateBanner
            show={editConflict}
            label="This project was updated on another device."
            onReload={openEditModal}
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1 sm:col-span-2">
              <label className="text-xs font-medium text-[var(--text-muted)]">Project Name *</label>
              <Input
                required
                value={editForm.name}
                onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-[var(--text-muted)]">Category</label>
              <Select value={editForm.category} onChange={(e) => setEditForm({ ...editForm, category: e.target.value })}>
                {PROJECT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c.replace('_', ' ')}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-[var(--text-muted)]">Status</label>
              <Select value={editForm.status} onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}>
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
                value={editForm.budget}
                onChange={(e) => setEditForm({ ...editForm, budget: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-[var(--text-muted)]">Timeline</label>
              <Input
                value={editForm.timeline}
                onChange={(e) => setEditForm({ ...editForm, timeline: e.target.value })}
              />
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--text-muted)]">Technologies (comma separated)</label>
            <Input
              value={editForm.technologies}
              onChange={(e) => setEditForm({ ...editForm, technologies: e.target.value })}
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--text-muted)]">Description</label>
            <Textarea
              value={editForm.description}
              onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--text-muted)]">Scope &amp; Deliverables</label>
            <Textarea value={editForm.scope} onChange={(e) => setEditForm({ ...editForm, scope: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setEditOpen(false)} disabled={savingEdit}>
              Cancel
            </Button>
            <Button type="submit" disabled={savingEdit}>
              {savingEdit ? 'Saving…' : 'Save Changes'}
            </Button>
          </div>
        </form>
      </Modal>

      <AudioRecorderModal
        open={recordOpen}
        onClose={() => setRecordOpen(false)}
        defaultProjectId={projectId}
        onCreated={(meetingId) => {
          setSelectedSession(meetingId);
          setTab('sessions');
        }}
      />

      {plan && (
        <SendDialog
          open={sendOpen}
          onClose={() => setSendOpen(false)}
          orgId={activeOrgId}
          title={`Send plan v${plan.version}`}
          defaultUids={team}
          onSend={async (input) => {
            const res = await brieflyApi.sendPlan(activeOrgId, projectId, plan.id, input);
            setPlans((ps) =>
              ps.map((p) =>
                p.id === plan.id
                  ? { ...p, status: p.status === 'draft' ? 'sent' : p.status, lastSentAt: res.sentAt }
                  : p,
              ),
            );
            return res;
          }}
        />
      )}

      <ConfirmDialog
        open={confirmDeleteOpen}
        onClose={() => setConfirmDeleteOpen(false)}
        title="Delete project permanently?"
        description={
          project
            ? `Permanently delete "${project.name}" along with its AI analyses and plans? This cannot be undone.`
            : ''
        }
        confirmLabel="Delete project"
        busy={deletingProject}
        onConfirm={handleDeleteProject}
      />
    </div>
  );
}
