import 'server-only';
import { z } from 'zod';
import { ALL_PERMISSIONS, type AppPermission } from '../../lib/permissions.ts';
import type { AuthContext } from '../auth/context.ts';
import { deterministicInvitationId } from '../authorization/policy.ts';
import {
  canManageTargetRole,
  isOrgRole,
  resolveEffectivePermissions,
  sanitizePermissions,
} from '../authorization/rbac.ts';
import { requireOrgPermission } from '../authorization/tenant.ts';
import { ensureUserProfileRow, gqlRead, gqlWrite } from '../firebase/admin.ts';
import { ApiError } from '../http/errors.ts';
import { recordActivity } from './activity.service.ts';

const INVITATION_TTL_DAYS = 14;

export const inviteMemberSchema = z.object({
  email: z.string().trim().email().max(254),
  role: z.string().trim().min(1).max(20),
});

export const updateMemberSchema = z.object({
  role: z.string().trim().min(1).max(20).optional(),
  status: z.enum(['active', 'inactive']).optional(),
});

export const updateRolePermissionsSchema = z.object({
  permissions: z.array(z.string()),
});

export const invitationIdFor = deterministicInvitationId;

function parseOverrides(raw: string | null | undefined): Record<string, unknown> {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

async function syncMemberPermissionRows(
  orgId: string,
  userUid: string,
  permissions: readonly AppPermission[],
) {
  await gqlWrite(
    `mutation ClearMemberPermRows($orgId: UUID!, $userUid: String!) {
      organizationMemberPermission_deleteMany(
        where: { organizationId: { eq: $orgId }, userUid: { eq: $userUid } }
      )
    }`,
    { orgId, userUid },
  );
  for (const permission of permissions) {
    await gqlWrite(
      `mutation UpsertMemberPermRow($orgId: UUID!, $userUid: String!, $permission: String!) {
        organizationMemberPermission_upsert(
          data: { organizationId: $orgId, userUid: $userUid, permission: $permission, allowed: true }
        )
      }`,
      { orgId, userUid, permission },
    );
  }
}

export async function listTeamAndInvitations(ctx: AuthContext, organizationId: string) {
  await requireOrgPermission(ctx, organizationId, 'members.view');
  const res = await gqlRead<{
    organizationMembers: Array<{
      organizationId: string;
      userUid: string;
      name: string;
      email: string;
      role: string;
      permissionsJson: string;
      status: string;
      invitedBy: string | null;
      joinedAt: string;
      updatedAt: string;
    }>;
    invitations: Array<{
      id: string;
      organizationId: string;
      organizationName: string;
      email: string;
      role: string;
      status: string;
      invitedBy: string;
      invitedByName: string;
      createdAt: string;
      expiresAt: string;
    }>;
  }>(
    `query ServerListTeam($orgId: UUID!) {
      organizationMembers(where: { organizationId: { eq: $orgId } }, orderBy: [{ name: ASC }]) {
        organizationId
        userUid
        name
        email
        role
        permissionsJson
        status
        invitedBy
        joinedAt
        updatedAt
      }
      invitations(where: { organizationId: { eq: $orgId }, status: { eq: "pending" } }, orderBy: [{ createdAt: DESC }]) {
        id
        organizationId
        organizationName
        email
        role
        status
        invitedBy
        invitedByName
        createdAt
        expiresAt
      }
    }`,
    { orgId: organizationId },
  );

  return {
    members: (res.organizationMembers ?? []).map((m) => {
      let permissions: string[] = [];
      try {
        permissions = JSON.parse(m.permissionsJson || '[]');
      } catch {
        permissions = [];
      }
      return { ...m, userId: m.userUid, permissions };
    }),
    invitations: res.invitations ?? [],
  };
}

export async function inviteMember(
  ctx: AuthContext,
  organizationId: string,
  input: z.infer<typeof inviteMemberSchema>,
) {
  const actor = await requireOrgPermission(ctx, organizationId, 'members.invite');
  const email = input.email.trim().toLowerCase();
  if (!isOrgRole(input.role) || !canManageTargetRole(actor.role, input.role)) {
    throw new ApiError(403, 'FORBIDDEN', 'You cannot invite members with that role.');
  }

  const check = await gqlRead<{
    organization: { id: string; name: string; maxMembers: number; memberCount: number } | null;
    organizationMembers: Array<{ userUid: string }>;
    invitations: Array<{ id: string }>;
  }>(
    `query ServerCheckInvite($orgId: UUID!, $email: String!) {
      organization(id: $orgId) { id name maxMembers memberCount }
      organizationMembers(where: { organizationId: { eq: $orgId }, email: { eq: $email } }) { userUid }
      invitations(where: { organizationId: { eq: $orgId }, status: { eq: "pending" } }) { id }
    }`,
    { orgId: organizationId, email },
  );

  if (!check.organization) throw new ApiError(404, 'NOT_FOUND', 'Organization not found.');
  if ((check.organizationMembers?.length ?? 0) > 0) {
    throw new ApiError(409, 'CONFLICT', 'That person is already a member.');
  }
  const maxMembers = check.organization.maxMembers ?? 25;
  if (check.organization.memberCount + (check.invitations?.length ?? 0) >= maxMembers) {
    throw new ApiError(429, 'RATE_LIMITED', `Member limit reached (${maxMembers}).`);
  }

  const invitationId = invitationIdFor(organizationId, email);
  const expiresAt = new Date(Date.now() + INVITATION_TTL_DAYS * 24 * 60 * 60 * 1000).toISOString();

  await gqlWrite(
    `mutation ServerUpsertInvite(
      $id: String!
      $orgId: UUID!
      $orgName: String!
      $email: String!
      $role: String!
      $invitedBy: String!
      $invitedByName: String!
      $expiresAt: Timestamp!
    ) {
      invitation_upsert(
        data: {
          id: $id
          organizationId: $orgId
          organizationName: $orgName
          email: $email
          role: $role
          status: "pending"
          invitedBy: $invitedBy
          invitedByName: $invitedByName
          expiresAt: $expiresAt
        }
      )
    }`,
    {
      id: invitationId,
      orgId: organizationId,
      orgName: check.organization.name,
      email,
      role: input.role,
      invitedBy: ctx.uid,
      invitedByName: ctx.name,
      expiresAt,
    },
  );

  await recordActivity(organizationId, {
    action: 'invitation.created',
    entityType: 'invitation',
    entityId: invitationId,
    actorId: ctx.uid,
    actorName: ctx.name,
    summary: `${ctx.name} invited ${email} as ${input.role}`,
  });

  return { invitationId, email, role: input.role, expiresAt };
}

export async function revokeInvitation(
  ctx: AuthContext,
  organizationId: string,
  invitationId: string,
) {
  await requireOrgPermission(ctx, organizationId, 'members.invite');
  const res = await gqlRead<{
    invitation: { id: string; organizationId: string; email: string; status: string } | null;
  }>(
    `query ServerGetInvite($id: String!) {
      invitation(id: $id) { id organizationId email status }
    }`,
    { id: invitationId },
  );
  if (!res.invitation || res.invitation.organizationId !== organizationId) {
    throw new ApiError(404, 'NOT_FOUND', 'Invitation not found.');
  }
  if (res.invitation.status !== 'pending') {
    throw new ApiError(409, 'CONFLICT', 'Invitation is no longer pending.');
  }

  await gqlWrite(
    `mutation ServerRevokeInvite($id: String!) {
      invitation_update(id: $id, data: { status: "revoked" })
    }`,
    { id: invitationId },
  );

  await recordActivity(organizationId, {
    action: 'invitation.revoked',
    entityType: 'invitation',
    entityId: invitationId,
    actorId: ctx.uid,
    actorName: ctx.name,
    summary: `${ctx.name} revoked the invitation for ${res.invitation.email}`,
  });

  return { revoked: true };
}

export async function acceptInvitation(ctx: AuthContext, invitationId: string) {
  const data = await gqlRead<{
    invitation: {
      id: string;
      organizationId: string;
      email: string;
      role: string;
      status: string;
      expiresAt: string;
      invitedBy: string;
    } | null;
  }>(
    `query ServerFindInvite($id: String!) {
      invitation(id: $id) { id organizationId email role status expiresAt invitedBy }
    }`,
    { id: invitationId },
  );

  const inv = data.invitation;
  if (!inv) throw new ApiError(404, 'NOT_FOUND', 'Invitation not found.');
  if (inv.email.toLowerCase() !== ctx.email.toLowerCase()) {
    throw new ApiError(403, 'FORBIDDEN', 'This invitation belongs to another email address.');
  }
  if (inv.status !== 'pending') {
    throw new ApiError(409, 'CONFLICT', 'Invitation is no longer pending.');
  }
  if (inv.expiresAt && new Date(inv.expiresAt).getTime() < Date.now()) {
    throw new ApiError(409, 'CONFLICT', 'This invitation has expired.');
  }

  const orgRes = await gqlRead<{
    organization: { id: string; memberCount: number; rolePermissionsJson: string } | null;
    organizationMember: { userUid: string } | null;
  }>(
    `query ServerLoadAcceptOrg($orgId: UUID!, $uid: String!) {
      organization(id: $orgId) { id memberCount rolePermissionsJson }
      organizationMember(key: { organizationId: $orgId, userUid: $uid }) { userUid }
    }`,
    { orgId: inv.organizationId, uid: ctx.uid },
  );

  if (!orgRes.organization) throw new ApiError(404, 'NOT_FOUND', 'Organization not found.');
  if (orgRes.organizationMember) {
    throw new ApiError(409, 'CONFLICT', 'You are already a member of this organization.');
  }

  await ensureUserProfileRow(ctx.uid, { email: ctx.email, name: ctx.name });
  const permissions = resolveEffectivePermissions({
    role: inv.role,
    status: 'active',
    orgRoleOverrides: parseOverrides(orgRes.organization.rolePermissionsJson),
  });

  await gqlWrite(
    `mutation ServerAcceptInvite(
      $invId: String!
      $orgId: UUID!
      $activeOrgId: String!
      $uid: String!
      $name: String!
      $email: String!
      $role: String!
      $permsJson: String!
      $invitedBy: String!
      $newMemberCount: Int!
    ) {
      organizationMember_upsert(
        data: {
          organizationId: $orgId
          userUid: $uid
          name: $name
          email: $email
          role: $role
          permissionsJson: $permsJson
          status: "active"
          invitedBy: $invitedBy
        }
      )
      organization_update(id: $orgId, data: { memberCount: $newMemberCount, updatedBy: $uid, updatedAt_expr: "request.time" })
      invitation_update(id: $invId, data: { status: "accepted" })
      userProfile_update(key: { uid: $uid }, data: { activeOrganizationId: $activeOrgId, updatedAt_expr: "request.time" })
    }`,
    {
      invId: inv.id,
      orgId: inv.organizationId,
      activeOrgId: inv.organizationId,
      uid: ctx.uid,
      name: ctx.name,
      email: ctx.email,
      role: inv.role,
      permsJson: JSON.stringify(permissions),
      invitedBy: inv.invitedBy,
      newMemberCount: (orgRes.organization.memberCount ?? 0) + 1,
    },
  );

  await syncMemberPermissionRows(inv.organizationId, ctx.uid, permissions);
  await recordActivity(inv.organizationId, {
    action: 'member.joined',
    entityType: 'member',
    entityId: ctx.uid,
    actorId: ctx.uid,
    actorName: ctx.name,
    summary: `${ctx.name} joined as ${inv.role}`,
  });

  return { organizationId: inv.organizationId, role: inv.role };
}

export async function declineInvitation(ctx: AuthContext, invitationId: string) {
  const res = await gqlRead<{
    invitation: { id: string; organizationId: string; email: string; status: string } | null;
  }>(
    `query ServerGetDeclineInvite($id: String!) {
      invitation(id: $id) { id organizationId email status }
    }`,
    { id: invitationId },
  );
  const inv = res.invitation;
  if (!inv) throw new ApiError(404, 'NOT_FOUND', 'Invitation not found.');
  if (inv.email.toLowerCase() !== ctx.email.toLowerCase()) {
    throw new ApiError(403, 'FORBIDDEN', 'This invitation belongs to another email address.');
  }
  if (inv.status !== 'pending') {
    throw new ApiError(409, 'CONFLICT', 'Invitation is no longer pending.');
  }

  await gqlWrite(
    `mutation ServerDeclineInvite($id: String!) {
      invitation_update(id: $id, data: { status: "declined" })
    }`,
    { id: invitationId },
  );

  await recordActivity(inv.organizationId, {
    action: 'invitation.declined',
    entityType: 'invitation',
    entityId: inv.id,
    actorId: ctx.uid,
    actorName: ctx.name,
    summary: `${ctx.name} declined the invitation`,
  });

  return { declined: true };
}

export async function updateMemberRoleOrStatus(
  ctx: AuthContext,
  organizationId: string,
  targetUid: string,
  input: z.infer<typeof updateMemberSchema>,
) {
  const actor = await requireOrgPermission(ctx, organizationId, 'members.manage');
  if (targetUid === ctx.uid) {
    throw new ApiError(400, 'BAD_REQUEST', 'You cannot modify your own role or active status.');
  }

  const res = await gqlRead<{
    organization: { rolePermissionsJson: string } | null;
    organizationMember: {
      userUid: string;
      name: string;
      email: string;
      role: string;
      status: string;
      permissionsJson: string;
    } | null;
  }>(
    `query ServerGetMemberTarget($orgId: UUID!, $uid: String!) {
      organization(id: $orgId) { rolePermissionsJson }
      organizationMember(key: { organizationId: $orgId, userUid: $uid }) {
        userUid name email role status permissionsJson
      }
    }`,
    { orgId: organizationId, uid: targetUid },
  );

  const target = res.organizationMember;
  if (!target || !res.organization) {
    throw new ApiError(404, 'NOT_FOUND', 'Member not found.');
  }
  if (!canManageTargetRole(actor.role, target.role)) {
    throw new ApiError(403, 'FORBIDDEN', 'You do not have authority over this member.');
  }

  const nextRole = input.role ?? target.role;
  if (input.role !== undefined && (!isOrgRole(input.role) || !canManageTargetRole(actor.role, input.role))) {
    throw new ApiError(403, 'FORBIDDEN', 'You cannot assign that role.');
  }
  const nextStatus = input.status ?? (target.status as 'active' | 'inactive');
  const permissions = resolveEffectivePermissions({
    role: nextRole,
    status: nextStatus === 'inactive' ? 'active' : 'active',
    orgRoleOverrides: parseOverrides(res.organization.rolePermissionsJson),
  });

  await gqlWrite(
    `mutation ServerUpdateMember(
      $orgId: UUID!
      $uid: String!
      $role: String!
      $status: String!
      $permsJson: String!
    ) {
      organizationMember_update(
        key: { organizationId: $orgId, userUid: $uid }
        data: { role: $role, status: $status, permissionsJson: $permsJson, updatedAt_expr: "request.time" }
      )
    }`,
    {
      orgId: organizationId,
      uid: targetUid,
      role: nextRole,
      status: nextStatus,
      permsJson: JSON.stringify(permissions),
    },
  );

  await syncMemberPermissionRows(
    organizationId,
    targetUid,
    nextStatus === 'active' ? permissions : [],
  );

  if (nextRole !== target.role) {
    await recordActivity(organizationId, {
      action: 'member.role_changed',
      entityType: 'member',
      entityId: targetUid,
      actorId: ctx.uid,
      actorName: ctx.name,
      summary: `${ctx.name} changed ${target.name}'s role from ${target.role} to ${nextRole}`,
    });
  }
  if (nextStatus !== target.status) {
    await recordActivity(organizationId, {
      action: nextStatus === 'active' ? 'member.reactivated' : 'member.deactivated',
      entityType: 'member',
      entityId: targetUid,
      actorId: ctx.uid,
      actorName: ctx.name,
      summary: `${ctx.name} ${nextStatus === 'active' ? 'reactivated' : 'deactivated'} ${target.name}`,
    });
  }

  return { userId: targetUid, role: nextRole, status: nextStatus, permissions };
}

export async function removeMember(
  ctx: AuthContext,
  organizationId: string,
  targetUid: string,
) {
  const actor = await requireOrgPermission(ctx, organizationId, 'members.manage');
  if (targetUid === ctx.uid) {
    throw new ApiError(400, 'BAD_REQUEST', 'You cannot remove yourself.');
  }

  const res = await gqlRead<{
    organization: { memberCount: number } | null;
    organizationMember: { userUid: string; name: string; role: string } | null;
  }>(
    `query ServerGetRemoveMember($orgId: UUID!, $uid: String!) {
      organization(id: $orgId) { memberCount }
      organizationMember(key: { organizationId: $orgId, userUid: $uid }) { userUid name role }
    }`,
    { orgId: organizationId, uid: targetUid },
  );

  if (!res.organizationMember || !res.organization) {
    throw new ApiError(404, 'NOT_FOUND', 'Member not found.');
  }
  if (!canManageTargetRole(actor.role, res.organizationMember.role)) {
    throw new ApiError(403, 'FORBIDDEN', 'You cannot remove this member.');
  }

  await gqlWrite(
    `mutation ServerRemoveMember($orgId: UUID!, $uid: String!, $newCount: Int!, $actorUid: String!) {
      organizationMemberPermission_deleteMany(where: { organizationId: { eq: $orgId }, userUid: { eq: $uid } })
      organizationMember_delete(key: { organizationId: $orgId, userUid: $uid })
      organization_update(id: $orgId, data: { memberCount: $newCount, updatedBy: $actorUid, updatedAt_expr: "request.time" })
    }`,
    {
      orgId: organizationId,
      uid: targetUid,
      newCount: Math.max(1, (res.organization.memberCount ?? 1) - 1),
      actorUid: ctx.uid,
    },
  );

  await recordActivity(organizationId, {
    action: 'member.removed',
    entityType: 'member',
    entityId: targetUid,
    actorId: ctx.uid,
    actorName: ctx.name,
    summary: `${ctx.name} removed ${res.organizationMember.name}`,
  });

  return { removed: true };
}

export async function updateRolePermissions(
  ctx: AuthContext,
  organizationId: string,
  role: string,
  input: z.infer<typeof updateRolePermissionsSchema>,
) {
  await requireOrgPermission(ctx, organizationId, 'roles.manage');
  if (!isOrgRole(role) || role === 'owner') {
    throw new ApiError(400, 'BAD_REQUEST', 'Owner permissions cannot be modified.');
  }

  const sanitized = sanitizePermissions(input.permissions);
  const orgRes = await gqlRead<{
    organization: { rolePermissionsJson: string } | null;
    organizationMembers: Array<{ userUid: string; status: string }>;
  }>(
    `query ServerLoadRoleMatrix($orgId: UUID!, $role: String!) {
      organization(id: $orgId) { rolePermissionsJson }
      organizationMembers(where: { organizationId: { eq: $orgId }, role: { eq: $role } }) {
        userUid status
      }
    }`,
    { orgId: organizationId, role },
  );

  if (!orgRes.organization) throw new ApiError(404, 'NOT_FOUND', 'Organization not found.');
  const overrides = parseOverrides(orgRes.organization.rolePermissionsJson);
  overrides[role] = sanitized;

  await gqlWrite(
    `mutation ServerSaveRolePerms($orgId: UUID!, $json: String!, $actorUid: String!, $role: String!) {
      organization_update(id: $orgId, data: { rolePermissionsJson: $json, updatedBy: $actorUid, updatedAt_expr: "request.time" })
      organizationRolePermission_deleteMany(where: { organizationId: { eq: $orgId }, role: { eq: $role } })
    }`,
    {
      orgId: organizationId,
      json: JSON.stringify(overrides),
      actorUid: ctx.uid,
      role,
    },
  );

  for (const permission of ALL_PERMISSIONS) {
    if (sanitized.includes(permission)) {
      await gqlWrite(
        `mutation UpsertOrgRolePerm($orgId: UUID!, $role: String!, $permission: String!, $actorUid: String!) {
          organizationRolePermission_upsert(
            data: { organizationId: $orgId, role: $role, permission: $permission, allowed: true, updatedBy: $actorUid }
          )
        }`,
        { orgId: organizationId, role, permission, actorUid: ctx.uid },
      );
    }
  }

  const permsJson = JSON.stringify(sanitized);
  for (const member of orgRes.organizationMembers ?? []) {
    await gqlWrite(
      `mutation SyncMemberRolePerms($orgId: UUID!, $uid: String!, $permsJson: String!) {
        organizationMember_update(key: { organizationId: $orgId, userUid: $uid }, data: { permissionsJson: $permsJson, updatedAt_expr: "request.time" })
      }`,
      { orgId: organizationId, uid: member.userUid, permsJson },
    );
    await syncMemberPermissionRows(
      organizationId,
      member.userUid,
      member.status === 'active' ? sanitized : [],
    );
  }

  await recordActivity(organizationId, {
    action: 'role.permissions_updated',
    entityType: 'role',
    entityId: role,
    actorId: ctx.uid,
    actorName: ctx.name,
    summary: `${ctx.name} updated permissions for ${role}`,
  });

  return { role, permissions: sanitized };
}
