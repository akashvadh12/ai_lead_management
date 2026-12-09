import { collection, limit, onSnapshot, orderBy, query } from 'firebase/firestore';
import { useEffect, useMemo, useState } from 'react';

import { AppConfig } from '@/app/config';
import { db } from '@/app/firebase';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useOrg } from '@/features/organizations/useOrg';
import { useDebounce } from '@/hooks/useDebounce';
import { formatDate } from '@/lib/formatters';

interface LeadRow {
  id: string;
  name: string;
  companyName: string;
  status: string;
  priority: string;
  assignedToName?: string;
  updatedAt?: { toDate(): Date } | null;
}

export function LeadsPage() {
  const { activeOrgId } = useOrg();
  const [rows, setRows] = useState<LeadRow[]>([]);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search.trim().toLowerCase(), 200);

  useEffect(() => {
    if (!activeOrgId) return;
    const q = query(
      collection(db, 'organizations', activeOrgId, 'leads'),
      orderBy('updatedAt', 'desc'),
      limit(AppConfig.pageSize),
    );
    return onSnapshot(q, (snap) => {
      setRows(
        snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            name: String(data.name ?? ''),
            companyName: String(data.companyName ?? ''),
            status: String(data.status ?? 'new'),
            priority: String(data.priority ?? 'medium'),
            assignedToName: data.assignedToName as string | undefined,
            updatedAt: data.updatedAt as { toDate(): Date } | undefined,
          };
        }),
      );
    });
  }, [activeOrgId]);

  const filtered = useMemo(() => {
    if (!debouncedSearch) return rows;
    return rows.filter(
      (r) =>
        r.name.toLowerCase().includes(debouncedSearch) ||
        r.companyName.toLowerCase().includes(debouncedSearch) ||
        (r.assignedToName ?? '').toLowerCase().includes(debouncedSearch),
    );
  }, [rows, debouncedSearch]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Leads</h1>
          <p className="text-sm text-slate-500">Manage client leads across the organization.</p>
        </div>
        <div className="w-72">
          <Input
            placeholder="Search leads, company, assignee…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>All Leads ({filtered.length})</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="py-2 pr-4">Lead</th>
                <th className="py-2 pr-4">Company</th>
                <th className="py-2 pr-4">Status</th>
                <th className="py-2 pr-4">Priority</th>
                <th className="py-2 pr-4">Assigned</th>
                <th className="py-2">Updated</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((lead) => (
                <tr key={lead.id} className="hover:bg-slate-50">
                  <td className="py-2.5 pr-4 font-medium text-slate-900">{lead.name}</td>
                  <td className="py-2.5 pr-4 text-slate-600">{lead.companyName || '—'}</td>
                  <td className="py-2.5 pr-4">
                    <Badge tone="brand">{lead.status}</Badge>
                  </td>
                  <td className="py-2.5 pr-4">
                    <Badge tone={lead.priority === 'high' ? 'danger' : 'neutral'}>{lead.priority}</Badge>
                  </td>
                  <td className="py-2.5 pr-4 text-slate-600">{lead.assignedToName || 'Unassigned'}</td>
                  <td className="py-2.5 text-xs text-slate-500">{formatDate(lead.updatedAt)}</td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500">
                    No matching leads found.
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
