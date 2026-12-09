import { collection, limit, onSnapshot, orderBy, query } from 'firebase/firestore';
import { useEffect, useState } from 'react';

import { AppConfig } from '@/app/config';
import { db } from '@/app/firebase';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useOrg } from '@/features/organizations/useOrg';
import { formatDate, formatDuration } from '@/lib/formatters';

interface MeetingRow {
  id: string;
  title: string;
  source: string;
  status: string;
  durationSeconds: number;
  projectName?: string;
  createdAt?: { toDate(): Date } | null;
}

export function MeetingsPage() {
  const { activeOrgId } = useOrg();
  const [meetings, setMeetings] = useState<MeetingRow[]>([]);

  useEffect(() => {
    if (!activeOrgId) return;
    const q = query(
      collection(db, 'organizations', activeOrgId, 'meetings'),
      orderBy('createdAt', 'desc'),
      limit(AppConfig.pageSize),
    );
    return onSnapshot(q, (snap) => {
      setMeetings(
        snap.docs.map((d) => {
          const data = d.data();
          const link = (data.link as Record<string, unknown> | undefined) ?? {};
          return {
            id: d.id,
            title: String(data.title ?? 'Untitled'),
            source: String(data.source ?? 'recording'),
            status: String(data.status ?? 'recorded'),
            durationSeconds: Number(data.durationSeconds ?? 0),
            projectName: link.projectName as string | undefined,
            createdAt: data.createdAt as { toDate(): Date } | undefined,
          };
        }),
      );
    });
  }, [activeOrgId]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Meetings</h1>
        <p className="text-sm text-slate-500">Recorded meetings, transcription status, and insights.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Meetings ({meetings.length})</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="py-2 pr-4">Title</th>
                <th className="py-2 pr-4">Project</th>
                <th className="py-2 pr-4">Source</th>
                <th className="py-2 pr-4">Duration</th>
                <th className="py-2 pr-4">Status</th>
                <th className="py-2">Recorded</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {meetings.map((m) => (
                <tr key={m.id} className="hover:bg-slate-50">
                  <td className="py-2.5 pr-4 font-medium text-slate-900">{m.title}</td>
                  <td className="py-2.5 pr-4 text-slate-600">{m.projectName || '—'}</td>
                  <td className="py-2.5 pr-4 text-slate-600">{m.source}</td>
                  <td className="py-2.5 pr-4 font-mono text-xs text-slate-600">
                    {formatDuration(m.durationSeconds)}
                  </td>
                  <td className="py-2.5 pr-4">
                    <Badge tone={m.status === 'completed' ? 'success' : m.status === 'failed' ? 'danger' : 'brand'}>
                      {m.status}
                    </Badge>
                  </td>
                  <td className="py-2.5 text-xs text-slate-500">{formatDate(m.createdAt)}</td>
                </tr>
              ))}
              {meetings.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500">
                    No meetings recorded yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
