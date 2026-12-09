'use client';

import { ArrowRight, FolderKanban, Mic, Plus, Sparkles, Users, UserSquare2 } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuth } from '@/features/auth/useAuth';
import { useOrg } from '@/features/organizations/useOrg';
import { apiGet } from '@/lib/api/client';
import { formatDate, formatDuration } from '@/lib/formatters';
import { subscribeSql } from '@/lib/sqlSync';

interface Stats {
  leads: number | null;
  projects: number | null;
  meetings: number | null;
  members: number | null;
}

interface RecentMeeting {
  id: string;
  title: string;
  status: string;
  durationSeconds: number;
  projectName?: string;
  createdAt?: string | null;
}

interface RecentActivity {
  id: string;
  summary: string;
  actorName: string;
  createdAt?: string | null;
}

export function DashboardPage() {
  const { user } = useAuth();
  const { activeOrgId, organization, can } = useOrg();
  const [stats, setStats] = useState<Stats>({
    leads: null,
    projects: null,
    meetings: null,
    members: null,
  });
  const [recentMeetings, setRecentMeetings] = useState<RecentMeeting[]>([]);
  const [recentActivity, setRecentActivity] = useState<RecentActivity[]>([]);

  const canViewLeads = can('leads.view');
  const canViewMeetings = can('meetings.view');
  const canViewMembers = can('members.view');
  const canViewActivity = can('activity.view');

  const load = useCallback(async () => {
    if (!activeOrgId || !user) return;
    const [leadsRes, projRes, meetRes, memRes, actRes] = await Promise.all([
      canViewLeads
        ? apiGet<{ items: unknown[] }>(`/organizations/${activeOrgId}/leads?limit=200`).catch(() => null)
        : null,
      apiGet<{ items: unknown[] }>(`/organizations/${activeOrgId}/projects?limit=200`).catch(() => null),
      canViewMeetings
        ? apiGet<{ items: RecentMeeting[] }>(`/organizations/${activeOrgId}/meetings?limit=200`).catch(() => null)
        : null,
      canViewMembers
        ? apiGet<{ members: unknown[] }>(`/organizations/${activeOrgId}/members`).catch(() => null)
        : null,
      canViewActivity
        ? apiGet<{ items: Array<{ id: string; action: string; summary: string; actorName: string; createdAt: string }> }>(
            `/organizations/${activeOrgId}/activity?limit=10`,
          ).catch(() => null)
        : null,
    ]);

    setStats({
      leads: leadsRes ? leadsRes.items.length : null,
      projects: projRes ? projRes.items.length : null,
      meetings: meetRes ? meetRes.items.length : null,
      members: memRes ? memRes.members.length : null,
    });

    setRecentMeetings((meetRes?.items ?? []).slice(0, 6));
    setRecentActivity(
      (actRes?.items ?? []).slice(0, 6).map((a) => ({
        id: a.id,
        summary: a.summary || a.action,
        actorName: a.actorName || 'System',
        createdAt: a.createdAt,
      })),
    );
  }, [activeOrgId, user, canViewLeads, canViewMeetings, canViewMembers, canViewActivity]);

  useEffect(() => {
    void load();
    const unsubs = ['leads', 'projects', 'meetings', 'team', 'activity'].map((ch) =>
      subscribeSql(ch, () => void load()),
    );
    return () => unsubs.forEach((u) => u());
  }, [load]);

  const cards = [
    { label: 'Leads', value: stats.leads, icon: UserSquare2, to: '/leads', accent: 'text-[#6a2de0] bg-[#6a2de0]/12' },
    { label: 'Projects', value: stats.projects, icon: FolderKanban, to: '/projects', accent: 'text-[#bd2da6] bg-[#bd2da6]/12' },
    { label: 'Meetings', value: stats.meetings, icon: Mic, to: '/meetings', accent: 'text-[#ff3855] bg-[#ff3855]/12' },
    { label: 'Team Members', value: stats.members, icon: Users, to: '/team', accent: 'text-[#d5a852] bg-[#d5a852]/15' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">
              {organization?.name || 'Workspace Overview'}
            </h1>
            {organization?.plan && (
              <Badge tone="brand" className="uppercase">
                {organization.plan}
              </Badge>
            )}
          </div>
          <p className="mt-0.5 text-sm text-[var(--text-muted)]">
            Live CRM pipeline, projects, team access, and meeting intelligence powered by unified /api/v1 &amp; SQL Connect.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {can('meetings.record') && (
            <Link href="/meetings?capture=1">
              <Button size="sm">
                <Mic className="h-3.5 w-3.5" />
                Record / Upload Meeting
              </Button>
            </Link>
          )}
          {can('leads.create') && (
            <Link href="/leads?new=1">
              <Button size="sm" variant="outline">
                <Plus className="h-3.5 w-3.5" />
                New Lead
              </Button>
            </Link>
          )}
          <Link href="/ai-settings">
            <Button size="sm" variant="ghost">
              <Sparkles className="h-3.5 w-3.5 text-brand" />
              AI BYOK Setup
            </Button>
          </Link>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <Link key={c.label} href={c.to} className="group block">
              <Card className="transition-all duration-150 group-hover:border-[var(--border-strong)]">
                <CardContent className="flex items-center justify-between p-5">
                  <div>
                    <p className="text-xs font-medium text-[var(--text-muted)]">{c.label}</p>
                    <p className="mt-1 text-2xl font-bold text-[var(--text-primary)]">
                      {c.value == null ? '—' : c.value}
                    </p>
                  </div>
                  <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${c.accent}`}>
                    <Icon className="h-5 w-5" />
                  </div>
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Recent Meetings &amp; Transcripts</CardTitle>
              <CardDescription>Recordings, uploads, and AI insights</CardDescription>
            </div>
            <Link href="/meetings" className="inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline">
              View all <ArrowRight className="h-3 w-3" />
            </Link>
          </CardHeader>
          <CardContent>
            {recentMeetings.length === 0 ? (
              <p className="py-6 text-center text-sm text-[var(--text-muted)]">No meetings recorded yet.</p>
            ) : (
              <div className="divide-y divide-[var(--border-subtle)]">
                {recentMeetings.map((m) => (
                  <Link
                    key={m.id}
                    href={`/meetings?id=${m.id}`}
                    className="flex items-center justify-between gap-3 py-3 text-sm transition-colors hover:bg-[var(--bg-elevated)]/40"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-semibold text-[var(--text-primary)]">{m.title}</div>
                      <div className="mt-0.5 text-xs text-[var(--text-muted)]">
                        {m.projectName ? `${m.projectName} · ` : ''}
                        {formatDuration(m.durationSeconds)} · {formatDate(m.createdAt)}
                      </div>
                    </div>
                    <Badge
                      tone={
                        m.status === 'completed'
                          ? 'success'
                          : m.status === 'failed'
                            ? 'danger'
                            : m.status === 'processing'
                              ? 'warning'
                              : 'brand'
                      }
                    >
                      {m.status}
                    </Badge>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Recent Organization Activity</CardTitle>
              <CardDescription>Audit log across team, leads &amp; projects</CardDescription>
            </div>
            {canViewActivity && (
              <Link href="/activity" className="inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline">
                Full log <ArrowRight className="h-3 w-3" />
              </Link>
            )}
          </CardHeader>
          <CardContent>
            {recentActivity.length === 0 ? (
              <p className="py-6 text-center text-sm text-[var(--text-muted)]">
                {canViewActivity ? 'No activity events yet.' : 'Activity log hidden for your role.'}
              </p>
            ) : (
              <div className="divide-y divide-[var(--border-subtle)]">
                {recentActivity.map((item) => (
                  <div key={item.id} className="flex items-start justify-between gap-3 py-3 text-sm">
                    <div className="min-w-0">
                      <div className="font-medium text-[var(--text-primary)]">{item.summary}</div>
                      <div className="mt-0.5 text-xs text-[var(--text-muted)]">{item.actorName}</div>
                    </div>
                    <div className="shrink-0 text-xs text-[var(--text-muted)]">{formatDate(item.createdAt)}</div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
