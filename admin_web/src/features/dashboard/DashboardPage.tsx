'use client';

import { AudioLines, ClipboardList, FileText, FolderKanban, MoreHorizontal, Search, SlidersHorizontal } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';

import {
  HatchedBarChart,
  PageHeading,
  Panel,
  PanelTitle,
  ProgressHatched,
  StatCard,
  StatusDot,
  TrendChip,
  formatDate,
  formatDuration,
} from '@/components/briefly/ui';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/features/auth/useAuth';
import { useOrg } from '@/features/organizations/useOrg';
import { brieflyApi, type DashboardData } from '@/lib/briefly/api';
import { cn } from '@/lib/utils';

export function DashboardPage() {
  const { user } = useAuth();
  const { activeOrgId, member, organization } = useOrg();
  const router = useRouter();
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<string | null>(null);

  useEffect(() => {
    if (!activeOrgId) return;
    let cancelled = false;
    brieflyApi
      .dashboard(activeOrgId)
      .then((d) => {
        if (!cancelled) {
          setData(d);
          setError(null);
        }
      })
      .catch((e: unknown) => !cancelled && setError(e instanceof Error ? e.message : 'Failed to load dashboard'));
    return () => {
      cancelled = true;
    };
  }, [activeOrgId]);

  const name = member?.name || user?.displayName || user?.email?.split('@')[0] || 'there';
  const recent = useMemo(
    () =>
      (data?.recentSessions ?? []).filter(
        (s) => !query || `${s.title} ${s.projectName} ${s.status}`.toLowerCase().includes(query.toLowerCase()),
      ),
    [data, query],
  );
  const st = data?.stats;
  const minutesGoal = 600;

  return (
    <div className="space-y-5">
      <PageHeading
        title={`Welcome back, ${name}`}
        subtitle={`Here's what's happening with ${organization?.name ?? 'your workspace'}'s meetings, transcripts and project plans.`}
      />
      {error && <div className="rounded-[20px] bg-red-50 px-5 py-3 text-sm text-red-700">{error}</div>}

      {/* Row 1 */}
      <div className="grid gap-5 xl:grid-cols-[1.05fr_1.35fr_1.1fr]">
        <Panel className="flex flex-col gap-5">
          <div className="flex items-center justify-between">
            <span className="text-[13px] text-[var(--text-muted)]">Total sessions recorded</span>
            <span className="rounded-full bg-[var(--bg-elevated)] px-3 py-1 text-[12px] font-medium">All projects</span>
          </div>
          <div>
            <div className="text-[40px] leading-none font-bold tracking-tight">{st?.sessions.total ?? '—'}</div>
            <div className="mt-2 flex items-center gap-2 text-[12px] text-[var(--text-muted)]">
              <TrendChip value={st?.sessions.trendPct ?? 0} /> This month · {formatDuration((st?.totalMinutes ?? 0) * 60)} of audio
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" className="flex-1" onClick={() => router.push('/meetings')}>
              Sessions
            </Button>
            <Button className="flex-1" onClick={() => router.push('/plans')}>
              Plans
            </Button>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {[
              { label: 'Active projects', value: st?.activeProjects ?? 0, active: true },
              { label: 'Email delivery', value: data?.delivery.emailConfigured ? 'On' : 'In-app', active: Boolean(data?.delivery.emailConfigured) },
            ].map((w) => (
              <div key={w.label} className="rounded-2xl bg-[var(--bg-elevated)] p-3">
                <div className="text-[11px] text-[var(--text-muted)]">{w.label}</div>
                <div className="mt-1 text-lg font-bold">{w.value}</div>
                <div className="mt-1 inline-flex items-center gap-1 text-[11px]">
                  <span className={cn('h-1.5 w-1.5 rounded-full', w.active ? 'bg-emerald-500' : 'bg-gray-400')} />
                  {w.active ? 'Active' : 'Inactive'}
                </div>
              </div>
            ))}
          </div>
        </Panel>

        <Panel>
          <PanelTitle right={<span className="text-[12px] text-[var(--text-muted)]">Last 8 months</span>}>Sessions &amp; analyses</PanelTitle>
          <div className="mb-3 text-[28px] font-bold tracking-tight">
            {st?.analyses.total ?? 0}
            <span className="ml-2 text-sm font-normal text-[var(--text-muted)]">analyses generated</span>
          </div>
          <HatchedBarChart data={data?.series ?? []} topKey="analyses" bottomKey="sessions" topLabel="Analyses" bottomLabel="Sessions" />
        </Panel>

        <div className="grid grid-cols-2 gap-5">
          <StatCard label="Projects" value={st?.projects.total ?? '—'} trend={st?.projects.trendPct} icon={<FolderKanban className="h-4 w-4" />} />
          <StatCard label="Sessions" value={st?.sessions.total ?? '—'} trend={st?.sessions.trendPct} icon={<AudioLines className="h-4 w-4" />} />
          <StatCard label="Transcripts" value={st?.transcripts.total ?? '—'} trend={st?.transcripts.trendPct} icon={<FileText className="h-4 w-4" />} />
          <StatCard highlight label="Plans generated" value={st?.plans.total ?? '—'} trend={st?.plans.trendPct} icon={<ClipboardList className="h-4 w-4" />} />
        </div>
      </div>

      {/* Row 2 */}
      <div className="grid gap-5 xl:grid-cols-[1fr_1fr_2.4fr]">
        <Panel>
          <PanelTitle>Monthly recording goal</PanelTitle>
          <div className="mb-3 text-[13px] text-[var(--text-muted)]">
            <span className="text-[22px] font-bold text-[var(--text-primary)]">{st?.totalMinutes ?? 0} min</span> of {minutesGoal} min
          </div>
          <ProgressHatched value={st?.totalMinutes ?? 0} max={minutesGoal} />
          <div className="mt-5 space-y-2 text-[13px]">
            {Object.entries(data?.statusCounts ?? {}).map(([k, v]) => (
              <div key={k} className="flex items-center justify-between">
                <StatusDot status={k} />
                <span className="font-semibold">{v}</span>
              </div>
            ))}
          </div>
        </Panel>

        <Panel>
          <PanelTitle>Pipeline</PanelTitle>
          <div className="space-y-3">
            <div className="rounded-2xl bg-[#111111] p-4 text-white">
              <div className="text-[11px] text-white/60">Transcripts generated</div>
              <div className="mt-6 text-2xl font-bold">{st?.transcripts.total ?? 0}</div>
              <div className="mt-1 text-[11px] text-white/60">from {st?.sessions.total ?? 0} sessions</div>
            </div>
            <div className="hatch-blue rounded-2xl p-4 text-white">
              <div className="text-[11px] text-white/80">Project plans</div>
              <div className="mt-6 text-2xl font-bold">{st?.plans.total ?? 0}</div>
              <div className="mt-1 text-[11px] text-white/80">{st?.plans.thisMonth ?? 0} this month</div>
            </div>
          </div>
        </Panel>

        <Panel className="overflow-hidden">
          <PanelTitle
            right={
              <div className="flex items-center gap-2">
                <div className="relative">
                  <Search className="absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search"
                    className="h-9 w-44 rounded-full border border-[var(--border-strong)] bg-[var(--bg-card)] pr-3 pl-8 text-[13px] focus:outline-none"
                  />
                </div>
                <Button variant="outline" size="sm" onClick={() => router.push('/meetings')}>
                  <SlidersHorizontal className="h-3.5 w-3.5" /> Filter
                </Button>
              </div>
            }
          >
            Recent sessions
          </PanelTitle>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead className="text-[12px] text-[var(--text-muted)]">
                <tr>
                  <th className="w-8 py-2" />
                  <th className="py-2 pr-3 font-normal">Session</th>
                  <th className="py-2 pr-3 font-normal">Project</th>
                  <th className="py-2 pr-3 font-normal">Duration</th>
                  <th className="py-2 pr-3 font-normal">Status</th>
                  <th className="py-2 pr-3 font-normal">Date</th>
                  <th className="py-2" />
                </tr>
              </thead>
              <tbody>
                {recent.map((s) => (
                  <tr
                    key={s.id}
                    onClick={() => setSelected(s.id)}
                    className={cn('cursor-pointer', selected === s.id ? 'bg-[var(--bg-elevated)]' : 'hover:bg-[var(--bg-elevated)]/60')}
                  >
                    <td className="py-2.5 pl-1">
                      <span
                        className={cn(
                          'flex h-4 w-4 items-center justify-center rounded-[5px] border',
                          selected === s.id ? 'border-[#111111] bg-[#111111] text-white' : 'border-[var(--border-strong)]',
                        )}
                      >
                        {selected === s.id ? '✓' : ''}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3">
                      <span className="flex items-center gap-2 font-medium">
                        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--bg-elevated)]">
                          <AudioLines className="h-3.5 w-3.5" />
                        </span>
                        {s.title}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3 text-[var(--text-muted)]">
                      {s.projectId ? (
                        <Link href={`/projects/${s.projectId}`} onClick={(e) => e.stopPropagation()} className="hover:underline">
                          {s.projectName || 'Project'}
                        </Link>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="py-2.5 pr-3">{formatDuration(s.durationSeconds)}</td>
                    <td className="py-2.5 pr-3">
                      <StatusDot status={s.status} />
                    </td>
                    <td className="py-2.5 pr-3 text-[var(--text-muted)]">{formatDate(s.createdAt)}</td>
                    <td className="py-2.5 text-right">
                      <button
                        type="button"
                        aria-label="Open session"
                        onClick={(e) => {
                          e.stopPropagation();
                          router.push(s.projectId ? `/projects/${s.projectId}?session=${s.id}` : `/meetings?session=${s.id}`);
                        }}
                        className="cursor-pointer rounded-full p-1 hover:bg-[var(--bg-card)]"
                      >
                        <MoreHorizontal className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
                {!recent.length && (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-[var(--text-muted)]">
                      {data ? 'No sessions yet. Record one from the mobile app or the Sessions page.' : 'Loading…'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>
    </div>
  );
}
