import { collection, limit, onSnapshot, orderBy, query } from 'firebase/firestore';
import { useEffect, useState } from 'react';

import { AppConfig } from '@/app/config';
import { db } from '@/app/firebase';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useOrg } from '@/features/organizations/useOrg';
import { formatDate } from '@/lib/formatters';

interface ActivityRow {
  id: string;
  action: string;
  actorName?: string;
  targetType?: string;
  summary?: string;
  createdAt?: { toDate(): Date } | null;
}

export function ActivityPage() {
  const { activeOrgId } = useOrg();
  const [logs, setLogs] = useState<ActivityRow[]>([]);

  useEffect(() => {
    if (!activeOrgId) return;
    const q = query(
      collection(db, 'organizations', activeOrgId, 'activityLogs'),
      orderBy('createdAt', 'desc'),
      limit(AppConfig.pageSize),
    );
    return onSnapshot(q, (snap) => {
      setLogs(
        snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            action: String(data.action ?? ''),
            actorName: data.actorName as string | undefined,
            targetType: data.targetType as string | undefined,
            summary: data.summary as string | undefined,
            createdAt: data.createdAt as { toDate(): Date } | undefined,
          };
        }),
      );
    });
  }, [activeOrgId]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Activity Log</h1>
        <p className="text-sm text-slate-500">Audit trail of changes within the organization.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Recent Events ({logs.length})</CardTitle>
        </CardHeader>
        <CardContent className="divide-y divide-slate-100">
          {logs.map((log) => (
            <div key={log.id} className="flex items-start justify-between gap-4 py-3 text-sm">
              <div>
                <div className="font-medium text-slate-900">{log.summary || log.action}</div>
                <div className="text-xs text-slate-500">
                  {log.actorName || 'System'} · {log.targetType || 'organization'}
                </div>
              </div>
              <div className="shrink-0 text-xs text-slate-500">{formatDate(log.createdAt)}</div>
            </div>
          ))}
          {logs.length === 0 && (
            <p className="py-8 text-center text-sm text-slate-500">No activity recorded yet.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
