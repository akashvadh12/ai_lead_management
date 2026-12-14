'use client';

import { ClipboardList, Inbox, Mail } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { EmptyState, PageHeading, Panel, StatCard, StatusDot, formatDate } from '@/components/briefly/ui';
import { PageLoader } from '@/components/ui/page-loader';
import { SlidingTabs } from '@/components/ui/sliding-tabs';
import { useOrg } from '@/features/organizations/useOrg';
import { brieflyApi } from '@/lib/briefly/api';
import { planStats, type ProjectPlanRecord } from '@/lib/plans/types';
import { notifySql, subscribeSql } from '@/lib/sqlSync';
import { cn } from '@/lib/utils';

type Notification = Awaited<ReturnType<typeof brieflyApi.notifications>>['items'][number];

export function PlansPage() {
  const { activeOrgId } = useOrg();
  const params = useSearchParams();
  const router = useRouter();
  const queryTab = params.get('tab');
  const [tab, setTab] = useState<'plans' | 'inbox'>(queryTab === 'inbox' ? 'inbox' : 'plans');
  const [plans, setPlans] = useState<ProjectPlanRecord[]>([]);
  const [inbox, setInbox] = useState<Notification[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setTab(queryTab === 'inbox' ? 'inbox' : 'plans');
  }, [queryTab]);

  function selectTab(next: 'plans' | 'inbox') {
    setTab(next);
    router.replace(next === 'inbox' ? '/plans?tab=inbox' : '/plans', { scroll: false });
  }

  const load = useCallback(
    async (opts: { silent?: boolean } = {}) => {
      if (!activeOrgId) {
        setPlans([]);
        setInbox([]);
        setLoading(false);
        return;
      }
      if (!opts.silent) {
        setLoading(true);
        setPlans([]);
        setInbox([]);
        setOpen(null);
      }
      const [p, n] = await Promise.all([
        brieflyApi.orgPlans(activeOrgId).catch(() => null),
        brieflyApi.notifications(activeOrgId).catch(() => null),
      ]);
      if (p) setPlans(p.items);
      if (n) setInbox(n.items);
      if (!opts.silent) setLoading(false);
    },
    [activeOrgId],
  );

  useEffect(() => {
    void load();
    const u1 = subscribeSql('plans', () => void load({ silent: true }));
    const u2 = subscribeSql('notifications', () => void load({ silent: true }));
    const u3 = subscribeSql('projects', () => void load({ silent: true }));
    return () => {
      u1();
      u2();
      u3();
    };
  }, [load]);

  const latestByProject = useMemo(() => {
    const m = new Map<string, ProjectPlanRecord>();
    for (const p of plans) {
      const cur = m.get(p.projectId);
      if (!cur || p.version > cur.version) m.set(p.projectId, p);
    }
    return [...m.values()];
  }, [plans]);
  const unread = inbox.filter((n) => !n.readAt).length;

  async function openNotification(n: Notification) {
    setOpen(open === n.id ? null : n.id);
    if (!n.readAt && activeOrgId) {
      await brieflyApi.markRead(activeOrgId, n.id).catch(() => undefined);
      setInbox((xs) => xs.map((x) => (x.id === n.id ? { ...x, readAt: new Date().toISOString() } : x)));
      notifySql('notifications');
    }
  }

  return (
    <div className="space-y-5">
      <PageHeading title="Project plans" subtitle="AI-generated, versioned delivery plans for every project, and everything sent to you." />

      <div className="grid grid-cols-2 gap-5 lg:grid-cols-4">
        <StatCard label="Plan versions" value={plans.length} icon={<ClipboardList className="h-4 w-4" />} />
        <StatCard label="Projects with a plan" value={latestByProject.length} />
        <StatCard label="Sent to members" value={plans.filter((p) => p.lastSentAt).length} icon={<Mail className="h-4 w-4" />} />
        <StatCard highlight label="Unread in inbox" value={unread} icon={<Inbox className="h-4 w-4" />} />
      </div>

      <SlidingTabs
        ariaLabel="Plans and inbox"
        variant="pill"
        value={tab}
        onChange={selectTab}
        items={[
          { id: 'plans', label: 'Plans', badge: plans.length },
          { id: 'inbox', label: 'Inbox', badge: unread > 0 ? unread : undefined },
        ]}
      />

      {loading && plans.length === 0 && inbox.length === 0 ? (
        <PageLoader sublabel="Fetching delivery plans and inbox updates" />
      ) : tab === 'plans' ? (
        <Panel className="overflow-x-auto">
          <table className="w-full text-left text-[13px]">
            <thead className="text-[12px] text-[var(--text-muted)]">
              <tr>
                <th className="py-2 pr-3 font-normal">Plan</th>
                <th className="py-2 pr-3 font-normal">Project</th>
                <th className="py-2 pr-3 font-normal">Version</th>
                <th className="py-2 pr-3 font-normal">Tasks</th>
                <th className="py-2 pr-3 font-normal">Est. hours</th>
                <th className="py-2 pr-3 font-normal">Status</th>
                <th className="py-2 font-normal">Updated</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {plans.map((p) => {
                const s = planStats(p.plan);
                return (
                  <tr key={p.id} className="hover:bg-[var(--bg-elevated)]/60">
                    <td className="py-2.5 pr-3 font-medium">
                      <Link
                        href={`/projects/${p.projectId}?tab=plans&plan=${p.id}`}
                        className="text-[var(--text-primary)] hover:text-[#2563eb] hover:underline"
                      >
                        {p.title}
                      </Link>
                    </td>
                    <td className="py-2.5 pr-3 text-[var(--text-muted)]">{p.projectName || '—'}</td>
                    <td className="py-2.5 pr-3">v{p.version}</td>
                    <td className="py-2.5 pr-3">{s.tasks}</td>
                    <td className="py-2.5 pr-3">{s.estimateHours}</td>
                    <td className="py-2.5 pr-3">
                      <StatusDot status={p.status} />
                    </td>
                    <td className="py-2.5 text-[var(--text-muted)]">{formatDate(p.updatedAt || p.createdAt)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {!plans.length && !loading && (
            <EmptyState title="No plans yet" body="Open a project and generate a plan from its analysed sessions." />
          )}
        </Panel>
      ) : (
        <Panel>
          <div className="divide-y divide-[var(--border-subtle)]">
            {inbox.map((n) => (
              <div key={n.id} className="py-3">
                <button type="button" onClick={() => void openNotification(n)} className="flex w-full cursor-pointer items-start gap-3 text-left">
                  <span className={cn('mt-1.5 h-2 w-2 shrink-0 rounded-full', n.readAt ? 'bg-transparent' : 'bg-red-500')} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] font-medium">{n.subject}</span>
                    <span className="block text-[12px] text-[var(--text-muted)]">
                      From {n.senderName || 'a teammate'} · {formatDate(n.createdAt)} · {n.entityType}
                      {n.channel === 'email' ? ' · emailed' : ''}
                    </span>
                  </span>
                  {n.projectId && (
                    <Link
                      href={`/projects/${n.projectId}${
                        n.entityType === 'plan'
                          ? `?tab=plans&plan=${encodeURIComponent(n.entityId)}`
                          : `?session=${encodeURIComponent(n.entityId)}`
                      }`}
                      onClick={(e) => e.stopPropagation()}
                      className="rounded-full border border-[var(--border-strong)] px-3 py-1 text-[12px] hover:bg-[var(--bg-elevated)]"
                    >
                      Open
                    </Link>
                  )}
                </button>
                {open === n.id && (
                  <pre className="mt-3 ml-5 max-h-[420px] overflow-y-auto rounded-2xl bg-[var(--bg-elevated)] p-4 font-sans text-[13px] whitespace-pre-wrap">
                    {n.body}
                  </pre>
                )}
              </div>
            ))}
          </div>
          {!inbox.length && !loading && <EmptyState title="Inbox is empty" body="Plans and analyses sent to you appear here." />}
        </Panel>
      )}
    </div>
  );
}
