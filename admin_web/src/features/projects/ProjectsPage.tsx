import { collectionGroup, limit, onSnapshot, orderBy, query, where } from 'firebase/firestore';
import { useEffect, useState } from 'react';

import { AppConfig } from '@/app/config';
import { db } from '@/app/firebase';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useOrg } from '@/features/organizations/useOrg';
import { formatDate } from '@/lib/formatters';

interface ProjectRow {
  id: string;
  name: string;
  leadName: string;
  status: string;
  category: string;
  updatedAt?: { toDate(): Date } | null;
}

export function ProjectsPage() {
  const { activeOrgId } = useOrg();
  const [projects, setProjects] = useState<ProjectRow[]>([]);

  useEffect(() => {
    if (!activeOrgId) return;
    const q = query(
      collectionGroup(db, 'projects'),
      where('organizationId', '==', activeOrgId),
      orderBy('updatedAt', 'desc'),
      limit(AppConfig.pageSize),
    );
    return onSnapshot(q, (snap) => {
      setProjects(
        snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            name: String(data.name ?? ''),
            leadName: String(data.leadName ?? ''),
            status: String(data.status ?? 'discovery'),
            category: String(data.category ?? 'other'),
            updatedAt: data.updatedAt as { toDate(): Date } | undefined,
          };
        }),
      );
    });
  }, [activeOrgId]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Projects</h1>
        <p className="text-sm text-slate-500">Client projects, stages, and AI overviews.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Active Projects ({projects.length})</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="py-2 pr-4">Project</th>
                <th className="py-2 pr-4">Lead</th>
                <th className="py-2 pr-4">Category</th>
                <th className="py-2 pr-4">Status</th>
                <th className="py-2">Updated</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {projects.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50">
                  <td className="py-2.5 pr-4 font-medium text-slate-900">{p.name}</td>
                  <td className="py-2.5 pr-4 text-slate-600">{p.leadName || '—'}</td>
                  <td className="py-2.5 pr-4 text-slate-600">{p.category}</td>
                  <td className="py-2.5 pr-4">
                    <Badge tone="brand">{p.status}</Badge>
                  </td>
                  <td className="py-2.5 text-xs text-slate-500">{formatDate(p.updatedAt)}</td>
                </tr>
              ))}
              {projects.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500">
                    No projects found.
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
