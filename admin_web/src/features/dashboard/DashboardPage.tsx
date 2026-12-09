import {
  collection,
  collectionGroup,
  getCountFromServer,
  limit,
  onSnapshot,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { FolderKanban, Mic, Users, UserSquare2 } from 'lucide-react';

import { db } from '@/app/firebase';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useOrg } from '@/features/organizations/useOrg';
import { formatDate } from '@/lib/formatters';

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
  createdAt?: { toDate(): Date } | null;
}

export function DashboardPage() {
  const { activeOrgId, organization, can } = useOrg();
  const [stats, setStats] = useState<Stats>({
    leads: null,
    projects: null,
    meetings: null,
    members: null,
  });
  const [recentMeetings, setRecentMeetings] = useState<RecentMeeting[]>([]);
  const canViewMeetings = can('meetings.view');

  useEffect(() => {
    if (!activeOrgId) return;
    let cancelled = false;

    async function loadCounts() {
      const [leadsCount, projectsCount, meetingsCount, membersCount] = await Promise.all([
        can('leads.view')
          ? getCountFromServer(collection(db, 'organizations', activeOrgId!, 'leads')).then((s) => s.data().count)
          : Promise.resolve(null),
        can('projects.view')
          ? getCountFromServer(
              query(collectionGroup(db, 'projects'), where('organizationId', '==', activeOrgId)),
            ).then((s) => s.data().count)
          : Promise.resolve(null),
        canViewMeetings
          ? getCountFromServer(collection(db, 'organizations', activeOrgId!, 'meetings')).then((s) => s.data().count)
          : Promise.resolve(null),
        can('members.view')
          ? getCountFromServer(collection(db, 'organizations', activeOrgId!, 'members')).then((s) => s.data().count)
          : Promise.resolve(null),
      ]);
      if (!cancelled) {
        setStats({
          leads: leadsCount,
          projects: projectsCount,
          meetings: meetingsCount,
          members: membersCount,
        });
      }
    }

    void loadCounts();

    if (!canViewMeetings) {
      return () => {
        cancelled = true;
      };
    }

    const q = query(
      collection(db, 'organizations', activeOrgId, 'meetings'),
      orderBy('createdAt', 'desc'),
      limit(8),
    );
    const unsub = onSnapshot(q, (snap) => {
      setRecentMeetings(
        snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            title: String(data.title ?? 'Untitled'),
            status: String(data.status ?? 'recorded'),
            createdAt: data.createdAt as { toDate(): Date } | undefined,
          };
        }),
      );
    });

    return () => {
      cancelled = true;
      unsub();
    };
  }, [activeOrgId, can, canViewMeetings]);

  const visibleMeetings = canViewMeetings ? recentMeetings : [];

  const cards = [
    { label: 'Leads', value: stats.leads, icon: UserSquare2 },
    { label: 'Projects', value: stats.projects, icon: FolderKanban },
    { label: 'Meetings', value: stats.meetings, icon: Mic },
    { label: 'Team Members', value: stats.members, icon: Users },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          {organization?.name || 'Admin Overview'}
        </h1>
        <p className="text-sm text-slate-500">
          Live workspace metrics synced with your Firestore organization data.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <Card key={c.label}>
              <CardContent className="flex items-center justify-between p-5">
                <div>
                  <p className="text-xs font-medium text-slate-500">{c.label}</p>
                  <p className="mt-1 text-2xl font-bold text-slate-900">
                    {c.value == null ? '—' : c.value}
                  </p>
                </div>
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-violet-50 text-brand">
                  <Icon className="h-5 w-5" />
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Recent Meetings</CardTitle>
        </CardHeader>
        <CardContent>
          {visibleMeetings.length === 0 ? (
            <p className="text-sm text-slate-500">No recent meetings visible for your role.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {visibleMeetings.map((m) => (
                <div key={m.id} className="flex items-center justify-between py-2.5 text-sm">
                  <div>
                    <div className="font-medium text-slate-900">{m.title}</div>
                    <div className="text-xs text-slate-500">{formatDate(m.createdAt)}</div>
                  </div>
                  <Badge tone={m.status === 'completed' ? 'success' : m.status === 'failed' ? 'danger' : 'brand'}>
                    {m.status}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
