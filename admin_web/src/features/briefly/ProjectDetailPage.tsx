'use client';

import { ArrowLeft, AudioLines, ClipboardList, Loader2, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { EmptyState, Panel, PanelTitle, StatCard, StatusDot, formatDate, formatDuration } from '@/components/briefly/ui';
import { Button } from '@/components/ui/button';
import { Input, Textarea } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { useToast } from '@/components/ui/toast';
import { useOrg } from '@/features/organizations/useOrg';
import { apiGet } from '@/lib/api/client';
import { brieflyApi, type SessionRecord } from '@/lib/briefly/api';
import type { ProjectPlanRecord } from '@/lib/plans/types';
import { cn } from '@/lib/utils';
import { PlanView } from './PlanView';
import { SendDialog } from './SendDialog';
import { SessionPanel } from './SessionPanel';

interface ProjectInfo {
  id: string;
  name: string;
  description: string;
  status: string;
  category: string;
  leadName: string;
  assignedTeam: string[];
  updatedAt: string;
}

export function ProjectDetailPage({ projectId }: { projectId: string }) {
  const { activeOrgId, can } = useOrg();
  const { toast } = useToast();
  const search = useSearchParams();
  const [project, setProject] = useState<ProjectInfo | null>(null);
  const [sessions, setSessions] = useState<SessionRecord[]>([]);
  const [plans, setPlans] = useState<ProjectPlanRecord[]>([]);
  const [tab, setTab] = useState<'sessions' | 'plans'>(search.get('tab') === 'plans' ? 'plans' : 'sessions');
  const [selectedSession, setSelectedSession] = useState<string | null>(search.get('session'));
  const [selectedPlan, setSelectedPlan] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [genOpen, setGenOpen] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [instructions, setInstructions] = useState('');
  const [startDate, setStartDate] = useState('');
  const [reviseFrom, setReviseFrom] = useState(false);
  const [sendOpen, setSendOpen] = useState(false);

  const canEdit = can('projects.update');

  const load = useCallback(async () => {
    if (!activeOrgId) return;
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
      setSelectedSession((cur) => cur ?? s.items[0]?.id ?? null);
      setSelectedPlan((cur) => cur ?? pl.items[0]?.id ?? null);
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Failed to load project', 'error');
    } finally {
      setLoading(false);
    }
  }, [activeOrgId, projectId, toast]);

  useEffect(() => {
    void load();
  }, [load]);

  const session = sessions.find((s) => s.id === selectedSession) ?? null;
  const plan = plans.find((p) => p.id === selectedPlan) ?? null;
  const analysed = sessions.filter((s) => s.analysis).length;
  const minutes = Math.round(sessions.reduce((n, s) => n + (s.durationSeconds || 0), 0) / 60);
  const team = useMemo(() => project?.assignedTeam ?? [], [project]);

  async function generate() {
    if (!activeOrgId) return;
    setGenerating(true);
    try {
      const created = await brieflyApi.generatePlan(activeOrgId, projectId, {
        instructions: instructions.trim() || undefined,
        startDate: startDate || undefined,
        reviseFromPlanId: reviseFrom && plan ? plan.id : undefined,
      });
      setPlans((p) => [created, ...p]);
      setSelectedPlan(created.id);
      setTab('plans');
      setGenOpen(false);
      setInstructions('');
      toast(`Plan v${created.version} generated`, 'success');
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

  if (!activeOrgId) return null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link href="/projects" className="mb-2 inline-flex items-center gap-1 text-[12px] text-[var(--text-muted)] hover:underline">
            <ArrowLeft className="h-3.5 w-3.5" /> All projects
          </Link>
          <h1 className="text-[34px] leading-tight font-medium tracking-tight">{project?.name ?? (loading ? 'Loading…' : 'Project')}</h1>
          <div className="mt-1 flex flex-wrap items-center gap-3 text-[13px] text-[var(--text-muted)]">
            {project && <StatusDot status={project.status} />}
            {project?.leadName && <span>Client: {project.leadName}</span>}
            {project?.category && <span className="capitalize">{project.category.replace('_', ' ')}</span>}
          </div>
        </div>
        {canEdit && (
          <Button onClick={() => setGenOpen(true)} disabled={analysed === 0 && sessions.length === 0}>
            <Sparkles className="h-4 w-4" /> Generate project plan
          </Button>
        )}
      </div>

      <div className="grid grid-cols-2 gap-5 lg:grid-cols-4">
        <StatCard label="Sessions" value={sessions.length} icon={<AudioLines className="h-4 w-4" />} />
        <StatCard label="Analysed" value={analysed} />
        <StatCard label="Recorded minutes" value={minutes} />
        <StatCard highlight label="Plan versions" value={plans.length} icon={<ClipboardList className="h-4 w-4" />} />
      </div>

      <div className="inline-flex rounded-full bg-[var(--bg-card)] p-1 text-[13px]">
        {(['sessions', 'plans'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={cn(
              'cursor-pointer rounded-full px-5 py-2 capitalize',
              tab === t ? 'bg-[#111111] text-white dark:bg-white dark:text-black' : 'text-[var(--text-muted)]',
            )}
          >
            {t} ({t === 'sessions' ? sessions.length : plans.length})
          </button>
        ))}
      </div>

      {tab === 'sessions' ? (
        <div className="grid gap-5 xl:grid-cols-[340px_1fr]">
          <Panel className="p-3">
            <div className="max-h-[70vh] space-y-1 overflow-y-auto">
              {sessions.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSelectedSession(s.id)}
                  className={cn(
                    'w-full cursor-pointer rounded-2xl px-3 py-2.5 text-left',
                    s.id === selectedSession ? 'bg-[#111111] text-white dark:bg-white dark:text-black' : 'hover:bg-[var(--bg-elevated)]',
                  )}
                >
                  <div className="truncate text-[13px] font-medium">{s.title}</div>
                  <div className={cn('mt-0.5 flex items-center gap-2 text-[11px]', s.id === selectedSession ? 'opacity-70' : 'text-[var(--text-muted)]')}>
                    <span>{formatDate(s.createdAt)}</span>
                    <span>{formatDuration(s.durationSeconds)}</span>
                    <span className="capitalize">{s.status}</span>
                  </div>
                </button>
              ))}
              {!sessions.length && !loading && (
                <EmptyState title="No sessions yet" body="Record a meeting in the Briefly mobile app and link it to this project." />
              )}
              {loading && (
                <div className="flex justify-center py-6">
                  <Loader2 className="h-4 w-4 animate-spin" />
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
              />
            ) : (
              <EmptyState title="Select a session" body="Pick a session to play audio, view transcripts and analyses." />
            )}
          </Panel>
        </div>
      ) : (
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
                    'w-full cursor-pointer rounded-2xl px-3 py-2.5 text-left',
                    p.id === selectedPlan ? 'bg-[#111111] text-white dark:bg-white dark:text-black' : 'hover:bg-[var(--bg-elevated)]',
                  )}
                >
                  <div className="flex items-center justify-between text-[13px] font-medium">
                    <span>Version {p.version}</span>
                    <span className="text-[11px] capitalize opacity-70">{p.status}</span>
                  </div>
                  <div className="mt-0.5 truncate text-[11px] opacity-70">{formatDate(p.createdAt)} · {p.createdByName}</div>
                </button>
              ))}
              {!plans.length && <EmptyState title="No plans yet" body="Generate a structured plan from this project's analysed sessions." />}
            </div>
          </Panel>
          <Panel>
            {plan ? (
              <PlanView
                plan={plan}
                canEdit={canEdit || can('projects.share')}
                onMarkFinal={canEdit ? () => void markFinal() : undefined}
                onSend={() => setSendOpen(true)}
              />
            ) : (
              <EmptyState title="Select a plan version" body="Plans are versioned; every regeneration creates a new version." />
            )}
          </Panel>
        </div>
      )}

      <Modal
        open={genOpen}
        onClose={() => !generating && setGenOpen(false)}
        title="Generate project plan"
        subtitle={`Uses analyses from ${analysed} analysed session(s) plus project analyses. Creates version ${(plans[0]?.version ?? 0) + 1}.`}
        footer={
          <>
            <Button variant="outline" onClick={() => setGenOpen(false)} disabled={generating}>
              Cancel
            </Button>
            <Button onClick={() => void generate()} disabled={generating}>
              {generating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
              {generating ? 'Generating… (up to a minute)' : 'Generate'}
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
            Instructions (optional)
            <Textarea
              className="mt-1"
              placeholder="e.g. Two-week sprints, MVP by March, include QA phase"
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
            />
          </label>
          {plan && (
            <label className="flex items-center gap-2 text-[13px]">
              <input type="checkbox" className="accent-black" checked={reviseFrom} onChange={(e) => setReviseFrom(e.target.checked)} />
              Revise from version {plan.version} (keep structure, apply new information)
            </label>
          )}
        </div>
      </Modal>

      {plan && (
        <SendDialog
          open={sendOpen}
          onClose={() => setSendOpen(false)}
          orgId={activeOrgId}
          title={`Send plan v${plan.version}`}
          defaultUids={team}
          onSend={async (input) => {
            const res = await brieflyApi.sendPlan(activeOrgId, projectId, plan.id, input);
            setPlans((ps) => ps.map((p) => (p.id === plan.id ? { ...p, status: p.status === 'draft' ? 'sent' : p.status, lastSentAt: res.sentAt } : p)));
            return res;
          }}
        />
      )}
    </div>
  );
}
