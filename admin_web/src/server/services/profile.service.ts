import 'server-only';
import { z } from 'zod';
import type { AuthContext } from '../auth/context.ts';
import { resolveEffectivePermissions } from '../authorization/rbac.ts';
import { ensureUserProfileRow, gqlRead, gqlWrite } from '../firebase/admin.ts';

export const updatePreferencesSchema = z.object({
  themeMode: z.enum(['system', 'light', 'dark']).optional(),
  activeOrganizationId: z.string().uuid().nullable().optional(),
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
    themeMode: string;
    activeOrganizationId: string | null;
    aiProvider: string;
    aiBaseUrl: string;
    aiTranscriptionModel: string;
    aiAnalysisModel: string;
    aiSpeechModel: string;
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
      rolePermissionsJson: string;
      memberCount: number;
    };
  }>;
  invitations: Array<{
    id: string;
    organizationId: string;
    organizationName: string;
    email: string;
    role: string;
    status: string;
    invitedByName: string;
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
        themeMode
        activeOrganizationId
        aiProvider
        aiBaseUrl
        aiTranscriptionModel
        aiAnalysisModel
        aiSpeechModel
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
          rolePermissionsJson
          memberCount
        }
      }
      invitations(where: { email: { eq: $email }, status: { eq: "pending" } }) {
        id
        organizationId
        organizationName
        email
        role
        status
        invitedByName
        createdAt
        expiresAt
      }
    }`,
    { uid: ctx.uid, email: ctx.email },
  );

  const memberships = (data.organizationMembers ?? []).map((m) => {
    let overrides: Record<string, unknown> = {};
    try {
      overrides = JSON.parse(m.organization.rolePermissionsJson || '{}');
    } catch {
      overrides = {};
    }
    return {
      organizationId: m.organization.id,
      organizationName: m.organization.name,
      slug: m.organization.slug,
      plan: m.organization.plan,
      organizationStatus: m.organization.status,
      memberCount: m.organization.memberCount,
      role: m.role,
      status: m.status,
      joinedAt: m.joinedAt,
      permissions: resolveEffectivePermissions({
        role: m.role,
        status: m.status,
        orgRoleOverrides: overrides,
      }),
    };
  });

  return {
    user: {
      uid: ctx.uid,
      email: ctx.email,
      name: data.userProfile?.name || ctx.name,
      superadmin: ctx.superadmin,
    },
    profile: data.userProfile,
    memberships,
    pendingInvitations: data.invitations ?? [],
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
      $activeOrganizationId: String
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
  return getMe(ctx);
}
