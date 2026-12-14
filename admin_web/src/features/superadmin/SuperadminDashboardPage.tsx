'use client';

import {
  AlertTriangle,
  ArrowRight,
  Building2,
  LogIn,
  Mic,
  Plus,
  RefreshCw,
  Sparkles,
  Users,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';

import {
  EmptyState,
  PageHeading,
  Panel,
  PanelTitle,
  StatCard,
  StatusDot,
  formatDuration,
} from '@/components/briefly/ui';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { useOrg } from '@/features/organizations/useOrg';
import { apiGet } from '@/lib/api/client';
import { cn } from '@/lib/utils';
import { ErrorBanner, StatCardsSkeleton, TableSkeleton } from './SuperadminShared';
import { SuperadminAiTelemetryCard } from './SuperadminAiTelemetryCard';

interface OverviewPayload {
  counts: {
    organizations: number;
    activeOrganizations: number;
    suspendedOrganizations: number;
    users: number;
    leads: number;
    projects: number;
    meetings: number;
    completedMeetings: number;
    failedMeetings?: number;
    aiAnalyses: number;
  };
  planCounts: Record<string, number>;
  recentOrganizations: Array<{
    id: string;
    name: string;
    plan: string;
    status: string;
    memberCount: number;
    maxMembers?: number;
    industry: string;
    createdAt: string | null;
  }>;
  recentMeetings: Array<{
    id: string;
    organizationId: string;
    organizationName: string;
    title: string;
    status: string;
    source: string;
    durationSeconds?: number;
    provider?: string;
    createdAt: string | null;
  }>;
}

export function SuperadminDashboardPage() {
  const { inspectOrg } = useOrg();
  const router = useRouter();

  const [data, setData] = useState<OverviewPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiGet<OverviewPayload>('/superadmin/overview');
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load platform overview');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const counts = data?.counts;
  const suspendedCount = counts?.suspendedOrganizations ?? 0;
  const failedMeetingsCount = counts?.failedMeetings ?? 0;

  return (
    <div className="space-y-5">
      <PageHeading
        title="Platform Overview"
        subtitle="Cross-tenant health, subscription distribution, AI pipeline status, and recent activity."
        actions={
          <>
            <Link href="/admin/organizations" className={buttonVariants({ size: 'sm', variant: 'outline' })}>
              <Plus className="h-3.5 w-3.5" />
              Organizations
            </Link>
            <Link href="/admin/users" className={buttonVariants({ size: 'sm', variant: 'outline' })}>
              <Users className="h-3.5 w-3.5" />
              People
            </Link>
            <Button size="sm" variant="outline" onClick={() => void load()} disabled={loading}>
              <RefreshCw className={cn('h-3.5 w-3.5', loading && 'animate-spin')} />
              Refresh
            </Button>
          </>
        }
      />

      {error ? (
        <ErrorBanner title="Failed to load platform overview" message={error} onRetry={() => void load()} />
      ) : null}

      {/* Operational Health Alerts */}
      {counts && (suspendedCount > 0 || failedMeetingsCount > 0) ? (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-amber-300/70 bg-amber-50/80 px-4 py-3 text-xs text-amber-950 dark:border-amber-800/60 dark:bg-amber-950/35 dark:text-amber-200">
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
          <span className="font-semibold">Attention needed:</span>
          {suspendedCount > 0 ? (
            <Link
              href="/admin/organizations?status=suspended"
              className="inline-flex items-center gap-1 font-medium text-[var(--accent)] hover:underline"
            >
              {suspendedCount} suspended organization{suspendedCount === 1 ? '' : 's'}
              <ArrowRight className="h-3 w-3" />
            </Link>
          ) : null}
          {failedMeetingsCount > 0 ? (
            <Link
              href="/admin/recordings?status=failed"
              className="inline-flex items-center gap-1 font-medium text-red-700 hover:underline dark:text-red-300"
            >
              {failedMeetingsCount} failed AI transcription{failedMeetingsCount === 1 ? '' : 's'}
              <ArrowRight className="h-3 w-3" />
            </Link>
          ) : null}
        </div>
      ) : null}

      {loading && !data ? (
        <>
          <StatCardsSkeleton count={4} />
          <div className="grid gap-5 lg:grid-cols-2">
            <TableSkeleton rows={5} cols={3} />
            <TableSkeleton rows={5} cols={3} />
          </div>
        </>
      ) : data ? (
        <>
          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            <Link href="/admin/organizations" className="block rounded-2xl transition-opacity hover:opacity-95">
              <StatCard
                label="Organizations"
                value={counts?.organizations ?? 0}
                highlight
                icon={<Building2 className="h-4 w-4" />}
                footnote={`${counts?.activeOrganizations ?? 0} active · ${suspendedCount} suspended`}
              />
            </Link>
            <Link href="/admin/users" className="block rounded-2xl transition-opacity hover:opacity-95">
              <StatCard
                label="Platform Users"
                value={counts?.users ?? 0}
                icon={<Users className="h-4 w-4" />}
                footnote={`${counts?.projects ?? 0} projects · ${counts?.leads ?? 0} leads`}
              />
            </Link>
            <Link href="/admin/recordings" className="block rounded-2xl transition-opacity hover:opacity-95">
              <StatCard
                label="Recordings"
                value={counts?.meetings ?? 0}
                icon={<Mic className="h-4 w-4" />}
                footnote={`${counts?.completedMeetings ?? 0} completed · ${failedMeetingsCount} failed`}
              />
            </Link>
            <Link href="/admin/recordings" className="block rounded-2xl transition-opacity hover:opacity-95">
              <StatCard
                label="AI Analyses"
                value={counts?.aiAnalyses ?? 0}
                icon={<Sparkles className="h-4 w-4" />}
                footnote={
                  counts && counts.meetings > 0
                    ? `${Math.round((counts.completedMeetings / counts.meetings) * 100)}% pipeline completion`
                    : 'Across all tenants'
                }
              />
            </Link>
          </div>

          {Object.keys(data.planCounts).length > 0 && (
            <Panel className="p-4 sm:p-5">
              <PanelTitle>Organizations by Plan</PanelTitle>
              <div className="flex flex-wrap gap-3">
                {Object.entries(data.planCounts).map(([plan, count]) => (
                  <Link
                    key={plan}
                    href={`/admin/organizations?plan=${encodeURIComponent(plan)}`}
                    className="flex items-center gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 px-4 py-2.5 transition-colors hover:border-[var(--border-strong)]"
                  >
                    <Badge tone={plan === 'enterprise' ? 'brand' : 'neutral'} className="uppercase">
                      {plan}
                    </Badge>
                    <span className="font-mono text-sm font-semibold text-[var(--text-primary)] tabular-nums">
                      {count}
                    </span>
                  </Link>
                ))}
              </div>
            </Panel>
          )}

          <div className="grid gap-5 lg:grid-cols-2">
            <Panel>
              <PanelTitle
                right={
                  <Link
                    href="/admin/organizations"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent)] hover:underline"
                  >
                    All orgs <ArrowRight className="h-3 w-3" />
                  </Link>
                }
              >
                Recent Organizations
              </PanelTitle>
              {data.recentOrganizations.length === 0 ? (
                <EmptyState title="No organizations yet" body="Provision your first tenant organization to get started." />
              ) : (
                <div className="divide-y divide-[var(--border-subtle)]">
                  {data.recentOrganizations.map((org) => (
                    <div key={org.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                      <div className="min-w-0">
                        <div className="truncate font-semibold text-[var(--text-primary)]">{org.name}</div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
                          <Badge tone={org.plan === 'enterprise' ? 'brand' : 'neutral'} className="uppercase">
                            {org.plan}
                          </Badge>
                          <StatusDot status={org.status === 'suspended' ? 'blocked' : 'active'} />
                          <span className="tabular-nums">
                            {org.memberCount}
                            {org.maxMembers ? `/${org.maxMembers}` : ''} members
                          </span>
                        </div>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          inspectOrg(org.id, '/admin');
                          router.push('/');
                        }}
                      >
                        <LogIn className="h-3.5 w-3.5" />
                        Inspect Org
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </Panel>

            <Panel>
              <PanelTitle
                right={
                  <Link
                    href="/admin/recordings"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent)] hover:underline"
                  >
                    Open recordings <ArrowRight className="h-3 w-3" />
                  </Link>
                }
              >
                Recent Recordings &amp; AI Pipeline
              </PanelTitle>
              {data.recentMeetings.length === 0 ? (
                <EmptyState title="No recordings yet" body="Sessions recorded across tenants will appear here." />
              ) : (
                <div className="divide-y divide-[var(--border-subtle)]">
                  {data.recentMeetings.map((m) => (
                    <div
                      key={`${m.organizationId}-${m.id}`}
                      className="flex items-center justify-between gap-3 py-3 text-sm"
                    >
                      <div className="min-w-0">
                        <div className="truncate font-semibold text-[var(--text-primary)]">{m.title}</div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-[var(--text-muted)]">
                          <span>{m.organizationName}</span>
                          <span>·</span>
                          <span>{m.source}</span>
                          {typeof m.durationSeconds === 'number' && m.durationSeconds > 0 ? (
                            <>
                              <span>·</span>
                              <span className="tabular-nums">{formatDuration(m.durationSeconds)}</span>
                            </>
                          ) : null}
                        </div>
                      </div>
                      <StatusDot status={m.status} />
                    </div>
                  ))}
                </div>
              )}
            </Panel>
          </div>

          <SuperadminAiTelemetryCard />
        </>
      ) : null}
    </div>
  );
}
