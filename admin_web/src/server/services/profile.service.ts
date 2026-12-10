import 'server-only';
import { z } from 'zod';
import { ALL_PERMISSIONS } from '../../lib/permissions.ts';
import type { AuthContext } from '../auth/context.ts';
import {
  memberRowsToPermissions,
  resolveEffectivePermissions,
  roleRowsToOverrideMap,
} from '../authorization/rbac.ts';
import { ensureUserProfileRow, gqlRead, gqlWrite } from '../firebase/admin.ts';
import { dcUuidSchema } from '../http/validation.ts';
import { scheduleRealtimeSignal } from '../realtime/signals.ts';

export const updatePreferencesSchema = z.object({
  themeMode: z.enum(['system', 'light', 'dark']).optional(),
  activeOrganizationId: dcUuidSchema.nullable().optional(),
  name: z.string().trim().min(1).max(120).optional(),
  phone: z.string().trim().max(40).optional(),
});

interface MeQueryResult {
  userProfile: {
    uid: string;
    name: string;
    email: string;
    phone: string;
    photoUrl: string | null;
    status: string;
    isPlatformAdmin: boolean;
    themeMode: string;
    activeOrganizationId: string | null;
    aiProvider: string;
    aiTranscriptionModel: string;
    aiAnalysisModel: string;
    createdAt: string;
    updatedAt: string;
  } | null;
  organizationMembers: Array<{
    organizationId: string;
    role: string;
    status: string;
    joinedAt: string;
    organization: {
      id: string;
      name: string;
      slug: string;
      plan: string;
      status: string;
      organizationMembers_on_organization: Array<{ userUid: string }>;
      organizationRolePermissions_on_organization: Array<{
        role: string;
        permission: string;
        allowed: boolean;
      }>;
    };
  }>;
  organizationMemberPermissions: Array<{
    organizationId: string;
    permission: string;
    allowed: boolean;
  }>;
  invitations: Array<{
    id: string;
    organizationId: string;
    organization: { name: string };
    email: string;
    role: string;
    status: string;
    invitedBy: { uid: string; name: string } | null;
    createdAt: string;
    expiresAt: string;
  }>;
}

export async function getMe(ctx: AuthContext) {
  await ensureUserProfileRow(ctx.uid, { email: ctx.email, name: ctx.name });
  const data = await gqlRead<MeQueryResult>(
    `query ServerGetMe($uid: String!, $email: String!) {
      userProfile(key: { uid: $uid }) {
        uid
        name
        email
        phone
        photoUrl
        status
        isPlatformAdmin
        themeMode
        activeOrganizationId
        aiProvider
        aiTranscriptionModel
        aiAnalysisModel
        createdAt
        updatedAt
      }
      organizationMembers(where: { userUid: { eq: $uid }, status: { eq: "active" } }) {
        organizationId
        role
        status
        joinedAt
        organization {
          id
          name
          slug
          plan
          status
          organizationMembers_on_organization {
            userUid
          }
          organizationRolePermissions_on_organization {
            role
            permission
            allowed
          }
        }
      }
      organizationMemberPermissions(where: { userUid: { eq: $uid } }) {
        organizationId
        permission
        allowed
      }
      invitations(where: { email: { eq: $email }, status: { eq: "pending" } }) {
        id
        organizationId
        organization {
          name
        }
        email
        role
        status
        invitedBy {
          uid
          name
        }
        createdAt
        expiresAt
      }
    }`,
    { uid: ctx.uid, email: ctx.email },
  );

  const memberPermsByOrg = new Map<string, Array<{ permission: string; allowed: boolean }>>();
  for (const row of data.organizationMemberPermissions ?? []) {
    const list = memberPermsByOrg.get(row.organizationId) ?? [];
    list.push({ permission: row.permission, allowed: row.allowed });
    memberPermsByOrg.set(row.organizationId, list);
  }

  const memberships = (data.organizationMembers ?? []).map((m) => {
    const memberRows = memberPermsByOrg.get(m.organization.id) ?? [];
    const permissions =
      m.role === 'owner'
        ? [...ALL_PERMISSIONS]
        : memberRows.length > 0
          ? memberRowsToPermissions(memberRows)
          : resolveEffectivePermissions({
              role: m.role,
              status: m.status,
              orgRoleOverrides: roleRowsToOverrideMap(
                m.organization.organizationRolePermissions_on_organization ?? [],
              ),
            });
    return {
      organizationId: m.organization.id,
      organizationName: m.organization.name,
      slug: m.organization.slug,
      plan: m.organization.plan,
      organizationStatus: m.organization.status,
      memberCount: m.organization.organizationMembers_on_organization?.length ?? 0,
      role: m.role,
      status: m.status,
      joinedAt: m.joinedAt,
      permissions,
    };
  });

  const pendingInvitations = (data.invitations ?? []).map((inv) => ({
    id: inv.id,
    organizationId: inv.organizationId,
    organizationName: inv.organization.name,
    email: inv.email,
    role: inv.role,
    status: inv.status,
    invitedByName: inv.invitedBy?.name ?? '',
    createdAt: inv.createdAt,
    expiresAt: inv.expiresAt,
  }));

  const isPlatformSuperadmin = data.userProfile
    ? data.userProfile.isPlatformAdmin && data.userProfile.status === 'active'
    : ctx.superadmin;

  return {
    user: {
      uid: ctx.uid,
      email: ctx.email,
      name: data.userProfile?.name || ctx.name,
      superadmin: isPlatformSuperadmin,
    },
    profile: data.userProfile,
    memberships,
    pendingInvitations,
  };
}

export async function updateMyPreferences(
  ctx: AuthContext,
  input: z.infer<typeof updatePreferencesSchema>,
) {
  await ensureUserProfileRow(ctx.uid, { email: ctx.email, name: ctx.name });
  const variables: Record<string, unknown> = { uid: ctx.uid };
  if (input.themeMode !== undefined) variables.themeMode = input.themeMode;
  if (input.activeOrganizationId !== undefined) {
    variables.activeOrganizationId = input.activeOrganizationId;
  }
  if (input.name !== undefined) variables.name = input.name;
  if (input.phone !== undefined) variables.phone = input.phone;
  await gqlWrite(
    `mutation ServerUpdatePrefs(
      $uid: String!
      $themeMode: String
      $activeOrganizationId: UUID
      $name: String
      $phone: String
    ) {
      userProfile_update(
        key: { uid: $uid }
        data: {
          themeMode: $themeMode
          activeOrganizationId: $activeOrganizationId
          name: $name
          phone: $phone
          updatedAt_expr: "request.time"
        }
      )
    }`,
    variables,
  );
  scheduleRealtimeSignal({
    targetUids: [ctx.uid],
    channels: ['profile', 'organizations'],
    entityType: 'profile',
    entityId: ctx.uid,
    actorUid: ctx.uid,
    source: 'server',
  });
  return getMe(ctx);
}
