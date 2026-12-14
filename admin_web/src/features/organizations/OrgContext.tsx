'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { useAuth } from '@/features/auth/useAuth';
import { apiGet, apiPatch, apiPost } from '@/lib/api/client';
import { getMeCached, invalidateMeCache } from '@/lib/api/meCache';
import { hasPermission, type OrgRoleKey } from '@/lib/permissions';
import { useRealtimeSync } from '@/lib/realtime/client';
import { notifySql, subscribeSql } from '@/lib/sqlSync';
import type { MembershipSummary, OrganizationDoc, OrgMemberDoc } from './types';
import { OrgContext, type OrgContextValue } from './useOrg';

const INSPECT_STORAGE_KEY = 'briefly_inspect_org_id';
const INSPECT_RETURN_KEY = 'briefly_inspect_return_to';

interface OrgDetailResponse {
  id: string;
  name: string;
  slug: string;
  plan: string;
  status: string;
  industry: string;
  website: string;
  phone: string;
  address: string;
  description: string;
  ownerId: string;
  memberCount: number;
  maxMembers?: number;
  maxLeads?: number;
  rolePermissions?: Record<string, string[]>;
  membership?: {
    role: OrgRoleKey;
    status: 'active' | 'inactive';
    permissions: string[];
  };
}

function readStoredInspectOrg(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.sessionStorage.getItem(INSPECT_STORAGE_KEY);
  } catch {
    return null;
  }
}

function writeStoredInspectOrg(orgId: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (orgId) {
      window.sessionStorage.setItem(INSPECT_STORAGE_KEY, orgId);
    } else {
      window.sessionStorage.removeItem(INSPECT_STORAGE_KEY);
    }
  } catch {
    // ignore private browsing storage errors
  }
}

export function OrgProvider({ children }: { children: ReactNode }) {
  const { user, isSuperadmin, loading: authLoading } = useAuth();
  const router = useRouter();
  const pathname = usePathname() || '/';

  const [memberships, setMemberships] = useState<MembershipSummary[]>([]);
  const [activeOrgIdState, setActiveOrgIdState] = useState<string | null>(null);
  const [inspectOrgIdState, setInspectOrgIdState] = useState<string | null>(() => readStoredInspectOrg());
  const [organization, setOrganization] = useState<OrganizationDoc | null>(null);
  const [member, setMember] = useState<OrgMemberDoc | null>(null);
  const [loading, setLoading] = useState(true);

  const membershipsReqRef = useRef(0);
  const orgReqRef = useRef(0);

  const loadMemberships = useCallback(
    async (opts: { force?: boolean } = {}) => {
      if (authLoading) return;
      const reqId = ++membershipsReqRef.current;

      if (!user) {
        invalidateMeCache();
        writeStoredInspectOrg(null);
        setInspectOrgIdState(null);
        setMemberships([]);
        setActiveOrgIdState(null);
        setOrganization(null);
        setMember(null);
        setLoading(false);
        return;
      }

      setLoading(true);
      try {
        const me = await getMeCached({ force: opts.force });
        if (reqId !== membershipsReqRef.current) return;

        const next: MembershipSummary[] = (me.memberships ?? []).map((m) => ({
          orgId: m.organizationId,
          organizationName: m.organizationName,
          role: m.role ?? 'viewer',
          status: m.status ?? 'active',
        }));
        setMemberships(next);
        const savedOrgId = me.profile?.activeOrganizationId ?? null;
        setActiveOrgIdState((current) => {
          if (current && next.some((m) => m.orgId === current)) return current;
          if (savedOrgId && next.some((m) => m.orgId === savedOrgId)) return savedOrgId;
          return next[0]?.orgId ?? null;
        });
      } catch {
        if (reqId !== membershipsReqRef.current) return;
        setMemberships([]);
        setActiveOrgIdState(null);
      } finally {
        if (reqId === membershipsReqRef.current) {
          setLoading(false);
        }
      }
    },
    [authLoading, user],
  );

  useEffect(() => {
    void loadMemberships();
    return subscribeSql('organizations', () => {
      invalidateMeCache();
      void loadMemberships({ force: true });
    });
  }, [loadMemberships]);

  const inspectOrgId = user && isSuperadmin ? inspectOrgIdState : null;
  const activeOrgId = user ? (inspectOrgId ?? activeOrgIdState) : null;
  const isInspectingAsSuperadmin = Boolean(user && isSuperadmin && inspectOrgId);

  useRealtimeSync(user?.uid ?? null, activeOrgId);

  const loadActiveOrg = useCallback(async () => {
    const reqId = ++orgReqRef.current;
    if (!user || !activeOrgId) {
      setOrganization(null);
      setMember(null);
      return;
    }
    try {
      const o = await apiGet<OrgDetailResponse>(`/organizations/${activeOrgId}`);
      if (reqId !== orgReqRef.current) return;
      setOrganization({
        id: o.id,
        name: o.name,
        slug: o.slug,
        plan: o.plan,
        status: o.status,
        industry: o.industry,
        website: o.website,
        phone: o.phone,
        address: o.address,
        description: o.description,
        ownerId: o.ownerId,
        memberCount: o.memberCount,
        usageLimits: { maxMembers: o.maxMembers, maxLeads: o.maxLeads },
        rolePermissions: o.rolePermissions ?? {},
      });
      if (o.membership) {
        setMember({
          id: user.uid,
          userId: user.uid,
          name: user.displayName || user.email || 'Member',
          email: user.email || '',
          role: o.membership.role,
          status: o.membership.status,
          permissions: o.membership.permissions,
          joinedAt: null,
        });
      } else {
        setMember(null);
      }
    } catch {
      if (reqId !== orgReqRef.current) return;
      setOrganization(null);
      setMember(null);
    }
  }, [user, activeOrgId]);

  useEffect(() => {
    void loadActiveOrg();
    const unsubOrg = subscribeSql('organizations', () => void loadActiveOrg());
    const unsubTeam = subscribeSql('team', () => void loadActiveOrg());
    return () => {
      unsubOrg();
      unsubTeam();
    };
  }, [loadActiveOrg]);

  const setActiveOrgId = useCallback(
    (orgId: string) => {
      writeStoredInspectOrg(null);
      setInspectOrgIdState(null);
      setActiveOrgIdState(orgId);
      setOrganization(null);
      setMember(null);
      if (pathname.startsWith('/projects/') && pathname !== '/projects/') {
        router.push('/projects');
      }
      void apiPatch('/me/preferences', { activeOrganizationId: orgId })
        .then(() => {
          invalidateMeCache();
          notifySql('organizations');
        })
        .catch(() => {});
    },
    [pathname, router],
  );

  const inspectOrg = useCallback((orgId: string, returnTo?: string) => {
    writeStoredInspectOrg(orgId);
    try {
      if (returnTo && returnTo.startsWith('/admin')) {
        window.sessionStorage.setItem(INSPECT_RETURN_KEY, returnTo);
      } else {
        window.sessionStorage.setItem(INSPECT_RETURN_KEY, '/admin/organizations');
      }
    } catch {
      // ignore storage errors
    }
    setInspectOrgIdState(orgId);
    setOrganization(null);
    setMember(null);
    void apiPost(`/superadmin/organizations/${orgId}/inspect`, {}).catch(() => undefined);
  }, []);

  const exitInspectOrg = useCallback(() => {
    writeStoredInspectOrg(null);
    let returnTo = '/admin/organizations';
    try {
      const saved = window.sessionStorage.getItem(INSPECT_RETURN_KEY);
      if (saved && saved.startsWith('/admin')) returnTo = saved;
      window.sessionStorage.removeItem(INSPECT_RETURN_KEY);
    } catch {
      // ignore storage errors
    }
    setInspectOrgIdState(null);
    setOrganization(null);
    setMember(null);
    return returnTo;
  }, []);

  const permissions = useMemo<readonly string[]>(() => {
    if (isSuperadmin && activeOrgId && (!member || isInspectingAsSuperadmin)) {
      return ['*'];
    }
    if (!member || member.status !== 'active') return [];
    if (member.role === 'owner') return ['*'];
    return member.permissions ?? [];
  }, [isSuperadmin, activeOrgId, member, isInspectingAsSuperadmin]);

  const value = useMemo<OrgContextValue>(
    () => ({
      memberships,
      activeOrgId,
      setActiveOrgId,
      inspectOrgId,
      inspectOrg,
      exitInspectOrg,
      isInspectingAsSuperadmin,
      organization,
      member,
      permissions,
      can: (p) => isSuperadmin || hasPermission(permissions, p),
      loading: authLoading || loading,
    }),
    [
      memberships,
      activeOrgId,
      setActiveOrgId,
      inspectOrgId,
      inspectOrg,
      exitInspectOrg,
      isInspectingAsSuperadmin,
      organization,
      member,
      permissions,
      isSuperadmin,
      authLoading,
      loading,
    ],
  );

  return <OrgContext.Provider value={value}>{children}</OrgContext.Provider>;
}
