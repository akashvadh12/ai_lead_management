import { collection, onSnapshot, orderBy, query } from 'firebase/firestore';
import { useEffect, useState } from 'react';

import { db } from '@/app/firebase';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useOrg } from '@/features/organizations/useOrg';
import type { OrgMemberDoc } from '@/features/organizations/types';
import { ROLE_LABELS } from '@/lib/permissions';

export function TeamPage() {
  const { activeOrgId } = useOrg();
  const [members, setMembers] = useState<OrgMemberDoc[]>([]);

  useEffect(() => {
    if (!activeOrgId) return;
    const q = query(collection(db, 'organizations', activeOrgId, 'members'), orderBy('displayName'));
    return onSnapshot(q, (snap) => {
      setMembers(
        snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            userId: String(data.userId ?? d.id),
            displayName: String(data.displayName ?? ''),
            email: String(data.email ?? ''),
            role: (data.role as OrgMemberDoc['role']) ?? 'viewer',
            status: (data.status as OrgMemberDoc['status']) ?? 'active',
          };
        }),
      );
    });
  }, [activeOrgId]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Team Members</h1>
        <p className="text-sm text-slate-500">Organization members, roles, and active status.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Members ({members.length})</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="py-2 pr-4">Name</th>
                <th className="py-2 pr-4">Email</th>
                <th className="py-2 pr-4">Role</th>
                <th className="py-2">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {members.map((m) => (
                <tr key={m.id} className="hover:bg-slate-50">
                  <td className="py-2.5 pr-4 font-medium text-slate-900">{m.displayName || '—'}</td>
                  <td className="py-2.5 pr-4 text-slate-600">{m.email}</td>
                  <td className="py-2.5 pr-4">
                    <Badge tone="brand">{ROLE_LABELS[m.role] ?? m.role}</Badge>
                  </td>
                  <td className="py-2.5">
                    <Badge tone={m.status === 'active' ? 'success' : 'neutral'}>{m.status}</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
