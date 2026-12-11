'use client';
// TEMPORARY harness: mounts the REAL AdminShell with mocked auth/org so the first-load behaviour can be tested. Deleted afterwards.
import { useEffect, useMemo, useState } from 'react';

import { DashboardPage } from '@/features/dashboard/DashboardPage';
import { OldDashboardPage } from './OldDashboard';
import { AdminShell } from '@/components/layout/AdminShell';
import { AuthContext, type AuthContextValue } from '@/features/auth/useAuth';
import { OrgContext, type OrgContextValue } from '@/features/organizations/useOrg';

export default function Page() {
  const [loading, setLoading] = useState(true);
  const [old, setOld] = useState<boolean | null>(null);
  useEffect(() => { setOld(window.location.search.includes('old=1')); }, []);
  useEffect(() => { const t = setTimeout(() => setLoading(false), 900); return () => clearTimeout(t); }, []);
  const auth = useMemo(() => ({
    user: { displayName: 'Dewashish Hatekar', email: 'd@example.com', uid: 'u1' } as unknown as AuthContextValue['user'],
    isSuperadmin: false, loading,
    signIn: async () => {}, signUp: async () => {}, sendPasswordReset: async () => {}, resendVerification: async () => {},
    refreshVerification: async () => true, refreshClaims: async () => true, signOut: async () => {},
  }) as AuthContextValue, [loading]);
  const org = useMemo(() => ({
    memberships: [], activeOrgId: 'o1', setActiveOrgId: () => {}, inspectOrgId: null, inspectOrg: () => {}, exitInspectOrg: () => '/',
    isInspectingAsSuperadmin: false, organization: { name: 'Resiliencesoft' } as unknown as OrgContextValue['organization'],
    member: { name: 'Dewashish Hatekar' } as unknown as OrgContextValue['member'], permissions: [], can: () => true, loading: false,
  }) as OrgContextValue, []);
  return (
    <AuthContext.Provider value={auth}><OrgContext.Provider value={org}>
      <AdminShell>{old === null ? null : old ? <OldDashboardPage /> : <DashboardPage />}</AdminShell>
    </OrgContext.Provider></AuthContext.Provider>
  );
}
