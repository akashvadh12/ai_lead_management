import 'server-only';
import { ALL_PERMISSIONS, type AppPermission, type OrgRoleKey } from '../../lib/permissions.ts';
import type { AuthContext } from '../auth/context.ts';
import { gqlRead } from '../firebase/admin.ts';
import { ApiError } from '../http/errors.ts';
import { assertHasPermission, resolveEffectivePermissions } from './rbac.ts';

export interface VerifiedMemberContext {
  organizationId: string;
  organizationName: string;
  organizationStatus: string;
  role: OrgRoleKey;
  status: 'active' | 'inactive';
  permissions: AppPermission[];
  inspectingAsSuperadmin?: boolean;
}

interface MemberOrgQueryResult {
  organization: {
    id: string;
    name: string;
    status: string;
    rolePermissionsJson: string;
    plan: string;
    maxMembers: number;
    maxLeads: number;
    memberCount: number;
    ownerId: string;
  } | null;
  organizationMember: {
    organizationId: string;
    userUid: string;
    name: string;
    email: string;
    role: string;
    permissionsJson: string;
    status: string;
  } | null;
  platformAdmin: {
    uid: string;
    active: boolean;
  } | null;
}

function parseJsonObject(raw: string | null | undefined): Record<string, unknown> {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export async function requireOrgMembership(
  ctx: AuthContext,
  organizationId: string,
): Promise<VerifiedMemberContext> {
  if (!organizationId || !/^[0-9a-f-]{32,36}$/i.test(organizationId)) {
    throw new ApiError(400, 'BAD_REQUEST', 'Invalid organization ID.');
  }

  const res = await gqlRead<MemberOrgQueryResult>(
    `query CheckMember($orgId: UUID!, $uid: String!) {
      organization(id: $orgId) {
        id
        name
        status
        rolePermissionsJson
        plan
        maxMembers
        maxLeads
        memberCount
        ownerId
      }
      organizationMember(key: { organizationId: $orgId, userUid: $uid }) {
        organizationId
        userUid
        name
        email
        role
        permissionsJson
        status
      }
      platformAdmin(key: { uid: $uid }) {
        uid
        active
      }
    }`,
    { orgId: organizationId, uid: ctx.uid },
  );

  if (!res.organization) {
    throw new ApiError(404, 'NOT_FOUND', 'Organization not found.');
  }
  const isVerifiedSuperadmin =
    ctx.superadmin === true && (res.platformAdmin === null || res.platformAdmin.active === true);

  if (res.organization.status === 'suspended' && !isVerifiedSuperadmin) {
    throw new ApiError(403, 'FORBIDDEN', 'Organization is currently suspended.');
  }

  const member = res.organizationMember;
  if (!member || member.status !== 'active') {
    if (isVerifiedSuperadmin) {
      return {
        organizationId: res.organization.id,
        organizationName: res.organization.name,
        organizationStatus: res.organization.status,
        role: 'owner',
        status: 'active',
        permissions: [...ALL_PERMISSIONS],
        inspectingAsSuperadmin: true,
      };
    }
    throw new ApiError(403, 'FORBIDDEN', 'Active membership in this organization is required.');
  }

  const overrides = parseJsonObject(res.organization.rolePermissionsJson);
  const permissions = resolveEffectivePermissions({
    role: member.role,
    status: member.status,
    orgRoleOverrides: overrides,
  });

  return {
    organizationId: res.organization.id,
    organizationName: res.organization.name,
    organizationStatus: res.organization.status,
    role: member.role as OrgRoleKey,
    status: 'active',
    permissions,
    inspectingAsSuperadmin: false,
  };
}

export async function requireOrgPermission(
  ctx: AuthContext,
  organizationId: string,
  required: AppPermission,
): Promise<VerifiedMemberContext> {
  const member = await requireOrgMembership(ctx, organizationId);
  assertHasPermission(member.permissions, required);
  return member;
}
