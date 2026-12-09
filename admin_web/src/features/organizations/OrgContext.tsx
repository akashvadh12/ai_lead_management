import {
  collection,
  doc,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import { useEffect, useMemo, useState, type ReactNode } from 'react';

import { db } from '@/app/firebase';
import { useAuth } from '@/features/auth/useAuth';
import { hasPermission, type OrgRoleKey } from '@/lib/permissions';
import type { MembershipSummary, OrganizationDoc, OrgMemberDoc } from './types';
import { OrgContext, type OrgContextValue } from './useOrg';

const ACTIVE_ORG_STORAGE_KEY = 'admin_web.activeOrgId';

export function OrgProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [membershipsState, setMembershipsState] = useState<{
    uid: string;
    items: MembershipSummary[];
  } | null>(null);
  const [activeOrgIdState, setActiveOrgIdState] = useState<string | null>(() =>
    localStorage.getItem(ACTIVE_ORG_STORAGE_KEY),
  );
  const [orgState, setOrgState] = useState<{ orgId: string; doc: OrganizationDoc | null } | null>(null);
  const [memberState, setMemberState] = useState<{ orgId: string; doc: OrgMemberDoc | null } | null>(null);

  useEffect(() => {
    if (!user) return;
    const uid = user.uid;
    const q = query(
      collection(db, 'users', uid, 'memberships'),
      where('status', '==', 'active'),
    );
    return onSnapshot(q, (snap) => {
      const next = snap.docs.map((d) => {
        const data = d.data();
        return {
          orgId: d.id,
          organizationName: String(data.organizationName ?? d.id),
          role: (data.role as OrgRoleKey) ?? 'viewer',
          status: (data.status as 'active' | 'inactive') ?? 'active',
        };
      });
      setMembershipsState({ uid, items: next });
      setActiveOrgIdState((current) => {
        if (current && next.some((m) => m.orgId === current)) return current;
        const fallback = next[0]?.orgId ?? null;
        if (fallback) localStorage.setItem(ACTIVE_ORG_STORAGE_KEY, fallback);
        return fallback;
      });
    });
  }, [user]);

  const memberships = useMemo(
    () => (user && membershipsState?.uid === user.uid ? membershipsState.items : []),
    [user, membershipsState],
  );
  const activeOrgId = user ? activeOrgIdState : null;
  const loading = Boolean(user) && membershipsState?.uid !== user?.uid;

  useEffect(() => {
    if (!user || !activeOrgId) return;
    const orgId = activeOrgId;
    const unsubOrg = onSnapshot(doc(db, 'organizations', orgId), (snap) => {
      if (!snap.exists()) {
        setOrgState({ orgId, doc: null });
        return;
      }
      const d = snap.data();
      setOrgState({
        orgId,
        doc: {
          id: snap.id,
          name: String(d.name ?? ''),
          slug: d.slug as string | undefined,
          industry: d.industry as string | undefined,
          website: d.website as string | undefined,
          ownerId: String(d.ownerId ?? ''),
          memberCount: d.memberCount as number | undefined,
        },
      });
    });

    const unsubMember = onSnapshot(doc(db, 'organizations', orgId, 'members', user.uid), (snap) => {
      if (!snap.exists()) {
        setMemberState({ orgId, doc: null });
        return;
      }
      const d = snap.data();
      setMemberState({
        orgId,
        doc: {
          id: snap.id,
          userId: String(d.userId ?? snap.id),
          displayName: String(d.displayName ?? ''),
          email: String(d.email ?? ''),
          role: (d.role as OrgRoleKey) ?? 'viewer',
          status: (d.status as 'active' | 'inactive') ?? 'active',
          permissions: (d.permissions as string[] | undefined) ?? [],
          effectivePermissions: (d.effectivePermissions as string[] | undefined) ?? [],
        },
      });
    });

    return () => {
      unsubOrg();
      unsubMember();
    };
  }, [user, activeOrgId]);

  const organization = activeOrgId && orgState?.orgId === activeOrgId ? orgState.doc : null;
  const member = activeOrgId && memberState?.orgId === activeOrgId ? memberState.doc : null;

  const setActiveOrgId = (orgId: string) => {
    localStorage.setItem(ACTIVE_ORG_STORAGE_KEY, orgId);
    setActiveOrgIdState(orgId);
  };

  const permissions = useMemo<readonly string[]>(() => {
    if (!member || member.status !== 'active') return [];
    if (member.role === 'owner' || member.role === 'admin') return ['*'];
    return member.effectivePermissions?.length ? member.effectivePermissions : (member.permissions ?? []);
  }, [member]);

  const value = useMemo<OrgContextValue>(
    () => ({
      memberships,
      activeOrgId,
      setActiveOrgId,
      organization,
      member,
      permissions,
      can: (p) => hasPermission(permissions, p),
      loading,
    }),
    [memberships, activeOrgId, organization, member, permissions, loading],
  );

  return <OrgContext.Provider value={value}>{children}</OrgContext.Provider>;
}
