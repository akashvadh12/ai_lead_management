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

const MEMBERSHIP_CACHE_TTL_MS = 10_000;
// Kept on globalThis so every route bundle shares one cache in `next dev`.
type TenantGlobal = typeof globalThis & {
  __brieflyMembership?: Map<string, { value: VerifiedMemberContext; expiresAt: number }>;
  __brieflyMembershipInflight?: Map<string, Promise<VerifiedMemberContext>>;
};
const tenantGlobal = globalThis as TenantGlobal;
const membershipCache = (tenantGlobal.__brieflyMembership ??= new Map());
// The app opens with about ten parallel requests for the same user and
// organization. Share one membership query between them instead of running ten.
const membershipInflight = (tenantGlobal.__brieflyMembershipInflight ??= new Map());

export function invalidateMembershipCache(organizationId?: string, uid?: string): void {
  if (!organizationId) {
    membershipCache.clear();
    membershipInflight.clear();
    return;
  }
  for (const map of [membershipCache, membershipInflight] as Array<Map<string, unknown>>) {
    for (const key of [...map.keys()]) {
      if (uid ? key === `${uid}:${organizationId}` : key.endsWith(`:${organizationId}`)) {
        map.delete(key);
      }
    }
  }
}

export async function requireOrgMembership(
  ctx: AuthContext,
  organizationId: string,
): Promise<VerifiedMemberContext> {
  if (!organizationId || !/^[0-9a-f-]{32,36}$/i.test(organizationId)) {
    throw new ApiError(400, 'BAD_REQUEST', 'Invalid organization ID.');
  }

  const cacheKey = `${ctx.uid}:${organizationId}`;
  const cached = membershipCache.get(cacheKey);
  if (cached && Date.now() < cached.expiresAt) {
    return cached.value;
  }
  const pending = membershipInflight.get(cacheKey);
  if (pending) return pending;
  const load = loadOrgMembership(ctx, organizationId, cacheKey).finally(() => {
    membershipInflight.delete(cacheKey);
  });
  membershipInflight.set(cacheKey, load);
  return load;
}

async function loadOrgMembership(
  ctx: AuthContext,
  organizationId: string,
  cacheKey: string,
): Promise<VerifiedMemberContext> {
  const now = Date.now();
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
  const isVerifiedSuperadmin = res.userProfile
    ? res.userProfile.isPlatformAdmin && res.userProfile.status === 'active'
    : ctx.superadmin === true;

  if (res.organization.status === 'suspended' && !isVerifiedSuperadmin) {
    throw new ApiError(403, 'FORBIDDEN', 'Organization is currently suspended.');
  }

  const member = res.organizationMember;
  if (!member || member.status !== 'active') {
    if (isVerifiedSuperadmin) {
      const value: VerifiedMemberContext = {
        organizationId: res.organization.id,
        organizationName: res.organization.name,
        organizationStatus: res.organization.status,
        role: 'owner',
        status: 'active',
        permissions: [...ALL_PERMISSIONS],
        inspectingAsSuperadmin: true,
      };
      membershipCache.set(cacheKey, { value, expiresAt: now + MEMBERSHIP_CACHE_TTL_MS });
      return value;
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

  const value: VerifiedMemberContext = {
    organizationId: res.organization.id,
    organizationName: res.organization.name,
    organizationStatus: res.organization.status,
    role: member.role as OrgRoleKey,
    status: 'active',
    permissions,
    inspectingAsSuperadmin: false,
  };
  membershipCache.set(cacheKey, { value, expiresAt: now + MEMBERSHIP_CACHE_TTL_MS });
  return value;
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
