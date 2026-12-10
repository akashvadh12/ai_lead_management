import 'server-only';
import { ALL_PERMISSIONS, type AppPermission, type OrgRoleKey } from '../../lib/permissions.ts';
import type { AuthContext } from '../auth/context.ts';
import { gqlRead } from '../firebase/admin.ts';
import { ApiError } from '../http/errors.ts';
import {
  assertHasPermission,
  memberRowsToPermissions,
  resolveEffectivePermissions,
  roleRowsToOverrideMap,
} from './rbac.ts';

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
    plan: string;
    maxMembers: number;
    maxLeads: number;
    ownerUid: string;
    organizationRolePermissions_on_organization: Array<{
      role: string;
      permission: string;
      allowed: boolean;
    }>;
  } | null;
  organizationMember: {
    organizationId: string;
    userUid: string;
    role: string;
    status: string;
    user: {
      name: string;
      email: string;
      photoUrl: string | null;
    };
  } | null;
  organizationMemberPermissions: Array<{
    permission: string;
    allowed: boolean;
  }>;
  userProfile: {
    uid: string;
    isPlatformAdmin: boolean;
    status: string;
  } | null;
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
        plan
        maxMembers
        maxLeads
        ownerUid
        organizationRolePermissions_on_organization {
          role
          permission
          allowed
        }
      }
      organizationMember(key: { organizationId: $orgId, userUid: $uid }) {
        organizationId
        userUid
        role
        status
        user {
          name
          email
          photoUrl
        }
      }
      organizationMemberPermissions(where: { organizationId: { eq: $orgId }, userUid: { eq: $uid } }) {
        permission
        allowed
      }
      userProfile(key: { uid: $uid }) {
        uid
        isPlatformAdmin
        status
      }
    }`,
    { orgId: organizationId, uid: ctx.uid },
  );

  if (!res.organization) {
    throw new ApiError(404, 'NOT_FOUND', 'Organization not found.');
  }
  const isVerifiedSuperadmin =
    ctx.superadmin === true &&
    (res.userProfile === null ||
      (res.userProfile.isPlatformAdmin && res.userProfile.status === 'active'));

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

  const memberPermRows = res.organizationMemberPermissions ?? [];
  const permissions =
    member.role === 'owner'
      ? [...ALL_PERMISSIONS]
      : memberPermRows.length > 0
        ? memberRowsToPermissions(memberPermRows)
        : resolveEffectivePermissions({
            role: member.role,
            status: member.status,
            orgRoleOverrides: roleRowsToOverrideMap(
              res.organization.organizationRolePermissions_on_organization ?? [],
            ),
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
