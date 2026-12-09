import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';

import { dataConnect } from '@/app/firebase';
import {
  getMyOrgMember,
  getMyProfile,
  getOrganization,
  listMyMemberships,
  updateMyPreferences,
} from '@/dataconnect-generated';
import { useAuth } from '@/features/auth/useAuth';
import { hasPermission, type OrgRoleKey } from '@/lib/permissions';
import { notifySql, subscribeSql } from '@/lib/sqlSync';
import type { MembershipSummary, OrganizationDoc, OrgMemberDoc } from './types';
import { OrgContext, type OrgContextValue } from './useOrg';

function safeParseJson<T>(raw: string | undefined | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function OrgProvider({ children }: { children: ReactNode }) {
  const { user, isSuperadmin } = useAuth();
  const [memberships, setMemberships] = useState<MembershipSummary[]>([]);
  const [activeOrgIdState, setActiveOrgIdState] = useState<string | null>(null);
  const [inspectOrgIdState, setInspectOrgIdState] = useState<string | null>(null);
  const [organization, setOrganization] = useState<OrganizationDoc | null>(null);
  const [member, setMember] = useState<OrgMemberDoc | null>(null);
  const [loading, setLoading] = useState(true);

  const loadMemberships = useCallback(async () => {
    if (!user) {
      setMemberships([]);
      setActiveOrgIdState(null);
      setLoading(false);
      return;
    }
    try {
      const [memRes, profRes] = await Promise.all([
        listMyMemberships(dataConnect),
        getMyProfile(dataConnect),
      ]);
      const next: MembershipSummary[] = memRes.data.organizationMembers.map((m) => ({
        orgId: m.organization.id,
        organizationName: m.organization.name,
        role: (m.role as OrgRoleKey) ?? 'viewer',
        status: (m.status as 'active' | 'inactive') ?? 'active',
      }));
      setMemberships(next);
      const savedOrgId = profRes.data.userProfile?.activeOrganizationId ?? null;
      setActiveOrgIdState((current) => {
        if (current && next.some((m) => m.orgId === current)) return current;
        if (savedOrgId && next.some((m) => m.orgId === savedOrgId)) return savedOrgId;
        return next[0]?.orgId ?? null;
      });
    } catch {
      setMemberships([]);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadMemberships();
    return subscribeSql('organizations', () => {
      void loadMemberships();
    });
  }, [loadMemberships]);

  const inspectOrgId = user && isSuperadmin ? inspectOrgIdState : null;
  const activeOrgId = user ? (inspectOrgId ?? activeOrgIdState) : null;
  const isInspectingAsSuperadmin = Boolean(
    isSuperadmin && inspectOrgId && !memberships.some((m) => m.orgId === inspectOrgId),
  );

  const loadActiveOrg = useCallback(async () => {
    if (!user || !activeOrgId) {
      setOrganization(null);
      setMember(null);
      return;
    }
    try {
      const [orgRes, memRes] = await Promise.all([
        getOrganization(dataConnect, { id: activeOrgId }),
        getMyOrgMember(dataConnect, { organizationId: activeOrgId }),
      ]);
      const o = orgRes.data.organization;
      if (!o) {
        setOrganization(null);
      } else {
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
          rolePermissions: safeParseJson<Record<string, string[]>>(o.rolePermissionsJson, {}),
        });
      }
      const m = memRes.data.organizationMember;
      if (!m) {
        setMember(null);
      } else {
        setMember({
          id: m.userUid,
          userId: m.userUid,
          name: m.name,
          email: m.email,
          role: (m.role as OrgRoleKey) ?? 'viewer',
          status: (m.status as 'active' | 'inactive') ?? 'active',
          permissions: safeParseJson<string[]>(m.permissionsJson, []),
          joinedAt: m.joinedAt ? new Date(m.joinedAt) : null,
        });
      }
    } catch {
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

  const setActiveOrgId = useCallback((orgId: string) => {
    setInspectOrgIdState(null);
    setActiveOrgIdState(orgId);
    void updateMyPreferences(dataConnect, { activeOrganizationId: orgId })
      .then(() => notifySql('organizations'))
      .catch(() => {});
  }, []);

  const inspectOrg = useCallback((orgId: string) => {
    setInspectOrgIdState(orgId);
  }, []);

  const exitInspectOrg = useCallback(() => {
    setInspectOrgIdState(null);
  }, []);

  const permissions = useMemo<readonly string[]>(() => {
    if (isSuperadmin && activeOrgId && (!member || isInspectingAsSuperadmin)) {
      return ['*'];
    }
    if (!member || member.status !== 'active') return [];
    if (member.role === 'owner' || member.role === 'admin') return ['*'];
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
      loading,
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
      loading,
    ],
  );

  return <OrgContext.Provider value={value}>{children}</OrgContext.Provider>;
}
