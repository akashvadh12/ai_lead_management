import type { OrgRoleKey } from '@/lib/permissions';

export interface MembershipSummary {
  orgId: string;
  organizationName: string;
  role: OrgRoleKey;
  status: 'active' | 'inactive';
}

export interface OrganizationDoc {
  id: string;
  name: string;
  slug?: string;
  industry?: string;
  website?: string;
  ownerId: string;
  memberCount?: number;
}

export interface OrgMemberDoc {
  id: string;
  userId: string;
  displayName: string;
  email: string;
  role: OrgRoleKey;
  status: 'active' | 'inactive';
  permissions?: string[];
  effectivePermissions?: string[];
}
