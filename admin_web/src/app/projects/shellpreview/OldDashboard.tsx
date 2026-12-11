'use client';

import {
  ArrowLeft, ArrowRight, AudioLines, Check, ChevronDown,
  ClipboardList, GripVertical, LayoutDashboard, Mic, Plus, Search, Settings2, Sparkles,
  Users, X, TrendingUp, CalendarClock,
} from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

import { ActivityBarChart, Panel, StatusDot, formatDate, formatDuration } from '@/components/briefly/ui';
import { Button } from '@/components/ui/button';
import { PageLoader } from '@/components/ui/page-loader';
import { useAuth } from '@/features/auth/useAuth';
import { useOrg } from '@/features/organizations/useOrg';
import { brieflyApi, type DashboardData, type SessionRecord } from '@/lib/briefly/api';
import type { ProjectPlanRecord } from '@/lib/plans/types';
import { subscribeSql } from '@/lib/sqlSync';
import { cn } from '@/lib/utils';

type WidgetId = 'metrics' | 'pending' | 'sessions' | 'calendar' | 'activity' | 'statuses' | 'followUps' | 'leadFunnel' | 'upcomingWork';
type WidgetSize = 'wide' | 'half';
const DEFAULT_WIDGETS: WidgetId[] = ['metrics', 'sessions', 'pending', 'calendar', 'followUps', 'leadFunnel', 'upcomingWork'];
const LEGACY_DEFAULT_WIDGETS: WidgetId[] = ['metrics', 'sessions', 'pending', 'calendar'];
const PREVIOUS_LEGACY_WIDGETS: WidgetId[] = ['metrics', 'pending', 'sessions', 'calendar', 'activity', 'statuses'];
const DEFAULT_SIZES: Partial<Record<WidgetId, WidgetSize>> = { metrics: 'half', sessions: 'half', pending: 'half', calendar: 'half', followUps: 'half', leadFunnel: 'half' };
const WIDGET_LABELS: Record<WidgetId, string> = {
  metrics: 'Performance metrics', pending: 'Transcripts to review', sessions: 'Recent sessions',
  calendar: 'Session calendar', activity: 'Monthly activity', statuses: 'Session status',
  followUps: 'Follow-ups to revisit', leadFunnel: 'Lead conversion', upcomingWork: 'Plan deadlines',
};
const STORAGE_KEY = 'briefly_dashboard_layout_v1';

interface LayoutSetting { widgets: WidgetId[]; sizes: Partial<Record<WidgetId, WidgetSize>> }

function readLayout(): LayoutSetting {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null') as Partial<LayoutSetting> | null;
    if (saved && Array.isArray(saved.widgets)) {
      const widgets = saved.widgets.filter((id): id is WidgetId => id in WIDGET_LABELS);
      if ([LEGACY_DEFAULT_WIDGETS, PREVIOUS_LEGACY_WIDGETS].some((legacy) => widgets.length === legacy.length && widgets.every((id, index) => id === legacy[index]))) {
        return { widgets: DEFAULT_WIDGETS, sizes: DEFAULT_SIZES };
      }
      return { widgets: widgets.length ? widgets : DEFAULT_WIDGETS, sizes: { ...DEFAULT_SIZES, ...(saved.sizes ?? {}) } };
    }
  } catch { /* use defaults */ }
  return { widgets: DEFAULT_WIDGETS, sizes: DEFAULT_SIZES };
}

function monthLabel(date: Date) {
  return new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' }).format(date);
}

function CalendarWidget({ sessions }: { sessions: SessionRecord[] }) {
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const firstDay = new Date(month.getFullYear(), month.getMonth(), 1).getDay();
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const grouped = useMemo(() => {
    const map = new Map<string, SessionRecord[]>();
    sessions.forEach((session) => {
      const date = new Date(session.createdAt);
      if (date.getFullYear() !== month.getFullYear() || date.getMonth() !== month.getMonth()) return;
      const key = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
      map.set(key, [...(map.get(key) ?? []), session]);
    });
    return map;
  }, [sessions, month]);
  const selectedSessions = selectedDay ? grouped.get(selectedDay) ?? [] : [];
  const todayKey = `${new Date().getFullYear()}-${new Date().getMonth()}-${new Date().getDate()}`;

  return (
    <Panel className="h-full !p-4 sm:!p-5">
      <div className="mb-4 flex items-center justify-between">
        <div><h2 className="font-semibold">Session calendar</h2><p className="mt-0.5 text-xs text-[var(--text-muted)]">Hover a marked day for session details</p></div>
        <div className="flex items-center gap-1">
          <Button size="icon" variant="ghost" aria-label="Previous month" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}><ArrowLeft className="h-4 w-4" /></Button>
          <span className="min-w-28 text-center text-xs font-semibold">{monthLabel(month)}</span>
          <Button size="icon" variant="ghost" aria-label="Next month" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}><ArrowRight className="h-4 w-4" /></Button>
        </div>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-medium text-[var(--text-muted)]">
        {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((day) => <div key={day} className="py-1">{day}</div>)}
        {Array.from({ length: firstDay }, (_, i) => <div key={`empty-${i}`} />)}
        {Array.from({ length: days }, (_, i) => {
          const n = i + 1;
          const key = `${month.getFullYear()}-${month.getMonth()}-${n}`;
          const daySessions = grouped.get(key) ?? [];
          const details = daySessions.map((session) => `${session.title} · ${session.leadName || 'No lead'} · ${session.projectName || 'No project'} · ${formatDuration(session.durationSeconds)}`).join('\n');
          return <button key={key} type="button" title={details || `No sessions on ${monthLabel(month)} ${n}`} onClick={() => setSelectedDay(key)} className={cn('relative mx-auto flex h-8 w-8 items-center justify-center rounded-full text-xs hover:bg-[var(--bg-elevated)]', todayKey === key && 'bg-[#111827] text-white hover:bg-[#111827] dark:bg-white dark:text-black', selectedDay === key && todayKey !== key && 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-200')}>
            {n}{daySessions.length > 0 && <span className="absolute -bottom-0.5 h-1 w-1 rounded-full bg-[#2563eb]" />}
          </button>;
        })}
      </div>
      {selectedDay && <div className="mt-3 border-t border-[var(--border-subtle)] pt-3">
        {selectedSessions.length ? <div className="space-y-2">{selectedSessions.map((s) => <Link key={s.id} href={s.projectId ? `/projects/${s.projectId}?session=${encodeURIComponent(s.id)}` : `/meetings?session=${encodeURIComponent(s.id)}`} className="flex items-center justify-between gap-2 rounded-lg bg-[var(--bg-elevated)]/70 px-2.5 py-2 text-xs hover:bg-[var(--bg-elevated)]">
          <span className="min-w-0"><span className="block truncate font-medium">{s.title}</span><span className="block truncate text-[var(--text-muted)]">{s.leadName || 'No lead'} · {s.projectName || 'No project'}</span></span><span className="shrink-0 text-[var(--text-muted)]">{formatDuration(s.durationSeconds)}</span>
        </Link>)}</div> : <p className="text-xs text-[var(--text-muted)]">No sessions on this day.</p>}
      </div>}
    </Panel>
  );
}

export function OldDashboardPage() {
  const { user } = useAuth();
  const { activeOrgId, member, organization, can } = useOrg();
  const [data, setData] = useState<DashboardData | null>(null);
  const [allSessions, setAllSessions] = useState<SessionRecord[]>([]);
  const [plans, setPlans] = useState<ProjectPlanRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [customizing, setCustomizing] = useState(false);
  const [layout, setLayout] = useState<LayoutSetting>({ widgets: DEFAULT_WIDGETS, sizes: DEFAULT_SIZES });
  const [dragging, setDragging] = useState<WidgetId | null>(null);
  const [selectedWidget, setSelectedWidget] = useState<WidgetId | null>(null);
  const [dropTarget, setDropTarget] = useState<WidgetId | null>(null);
  const widgetRefs = useRef(new Map<WidgetId, HTMLDivElement>());
  const beforeLayoutRects = useRef<Map<WidgetId, DOMRect> | null>(null);

  const captureWidgetPositions = () => {
    beforeLayoutRects.current = new Map([...widgetRefs.current].map(([id, element]) => [id, element.getBoundingClientRect()]));
  };

  useEffect(() => setLayout(readLayout()), []);
  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(layout)); } catch { /* storage may be unavailable */ }
  }, [layout]);

  useLayoutEffect(() => {
    const before = beforeLayoutRects.current;
    if (!before) return;
    beforeLayoutRects.current = null;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    for (const [id, element] of widgetRefs.current) {
      const oldRect = before.get(id);
      if (!oldRect || !element.isConnected) continue;
      const nextRect = element.getBoundingClientRect();
      const dx = oldRect.left - nextRect.left;
      const dy = oldRect.top - nextRect.top;
      if (!dx && !dy) continue;
      element.animate(
        [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'translate(0, 0)' }],
        { duration: 380, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
      );
    }
  }, [layout.widgets, layout.sizes]);

  const loadDashboard = useCallback(async (silent = false) => {
    if (!activeOrgId) { setData(null); setAllSessions([]); setPlans([]); setLoading(false); return; }
    if (!silent) { setLoading(true); setError(null); }
    try {
      const [dashboard, sessions, planResult] = await Promise.all([
        brieflyApi.dashboard(activeOrgId),
        can('meetings.view') ? brieflyApi.sessions(activeOrgId) : Promise.resolve({ items: [] as SessionRecord[] }),
        can('projects.view') ? brieflyApi.orgPlans(activeOrgId).catch(() => ({ items: [] as ProjectPlanRecord[] })) : Promise.resolve({ items: [] as ProjectPlanRecord[] }),
      ]);
      setData(dashboard);
      setAllSessions(sessions.items ?? []);
      setPlans(planResult.items ?? []);
      setError(null);
    } catch (e) {
      if (!silent) setError(e instanceof Error ? e.message : 'Could not load your workspace overview.');
    } finally { if (!silent) setLoading(false); }
  }, [activeOrgId, can]);

  useEffect(() => {
    void loadDashboard();
    const unsub = (['meetings', 'leads', 'projects', 'dashboard', 'analyses'] as const).map((channel) => subscribeSql(channel, () => void loadDashboard(true)));
    return () => unsub.forEach((fn) => fn());
  }, [loadDashboard]);

  const name = member?.name || user?.displayName || user?.email?.split('@')[0] || 'there';
  const recent = useMemo(() => {
    const q = query.trim().toLowerCase();
    const sessions = allSessions.length ? allSessions : (data?.recentSessions ?? []);
    return sessions.filter((s) => !q || `${s.title} ${s.projectName} ${s.leadName} ${s.status}`.toLowerCase().includes(q)).slice(0, 10);
  }, [allSessions, data, query, activeOrgId]);
  const pending = useMemo(() => allSessions.filter((s) => Boolean(s.audioStoragePath) && !s.transcript?.fullText && !['transcribing', 'processing'].includes(s.status)).slice(0, 5), [allSessions]);
  const activeLeads = data?.stats.activeLeads ?? 0;
  const stats = data?.stats;
  const statusEntries = Object.entries(data?.statusCounts ?? {});
  const upcomingPlanItems = useMemo(() => {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const horizon = new Date(today); horizon.setDate(horizon.getDate() + 31);
    return plans.flatMap((record) => {
      const plan = record.plan;
      if (!plan) return [];
      const items: Array<{ title: string; dueDate: string; projectId: string; projectName: string; planId: string; status?: string }> = [];
      plan.phases.forEach((phase) => {
        phase.tasks.forEach((task) => task.dueDate && task.status !== 'done' && items.push({ title: task.title, dueDate: task.dueDate, projectId: record.projectId, projectName: record.projectName || 'Project', planId: record.id, status: task.status }));
        phase.milestones.forEach((milestone) => milestone.dueDate && items.push({ title: milestone.title, dueDate: milestone.dueDate, projectId: record.projectId, projectName: record.projectName || 'Project', planId: record.id }));
      });
      plan.deliverables.forEach((deliverable) => deliverable.dueDate && items.push({ title: deliverable.title, dueDate: deliverable.dueDate, projectId: record.projectId, projectName: record.projectName || 'Project', planId: record.id }));
      return items.filter((item) => { const due = new Date(`${item.dueDate}T00:00:00`); return !Number.isNaN(due.getTime()) && due <= horizon; });
    }).sort((a, b) => a.dueDate.localeCompare(b.dueDate)).slice(0, 8);
  }, [plans]);

  const saveLayout = (next: LayoutSetting) => { captureWidgetPositions(); setLayout(next); };
  const moveWidget = (from: WidgetId, to: WidgetId) => {
    captureWidgetPositions();
    setLayout((current) => {
    const widgets = [...current.widgets]; const old = widgets.indexOf(from); const target = widgets.indexOf(to);
    if (old < 0 || target < 0) return current;
    widgets.splice(old, 1); widgets.splice(target, 0, from); return { ...current, widgets };
    });
  };
  const addWidget = (id: WidgetId) => saveLayout({ ...layout, widgets: [...layout.widgets, id] });
  const removeWidget = (id: WidgetId) => saveLayout({ ...layout, widgets: layout.widgets.filter((item) => item !== id) });
  const resizeWidget = (id: WidgetId) => saveLayout({ ...layout, sizes: { ...layout.sizes, [id]: layout.sizes[id] === 'half' ? 'wide' : 'half' } });

  const renderWidget = (id: WidgetId) => {
    const head = <div className="mb-3 flex items-center justify-between gap-2"><h2 className="text-sm font-semibold">{WIDGET_LABELS[id]}</h2>{customizing && <div className="flex items-center gap-1"><button type="button" draggable aria-label={`Drag ${WIDGET_LABELS[id]}`} title="Drag to rearrange" onClick={() => setSelectedWidget(id)} onDragStart={(event) => { event.dataTransfer.effectAllowed = 'move'; event.dataTransfer.setData('text/plain', id); setDragging(id); setSelectedWidget(id); }} className="cursor-grab touch-none rounded-md p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] active:cursor-grabbing"><GripVertical className="h-3.5 w-3.5" /></button><button title="Resize widget" onClick={() => { setSelectedWidget(id); resizeWidget(id); }} className="rounded-md p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-elevated)]"><Settings2 className="h-3.5 w-3.5" /></button><button title="Remove widget" onClick={() => { setSelectedWidget((current) => current === id ? null : current); removeWidget(id); }} className="rounded-md p-1.5 text-[var(--text-muted)] hover:bg-red-50 hover:text-red-600"><X className="h-3.5 w-3.5" /></button></div>}</div>;
    if (id === 'metrics') return <Panel className="h-full !p-3 sm:!p-3.5">{head}<div className={cn('grid grid-cols-2 gap-2', layout.sizes.metrics === 'half' ? 'xl:grid-cols-2' : 'xl:grid-cols-4')}>
      {[
        { label: 'Active projects', value: stats?.activeProjects ?? 0, note: `${stats?.projects.total ?? 0} total`, Icon: ClipboardList },
        { label: 'Active leads', value: can('leads.view') ? activeLeads : '—', note: 'In progress pipeline', Icon: Users },
        { label: 'Sessions recorded', value: stats?.sessions.total ?? 0, note: `${formatDuration((stats?.totalMinutes ?? 0) * 60)} audio`, Icon: AudioLines },
        { label: 'Transcripts', value: stats?.transcripts.total ?? 0, note: `${pending.length} need attention`, Icon: Sparkles },
      ].map(({ label, value, note, Icon }) => <div key={label} className="flex min-h-[68px] items-center gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-2"><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--bg-elevated)]"><Icon className="h-4 w-4 text-[var(--text-secondary)]" /></span><span className="min-w-0 flex-1"><span className="block truncate text-[11px] font-medium text-[var(--text-muted)]">{label}</span><span className="block text-lg leading-tight font-semibold tabular-nums">{loading ? '—' : value}</span></span></div>)}
    </div></Panel>;
    if (id === 'pending') return <Panel className="h-full !p-4 sm:!p-5">{head}{pending.length ? <div className="space-y-2">{pending.map((s) => <Link key={s.id} href={`/meetings?session=${encodeURIComponent(s.id)}`} className="flex items-center gap-3 rounded-xl bg-amber-50/80 px-3 py-2.5 text-sm hover:bg-amber-100 dark:bg-amber-950/25 dark:hover:bg-amber-950/45"><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-200"><AudioLines className="h-4 w-4" /></span><span className="min-w-0 flex-1"><span className="block truncate font-medium">{s.title}</span><span className="block truncate text-xs text-[var(--text-muted)]">{s.projectName || 'Unassigned project'} · {formatDate(s.createdAt)}</span></span><span className="shrink-0 rounded-full bg-white px-2 py-1 text-[10px] font-medium text-amber-800 dark:bg-black/20 dark:text-amber-200">Transcript pending</span></Link>)}</div> : <div className="rounded-xl border border-dashed border-[var(--border-strong)] px-4 py-6 text-center text-sm text-[var(--text-muted)]"><Check className="mx-auto mb-2 h-5 w-5 text-emerald-500" />No audio is waiting for a transcript.</div>}</Panel>;
    if (id === 'sessions') return <Panel className="h-full !p-3.5 sm:!p-4">{head}<div className="mb-1 flex flex-wrap items-center justify-between gap-2"><p className="text-[11px] text-[var(--text-muted)]">Latest conversations across your projects</p><div className="relative"><Search className="absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search" aria-label="Search sessions" className="h-7 w-36 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] pl-8 pr-2 text-[11px]" /></div></div><div className="divide-y divide-[var(--border-subtle)]">{recent.slice(0, 4).map((s) => <Link key={s.id} href={s.projectId ? `/projects/${s.projectId}?session=${encodeURIComponent(s.id)}` : `/meetings?session=${encodeURIComponent(s.id)}`} className="flex items-center gap-2.5 py-2 hover:bg-[var(--bg-elevated)]/50"><span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--bg-elevated)]"><AudioLines className="h-3.5 w-3.5" /></span><span className="min-w-0 flex-1"><span className="block truncate text-[13px] font-medium">{s.title}</span><span className="block truncate text-[10px] text-[var(--text-muted)]">{s.leadName || 'No lead'} · {s.projectName || 'No project'}</span></span><StatusDot status={s.status} /><span className="hidden text-[10px] text-[var(--text-muted)] sm:block">{formatDate(s.createdAt)}</span><span className="hidden w-10 text-right text-[10px] tabular-nums text-[var(--text-muted)] sm:block">{formatDuration(s.durationSeconds)}</span></Link>)}{!recent.length && <p className="py-5 text-center text-sm text-[var(--text-muted)]">{loading ? 'Loading sessions…' : 'No sessions recorded yet.'}</p>}</div><Link href="/meetings" className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-[#2563eb]">View all sessions <ArrowRight className="h-3 w-3" /></Link></Panel>;
    if (id === 'calendar') return <CalendarWidget sessions={allSessions} />;
    if (id === 'activity') return <Panel className="h-full !p-4 sm:!p-5">{head}<ActivityBarChart data={data?.series ?? []} topKey="analyses" bottomKey="sessions" topLabel="Analyses" bottomLabel="Sessions" height={150} /></Panel>;
    if (id === 'followUps') {
      const followUps = data?.followUpLeads ?? [];
      return <Panel className="h-full !p-4 sm:!p-5">{head}<p className="-mt-2 mb-3 text-xs text-[var(--text-muted)]">Active leads with no recorded contact in 7+ days</p>{!can('leads.view') ? <p className="text-xs text-[var(--text-muted)]">Lead access is not included in your role.</p> : followUps.length ? <div className="space-y-2">{followUps.slice(0, 5).map((lead) => <Link key={lead.id} href="/leads" className="flex items-center justify-between gap-2 rounded-xl bg-[var(--bg-elevated)]/60 px-3 py-2.5 hover:bg-[var(--bg-elevated)]"><span className="min-w-0"><span className="block truncate text-sm font-medium">{lead.name}</span><span className="block text-xs capitalize text-[var(--text-muted)]">{lead.status.replace(/_/g, ' ')} · {lead.priority} priority</span></span><span className="shrink-0 text-xs text-[var(--text-muted)]">{new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(new Date(lead.lastContactedAt))}</span></Link>)}</div> : <p className="rounded-lg bg-emerald-50 px-3 py-4 text-center text-xs text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-200">No stale leads. Your pipeline is being followed up.</p>}<Link href="/leads" className="mt-3 inline-flex text-xs font-medium text-[#2563eb]">Open leads <ArrowRight className="ml-1 h-3.5 w-3.5" /></Link></Panel>;
    }
    if (id === 'leadFunnel') {
      const pipeline = data?.leadPipeline ?? {};
      const stages = [['new', 'New'], ['contacted', 'Contacted'], ['discussion', 'Discussion'], ['proposal', 'Proposal'], ['negotiation', 'Negotiation'], ['converted', 'Converted']];
      const max = Math.max(1, ...stages.map(([key]) => pipeline[key] ?? 0));
      const total = Object.values(pipeline).reduce((sum, count) => sum + count, 0);
      const rate = total ? Math.round(((pipeline.converted ?? 0) / total) * 100) : 0;
      return <Panel className="h-full !p-4 sm:!p-5">{head}{!can('leads.view') ? <p className="text-xs text-[var(--text-muted)]">Lead access is not included in your role.</p> : <><div className="mb-3 flex items-end justify-between"><span className="inline-flex items-center gap-1.5 text-2xl font-semibold tabular-nums"><TrendingUp className="h-5 w-5 text-[#2563eb]" />{rate}%</span><span className="text-xs text-[var(--text-muted)]">{pipeline.converted ?? 0} of {total} leads converted</span></div><div className="space-y-2.5">{stages.map(([key, label]) => <div key={key} className="grid grid-cols-[84px_1fr_28px] items-center gap-2 text-xs"><span className="text-[var(--text-muted)]">{label}</span><span className="h-2 overflow-hidden rounded-full bg-[var(--bg-elevated)]"><span className="block h-full rounded-full bg-[#2563eb]" style={{ width: `${Math.max(0, ((pipeline[key] ?? 0) / max) * 100)}%` }} /></span><span className="text-right font-medium tabular-nums">{pipeline[key] ?? 0}</span></div>)}</div><Link href="/leads" className="mt-3 inline-flex text-xs font-medium text-[#2563eb]">View pipeline <ArrowRight className="ml-1 h-3.5 w-3.5" /></Link></>}</Panel>;
    }
    if (id === 'upcomingWork') return <Panel className="h-full !p-4 sm:!p-5">{head}<p className="-mt-2 mb-3 text-xs text-[var(--text-muted)]">Overdue and upcoming open plan tasks and milestones</p>{upcomingPlanItems.length ? <div className="grid gap-2 sm:grid-cols-2">{upcomingPlanItems.map((item, index) => <Link key={`${item.planId}-${item.title}-${index}`} href={`/projects/${item.projectId}?tab=plans&plan=${encodeURIComponent(item.planId)}`} className="flex items-center gap-3 rounded-xl bg-[var(--bg-elevated)]/60 px-3 py-2.5 hover:bg-[var(--bg-elevated)]"><CalendarClock className="h-4 w-4 shrink-0 text-[#2563eb]" /><span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{item.title}</span><span className="block truncate text-xs text-[var(--text-muted)]">{item.projectName}</span></span><time className="shrink-0 text-xs text-[var(--text-muted)]">{new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(new Date(`${item.dueDate}T00:00:00`))}</time></Link>)}</div> : <p className="rounded-lg border border-dashed border-[var(--border-strong)] px-3 py-5 text-center text-xs text-[var(--text-muted)]">No open plan items are due within the next 30 days.</p>}</Panel>;
    return <Panel className="h-full !p-4 sm:!p-5">{head}{statusEntries.length ? <div className="space-y-2">{statusEntries.map(([status, count]) => <div key={status} className="flex items-center justify-between rounded-xl bg-[var(--bg-elevated)]/60 px-3 py-2"><StatusDot status={status} /><span className="text-sm font-semibold tabular-nums">{count}</span></div>)}</div> : <p className="text-sm text-[var(--text-muted)]">No session activity yet.</p>}</Panel>;
  };

  return <div className="space-y-3 sm:space-y-4">
    <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[var(--bg-elevated)]/80 px-4 py-4 sm:px-6">
      <div><div className="mb-1 inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]"><LayoutDashboard className="h-3 w-3" />Workspace overview</div><h1 className="text-xl font-semibold tracking-tight sm:text-2xl">Good to see you, {name}</h1><p className="mt-0.5 text-xs text-[var(--text-muted)]">{organization?.name ?? 'Your organization'} · Here’s what’s happening today.</p></div>
      <div className="flex flex-wrap gap-2">{can('meetings.record') && <Link href="/meetings"><Button variant="solid" size="sm"><Mic className="h-3.5 w-3.5" />New session</Button></Link>}{can('leads.view') && <Link href="/leads"><Button variant="outline" size="sm"><Plus className="h-3.5 w-3.5" />Add a lead</Button></Link>}<Button variant={customizing ? 'default' : 'outline'} size="sm" onClick={() => setCustomizing((v) => !v)}><Settings2 className="h-3.5 w-3.5" />{customizing ? 'Done' : 'Customize'}</Button></div>
    </section>
    {error && <div role="alert" className="rounded-xl border border-red-500/30 bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950/50 dark:text-red-300">{error}</div>}
    {customizing && <section className="rounded-2xl border border-blue-200 bg-blue-50/70 p-4 dark:border-blue-900 dark:bg-blue-950/25"><div className="mb-3 flex items-center gap-2 text-sm font-semibold"><Settings2 className="h-4 w-4" />Arrange your dashboard</div><p className="mb-3 text-xs text-[var(--text-muted)]">Use the grip on a widget to drag it. Choose a widget to highlight it, then drop another widget where you want it. Layout changes animate and save on this device.</p><div className="flex flex-wrap gap-2">{layout.widgets.map((id) => <span key={id} draggable onDragStart={(event) => { event.dataTransfer.effectAllowed = 'move'; event.dataTransfer.setData('text/plain', id); setDragging(id); setSelectedWidget(id); }} onDragOver={(event) => { event.preventDefault(); setDropTarget(id); }} onDrop={() => { if (dragging) moveWidget(dragging, id); setDragging(null); setDropTarget(null); }} onClick={() => setSelectedWidget(id)} className={cn('inline-flex cursor-grab items-center gap-2 rounded-lg border bg-[var(--bg-card)] px-2.5 py-2 text-xs transition-colors', selectedWidget === id ? 'border-blue-500 ring-2 ring-blue-500/20' : 'border-[var(--border-subtle)] hover:border-blue-300')}><GripVertical className="h-3.5 w-3.5 text-[var(--text-muted)]" />{WIDGET_LABELS[id]}<span className="text-[10px] text-[var(--text-muted)]">{layout.sizes[id] === 'half' ? 'Half' : 'Full'}</span></span>)}<div className="relative"><details><summary className="flex cursor-pointer list-none items-center gap-1 rounded-lg border border-dashed border-[var(--border-strong)] px-3 py-2 text-xs"><Plus className="h-3.5 w-3.5" />Add widget<ChevronDown className="h-3 w-3" /></summary><div className="absolute right-0 z-20 mt-1 min-w-48 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-1 shadow-lg">{(Object.keys(WIDGET_LABELS) as WidgetId[]).filter((id) => !layout.widgets.includes(id)).map((id) => <button key={id} onClick={() => addWidget(id)} className="block w-full rounded-lg px-3 py-2 text-left text-xs hover:bg-[var(--bg-elevated)]">{WIDGET_LABELS[id]}</button>)}</div></details></div><button onClick={() => saveLayout({ widgets: DEFAULT_WIDGETS, sizes: DEFAULT_SIZES })} className="rounded-lg px-3 py-2 text-xs text-[var(--text-muted)] hover:bg-[var(--bg-card)]">Reset layout</button></div></section>}
    {loading && !data ? <PageLoader sublabel="Loading your project, lead, and session overview" /> : <div className="grid grid-cols-1 items-start gap-2 xl:grid-cols-2">{layout.widgets.map((id) => <div key={id} ref={(element) => { if (element) widgetRefs.current.set(id, element); else widgetRefs.current.delete(id); }} data-dashboard-widget={id} onClick={(event) => { if (!customizing) return; setSelectedWidget(id); if ((event.target as HTMLElement).closest('a')) event.preventDefault(); }} onDragOver={(event) => { if (!customizing) return; event.preventDefault(); setDropTarget(id); }} onDragLeave={() => setDropTarget((current) => current === id ? null : current)} onDrop={(event) => { if (!customizing || !dragging) return; event.preventDefault(); moveWidget(dragging, id); setDragging(null); setDropTarget(null); }} className={cn('min-w-0 rounded-2xl transition-shadow duration-200', layout.sizes[id] !== 'half' && 'xl:col-span-2', customizing && 'hover:ring-2 hover:ring-blue-300', customizing && selectedWidget === id && 'ring-2 ring-blue-500 shadow-lg shadow-blue-500/10', customizing && dropTarget === id && dragging !== id && 'ring-2 ring-dashed ring-emerald-500')}>{renderWidget(id)}</div>)}</div>}
    {!loading && !data && !error && <div className="rounded-2xl border border-dashed border-[var(--border-strong)] p-8 text-center text-sm text-[var(--text-muted)]">Your dashboard is ready. Add a project or record a session to see activity here.</div>}
  </div>;
}
