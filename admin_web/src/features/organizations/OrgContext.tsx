'use client';

import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';

import { useAuth } from '@/features/auth/useAuth';
import { apiGet, apiPatch } from '@/lib/api/client';
import { hasPermission, type OrgRoleKey } from '@/lib/permissions';
import { notifySql, subscribeSql } from '@/lib/sqlSync';
import type { MembershipSummary, OrganizationDoc, OrgMemberDoc } from './types';
import { OrgContext, type OrgContextValue } from './useOrg';

interface MeResponse {
  profile?: { activeOrganizationId?: string | null } | null;
  memberships: Array<{
    organizationId: string;
    organizationName: string;
    role: OrgRoleKey;
    status: 'active' | 'inactive';
  }>;
}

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
      const me = await apiGet<MeResponse>('/me');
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
      const o = await apiGet<OrgDetailResponse>(`/organizations/${activeOrgId}`);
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
    void apiPatch('/me/preferences', { activeOrganizationId: orgId })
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
