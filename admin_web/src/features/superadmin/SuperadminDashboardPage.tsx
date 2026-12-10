'use client';

import {
  Activity,
  ArrowRight,
  Building2,
  FolderKanban,
  Globe2,
  Mic,
  RefreshCw,
  Shield,
  Sparkles,
  Users,
  UserSquare2,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { PageLoader } from '@/components/ui/page-loader';
import { useToast } from '@/components/ui/toast';
import { useOrg } from '@/features/organizations/useOrg';
import { apiGet } from '@/lib/api/client';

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
    aiAnalyses: number;
  };
  planCounts: Record<string, number>;
  recentOrganizations: Array<{
    id: string;
    name: string;
    plan: string;
    status: string;
    memberCount: number;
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
    createdAt: string | null;
  }>;
}

export function SuperadminDashboardPage() {
  const { inspectOrg } = useOrg();
  const { toast } = useToast();
  const router = useRouter();

  const [data, setData] = useState<OverviewPayload | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiGet<OverviewPayload>('/superadmin/overview');
      setData(res);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to load platform overview', 'error');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void load();
  }, [load]);

  const counts = data?.counts;
  const kpis = [
    {
      label: 'Organizations',
      value: counts ? `${counts.organizations} (${counts.activeOrganizations} active)` : '—',
      icon: Building2,
      to: '/admin/organizations',
      tone: 'text-[#3b82f6] bg-[#3b82f6]/12',
    },
    {
      label: 'Platform Users',
      value: counts ? counts.users : '—',
      icon: Users,
      to: '/admin/users',
      tone: 'text-[#3b82f6] bg-[#3b82f6]/12',
    },
    {
      label: 'Total Leads',
      value: counts ? counts.leads : '—',
      icon: UserSquare2,
      to: '/admin/organizations',
      tone: 'text-sky-600 bg-sky-500/12',
    },
    {
      label: 'Total Projects',
      value: counts ? counts.projects : '—',
      icon: FolderKanban,
      to: '/admin/organizations',
      tone: 'text-emerald-600 bg-emerald-500/12',
    },
    {
      label: 'Recordings / Meetings',
      value: counts ? counts.meetings : '—',
      icon: Mic,
      to: '/admin/recordings',
      tone: 'text-[#ff3855] bg-[#ff3855]/12',
    },
    {
      label: 'AI Transcripts & Analyses',
      value: counts ? `${counts.completedMeetings} / ${counts.aiAnalyses}` : '—',
      icon: Sparkles,
      to: '/admin/recordings',
      tone: 'text-[#d5a852] bg-[#d5a852]/15',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Globe2 className="h-5 w-5 text-brand" />
            <h1 className="text-2xl font-bold text-[var(--text-primary)]">Superadmin Control Center</h1>
          </div>
          <p className="mt-0.5 text-sm text-[var(--text-muted)]">
            Manage all admins, organizations, people, granular access matrices, recordings, and platform audit logs.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/admin/access">
            <Button size="sm" variant="outline">
              <Shield className="h-3.5 w-3.5" />
              Access &amp; Permissions
            </Button>
          </Link>
          <Link href="/admin/activity">
            <Button size="sm" variant="outline">
              <Activity className="h-3.5 w-3.5" />
              Audit Log
            </Button>
          </Link>
          <Button size="sm" variant="outline" onClick={() => void load()} disabled={loading}>
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
      </div>

      {loading && !data ? (
        <PageLoader sublabel="Loading platform overview across organizations" />
      ) : (
        <>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <Link key={k.label} href={k.to} className="group block">
              <Card className="transition-all group-hover:border-[var(--border-strong)]">
                <CardContent className="flex items-center justify-between p-5">
                  <div>
                    <div className="text-xs font-medium text-[var(--text-muted)]">{k.label}</div>
                    <div className="mt-1 text-2xl font-bold text-[var(--text-primary)]">{k.value}</div>
                  </div>
                  <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${k.tone}`}>
                    <Icon className="h-5 w-5" />
                  </div>
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>

      {data && Object.keys(data.planCounts).length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Organizations by Plan</CardTitle>
            <CardDescription>Distribution across Free, Pro, and Enterprise tiers</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-3">
            {Object.entries(data.planCounts).map(([plan, count]) => (
              <div
                key={plan}
                className="flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 px-4 py-2.5"
              >
                <Badge tone="brand" className="uppercase">
                  {plan}
                </Badge>
                <span className="font-mono text-sm font-bold text-[var(--text-primary)]">{count}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Recent Organizations</CardTitle>
              <CardDescription>Enter any workspace to manage its data directly</CardDescription>
            </div>
            <Link
              href="/admin/organizations"
              className="inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline"
            >
              All orgs <ArrowRight className="h-3 w-3" />
            </Link>
          </CardHeader>
          <CardContent className="divide-y divide-[var(--border-subtle)]">
            {(data?.recentOrganizations ?? []).map((org) => (
              <div key={org.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                <div className="min-w-0">
                  <div className="truncate font-semibold text-[var(--text-primary)]">{org.name}</div>
                  <div className="mt-0.5 flex items-center gap-2 text-xs text-[var(--text-muted)]">
                    <Badge tone="brand" className="uppercase">
                      {org.plan}
                    </Badge>
                    <Badge tone={org.status === 'suspended' ? 'danger' : 'success'}>{org.status}</Badge>
                    <span>{org.memberCount} member(s)</span>
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    inspectOrg(org.id);
                    router.push('/');
                  }}
                >
                  Manage Org
                </Button>
              </div>
            ))}
            {!loading && (data?.recentOrganizations.length ?? 0) === 0 && (
              <p className="py-6 text-center text-sm text-[var(--text-muted)]">No organizations yet.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Recent Recordings & Transcripts</CardTitle>
              <CardDescription>Latest meetings across all organizations</CardDescription>
            </div>
            <Link
              href="/admin/recordings"
              className="inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline"
            >
              Open hub <ArrowRight className="h-3 w-3" />
            </Link>
          </CardHeader>
          <CardContent className="divide-y divide-[var(--border-subtle)]">
            {(data?.recentMeetings ?? []).map((m) => (
              <div key={`${m.organizationId}-${m.id}`} className="flex items-center justify-between gap-3 py-3 text-sm">
                <div className="min-w-0">
                  <div className="truncate font-semibold text-[var(--text-primary)]">{m.title}</div>
                  <div className="mt-0.5 text-xs text-[var(--text-muted)]">
                    {m.organizationName} · {m.source}
                  </div>
                </div>
                <Badge tone={m.status === 'completed' ? 'success' : m.status === 'failed' ? 'danger' : 'brand'}>
                  {m.status}
                </Badge>
              </div>
            ))}
            {!loading && (data?.recentMeetings.length ?? 0) === 0 && (
              <p className="py-6 text-center text-sm text-[var(--text-muted)]">No meetings across platform yet.</p>
            )}
          </CardContent>
        </Card>
      </div>
        </>
      )}
    </div>
  );
}
