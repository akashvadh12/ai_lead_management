'use client';

import { createContext, useContext } from 'react';

import type { AppPermission } from '@/lib/permissions';
import type { MembershipSummary, OrganizationDoc, OrgMemberDoc } from './types';

export interface OrgContextValue {
  memberships: MembershipSummary[];
  activeOrgId: string | null;
  setActiveOrgId: (orgId: string) => void;
  inspectOrgId: string | null;
  inspectOrg: (orgId: string, returnTo?: string) => void;
  exitInspectOrg: () => string;
  isInspectingAsSuperadmin: boolean;
  organization: OrganizationDoc | null;
  member: OrgMemberDoc | null;
  permissions: readonly string[];
  can: (permission: AppPermission) => boolean;
  loading: boolean;
}

export const OrgContext = createContext<OrgContextValue | null>(null);

export function useOrg(): OrgContextValue {
  const ctx = useContext(OrgContext);
  if (!ctx) throw new Error('useOrg must be used inside OrgProvider');
  return ctx;
}
