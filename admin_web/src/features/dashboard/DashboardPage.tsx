'use client';

import { ArrowUpRight, AudioLines, ClipboardList, FolderKanban, Inbox, Mic, Search, Sparkles, X } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';

import {
  ActivityBarChart,
  PageHeading,
  Panel,
  PanelTitle,
  StatCard,
  StatusDot,
  formatDate,
  formatDuration,
} from '@/components/briefly/ui';
import { Button } from '@/components/ui/button';
import { PageLoader } from '@/components/ui/page-loader';
import { useAuth } from '@/features/auth/useAuth';
import { useOrg } from '@/features/organizations/useOrg';
import { brieflyApi, type DashboardData } from '@/lib/briefly/api';
import { subscribeSql } from '@/lib/sqlSync';
import { cn } from '@/lib/utils';

export function DashboardPage() {
  const { user } = useAuth();
  const { activeOrgId, member, organization, can } = useOrg();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');

  const loadDashboard = useCallback(
    async (opts: { silent?: boolean } = {}) => {
      if (!activeOrgId) {
        setData(null);
        setError(null);
        setLoading(false);
        return;
      }
      if (!opts.silent) {
        setData(null);
        setError(null);
        setLoading(true);
      }
      try {
        const d = await brieflyApi.dashboard(activeOrgId);
        setData(d);
        setError(null);
      } catch (e: unknown) {
        if (!opts.silent) {
          setError(e instanceof Error ? e.message : 'Failed to load dashboard');
        }
      } finally {
        if (!opts.silent) {
          setLoading(false);
        }
      }
    },
    [activeOrgId],
  );

  useEffect(() => {
    void loadDashboard();
    const unsubs = (
      ['meetings', 'leads', 'projects', 'team', 'dashboard', 'analyses', 'plans'] as const
    ).map((ch) => subscribeSql(ch, () => void loadDashboard({ silent: true })));
    return () => {
      unsubs.forEach((u) => u());
    };
  }, [loadDashboard]);

  const name = member?.name || user?.displayName || user?.email?.split('@')[0] || 'there';
  const recent = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (data?.recentSessions ?? []).filter(
      (s) => !q || `${s.title} ${s.projectName} ${s.status}`.toLowerCase().includes(q),
    );
  }, [data, query]);

  const st = data?.stats;
  const totalAudio = st?.totalMinutes ? formatDuration(st.totalMinutes * 60) : '00:00';
  const statusEntries = Object.entries(data?.statusCounts ?? {});

  return (
    <div className="space-y-5">
      <PageHeading
        title={`Welcome back, ${name}`}
        subtitle={`Workspace overview for ${organization?.name ?? 'your organization'}.`}
        actions={
          <>
            {can('meetings.record') && (
              <Link href="/meetings">
                <Button variant="solid" size="sm">
                  <Mic className="h-3.5 w-3.5" /> Record or upload session
                </Button>
              </Link>
            )}
            {can('projects.view') && (
              <Link href="/projects">
                <Button variant="outline" size="sm">
                  <FolderKanban className="h-3.5 w-3.5" /> Projects
                </Button>
              </Link>
            )}
            <Link href="/plans?tab=inbox">
              <Button variant="outline" size="sm">
                <Inbox className="h-3.5 w-3.5" /> Inbox
              </Button>
            </Link>
          </>
        }
      />

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-500/30 bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950/50 dark:text-red-300"
        >
          {error}
        </div>
      )}

      {loading && !data ? (
        <PageLoader sublabel="Loading workspace metrics and recent sessions" />
      ) : (
        <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Active projects"
          value={loading ? '—' : (st?.activeProjects ?? 0)}
          trend={st?.projects.trendPct}
          footnote={`${st?.projects.total ?? 0} total`}
          icon={<FolderKanban className="h-4 w-4" />}
        />
        <StatCard
          label="Recorded sessions"
          value={loading ? '—' : (st?.sessions.total ?? 0)}
          trend={st?.sessions.trendPct}
          footnote={`${totalAudio} of audio`}
          icon={<AudioLines className="h-4 w-4" />}
        />
        <StatCard
          label="AI analyses"
          value={loading ? '—' : (st?.analyses.total ?? 0)}
          trend={st?.analyses.trendPct}
          footnote={`${st?.transcripts.total ?? 0} transcripts`}
          icon={<Sparkles className="h-4 w-4" />}
        />
        <StatCard
          highlight
          label="Project plans"
          value={loading ? '—' : (st?.plans.total ?? 0)}
          trend={st?.plans.trendPct}
          footnote={`${st?.plans.thisMonth ?? 0} this month`}
          icon={<ClipboardList className="h-4 w-4" />}
        />
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.1fr_1.9fr]">
        <div className="space-y-5">
          <Panel>
            <PanelTitle right={<span className="text-xs text-[var(--text-muted)]">Last 8 months</span>}>
              Monthly activity
            </PanelTitle>
            <ActivityBarChart
              data={data?.series ?? []}
              topKey="analyses"
              bottomKey="sessions"
              topLabel="Analyses"
              bottomLabel="Sessions"
            />
          </Panel>

          <Panel>
            <PanelTitle
              right={
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--bg-elevated)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-secondary)]">
                  <span
                    className={cn(
                      'h-1.5 w-1.5 rounded-full',
                      data?.delivery.emailConfigured ? 'bg-emerald-500' : 'bg-slate-400',
                    )}
                    aria-hidden="true"
                  />
                  {data?.delivery.emailConfigured ? 'Email + in-app' : 'In-app only'}
                </span>
              }
            >
              Session status
            </PanelTitle>
            {statusEntries.length > 0 ? (
              <div className="space-y-2 text-sm">
                {statusEntries.map(([statusKey, count]) => (
                  <div
                    key={statusKey}
                    className="flex items-center justify-between rounded-xl bg-[var(--bg-elevated)]/60 px-3 py-2"
                  >
                    <StatusDot status={statusKey} />
                    <span className="font-semibold text-[var(--text-primary)] tabular-nums">{count}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-[var(--text-muted)]">
                {loading ? 'Loading status breakdown…' : 'No sessions recorded yet.'}
              </p>
            )}
          </Panel>
        </div>

        <Panel className="overflow-hidden">
          <PanelTitle
            right={
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]"
                    aria-hidden="true"
                  />
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Filter recent sessions…"
                    aria-label="Filter recent sessions"
                    className="h-9 w-48 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-card)] pr-8 pl-8 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[#2563eb] focus:outline-none focus:ring-2 focus:ring-[#2563eb]/20 sm:w-56"
                  />
                  {query && (
                    <button
                      type="button"
                      onClick={() => setQuery('')}
                      aria-label="Clear search"
                      className="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer rounded-md p-0.5 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
                <Link
                  href="/meetings"
                  className="inline-flex h-9 items-center gap-1 rounded-xl border border-[var(--border-strong)] px-3 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                >
                  All sessions <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            }
          >
            Recent sessions
          </PanelTitle>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[var(--border-subtle)] text-xs text-[var(--text-muted)]">
                <tr>
                  <th className="py-2 pr-3 font-medium">Session</th>
                  <th className="py-2 pr-3 font-medium">Project</th>
                  <th className="py-2 pr-3 font-medium">Duration</th>
                  <th className="py-2 pr-3 font-medium">Status</th>
                  <th className="py-2 pr-3 font-medium">Date</th>
                  <th className="py-2 text-right font-medium">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {recent.map((s) => {
                  const sessionHref = s.projectId
                    ? `/projects/${s.projectId}?session=${encodeURIComponent(s.id)}`
                    : `/meetings?session=${encodeURIComponent(s.id)}`;
                  return (
                    <tr key={s.id} className="transition-colors hover:bg-[var(--bg-elevated)]/50">
                      <td className="py-3 pr-3">
                        <Link
                          href={sessionHref}
                          className="inline-flex items-center gap-2 font-medium text-[var(--text-primary)] hover:text-[#2563eb] hover:underline"
                        >
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--bg-elevated)] text-[var(--text-secondary)]">
                            <AudioLines className="h-3.5 w-3.5" />
                          </span>
                          <span className="truncate">{s.title}</span>
                        </Link>
                      </td>
                      <td className="py-3 pr-3 text-[var(--text-muted)]">
                        {s.projectId ? (
                          <Link href={`/projects/${s.projectId}`} className="hover:text-[var(--text-primary)] hover:underline">
                            {s.projectName || 'Project'}
                          </Link>
                        ) : (
                          'Unassigned'
                        )}
                      </td>
                      <td className="py-3 pr-3 font-mono text-xs text-[var(--text-secondary)] tabular-nums">
                        {formatDuration(s.durationSeconds)}
                      </td>
                      <td className="py-3 pr-3">
                        <StatusDot status={s.status} />
                      </td>
                      <td className="py-3 pr-3 text-xs text-[var(--text-muted)]">{formatDate(s.createdAt)}</td>
                      <td className="py-3 text-right">
                        <Link
                          href={sessionHref}
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-2.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                        >
                          Open <ArrowUpRight className="h-3.5 w-3.5" />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
                {!recent.length && (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-sm text-[var(--text-muted)]">
                      {loading
                        ? 'Loading recent sessions…'
                        : query
                          ? 'No recent sessions match your search.'
                          : 'No sessions yet. Record or upload audio from Sessions or the mobile app.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>
        </>
      )}
    </div>
  );
}
