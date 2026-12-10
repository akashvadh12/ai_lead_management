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
  plan?: string;
  status?: string;
  industry?: string;
  website?: string;
  phone?: string;
  address?: string;
  description?: string;
  ownerId: string;
  memberCount?: number;
  usageLimits?: { maxMembers?: number; maxLeads?: number };
  rolePermissions?: Record<string, string[]>;
}

export interface OrgMemberDoc {
  id: string;
  userId: string;
  name: string;
  email: string;
  role: OrgRoleKey;
  status: 'active' | 'inactive';
  permissions?: string[];
  joinedAt?: string | Date | { toDate(): Date } | null;
}
