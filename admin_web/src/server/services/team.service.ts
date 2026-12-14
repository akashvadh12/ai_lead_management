import 'server-only';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { ALL_PERMISSIONS, type AppPermission } from '../../lib/permissions.ts';
import type { AuthContext } from '../auth/context.ts';
import {
  canManageTargetRole,
  isOrgRole,
  resolveEffectivePermissions,
  roleRowsToOverrideMap,
  sanitizePermissions,
} from '../authorization/rbac.ts';
import { requireOrgPermission } from '../authorization/tenant.ts';
import { ensureUserProfileRow, gqlRead, gqlWrite } from '../firebase/admin.ts';
import { ApiError } from '../http/errors.ts';
import { dcUuidSchema } from '../http/validation.ts';
import { scheduleRealtimeSignal } from '../realtime/signals.ts';
import { removeMemberArchive, syncTeamArchive } from '../storage/archive.ts';
import { recordActivity } from './activity.service.ts';
import {
  hydrateInvitationDto,
  hydrateOrgMemberDto,
  type RawInvitationRow,
  type RawMemberPermRow,
  type RawOrgMemberRow,
  type RawRolePermRow,
} from './hydration.ts';

const INVITATION_TTL_DAYS = 14;
const uuidSchema = dcUuidSchema;

async function findUidByEmail(email: string): Promise<string | null> {
  try {
    const res = await gqlRead<{ userProfiles: Array<{ uid: string }> }>(
      `query FindUserByEmail($email: String!) {
        userProfiles(where: { email: { eq: $email } }, limit: 1) { uid }
      }`,
      { email: email.trim().toLowerCase() },
    );
    return res.userProfiles?.[0]?.uid ?? null;
  } catch {
    return null;
  }
}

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

function assertUuid(value: string, label: string): string {
  const parsed = uuidSchema.safeParse(value);
  if (!parsed.success) {
    throw new ApiError(400, 'BAD_REQUEST', `Invalid ${label}.`);
  }
  return parsed.data;
}

async function syncMemberPermissionRows(
  orgId: string,
  userUid: string,
  permissions: readonly AppPermission[],
) {
  if (permissions.length === 0) {
    await gqlWrite(
      `mutation ClearMemberPermRows($orgId: UUID!, $userUid: String!) {
        organizationMemberPermission_deleteMany(
          where: { organizationId: { eq: $orgId }, userUid: { eq: $userUid } }
        )
      }`,
      { orgId, userUid },
    );
    return;
  }

  const rows = permissions.map((permission) => ({
    organizationId: orgId,
    userUid,
    permission,
    allowed: true,
  }));

  await gqlWrite(
    `mutation ReplaceMemberPermRows(
      $orgId: UUID!
      $userUid: String!
      $rows: [OrganizationMemberPermission_Data!]!
    ) @transaction {
      organizationMemberPermission_deleteMany(
        where: { organizationId: { eq: $orgId }, userUid: { eq: $userUid } }
      )
      organizationMemberPermission_insertMany(data: $rows)
    }`,
    { orgId, userUid, rows },
  );
}

export async function listTeamAndInvitations(ctx: AuthContext, organizationId: string) {
  await requireOrgPermission(ctx, organizationId, 'members.view');
  const res = await gqlRead<{
    organizationMembers: RawOrgMemberRow[];
    organizationMemberPermissions: Array<{
      userUid: string;
      permission: string;
      allowed: boolean;
    }>;
    organizationRolePermissions: RawRolePermRow[];
    invitations: RawInvitationRow[];
  }>(
    `query ServerListTeam($orgId: UUID!) {
      organizationMembers(where: { organizationId: { eq: $orgId } }) {
        organizationId
        userUid
        role
        status
        invitedByUid
        joinedAt
        updatedAt
        user {
          name
          email
          photoUrl
        }
      }
      organizationMemberPermissions(where: { organizationId: { eq: $orgId } }) {
        userUid
        permission
        allowed
      }
      organizationRolePermissions(where: { organizationId: { eq: $orgId } }) {
        role
        permission
        allowed
      }
      invitations(
        where: { organizationId: { eq: $orgId }, status: { eq: "pending" } }
        orderBy: [{ createdAt: DESC }]
      ) {
        id
        organizationId
        organization {
          name
        }
        email
        role
        status
        invitedByUid
        invitedBy {
          uid
          name
        }
        createdAt
        expiresAt
      }
    }`,
    { orgId: organizationId },
  );

  const permsByUid = new Map<string, RawMemberPermRow[]>();
  for (const row of res.organizationMemberPermissions ?? []) {
    const arr = permsByUid.get(row.userUid) ?? [];
    arr.push({ permission: row.permission, allowed: row.allowed });
    permsByUid.set(row.userUid, arr);
  }
  const roleOverrides = roleRowsToOverrideMap(res.organizationRolePermissions ?? []);

  const members = (res.organizationMembers ?? [])
    .map((m) => hydrateOrgMemberDto(m, permsByUid.get(m.userUid) ?? [], roleOverrides))
    .sort((a, b) => a.name.localeCompare(b.name));

  return {
    members,
    invitations: (res.invitations ?? []).map(hydrateInvitationDto),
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
    organization: {
      id: string;
      name: string;
      maxMembers: number;
      organizationMembers_on_organization: Array<{
        userUid: string;
        user: { email: string } | null;
      }>;
    } | null;
    invitations: Array<{ id: string; email: string; status: string }>;
  }>(
    `query ServerCheckInvite($orgId: UUID!) {
      organization(id: $orgId) {
        id
        name
        maxMembers
        organizationMembers_on_organization {
          userUid
          user {
            email
          }
        }
      }
      invitations(where: { organizationId: { eq: $orgId } }) {
        id
        email
        status
      }
    }`,
    { orgId: organizationId },
  );

  if (!check.organization) throw new ApiError(404, 'NOT_FOUND', 'Organization not found.');
  const members = check.organization.organizationMembers_on_organization ?? [];
  if (members.some((m) => (m.user?.email ?? '').toLowerCase() === email)) {
    throw new ApiError(409, 'CONFLICT', 'That person is already a member.');
  }

  const allInvites = check.invitations ?? [];
  const existingInvite = allInvites.find((inv) => inv.email.toLowerCase() === email);
  const pendingCount = allInvites.filter(
    (inv) => inv.status === 'pending' && inv.id !== existingInvite?.id,
  ).length;
  const maxMembers = check.organization.maxMembers ?? 25;
  if (members.length + pendingCount >= maxMembers) {
    throw new ApiError(429, 'RATE_LIMITED', `Member limit reached (${maxMembers}).`);
  }

  const expiresAt = new Date(Date.now() + INVITATION_TTL_DAYS * 24 * 60 * 60 * 1000).toISOString();
  let invitationId: string;

  if (existingInvite) {
    invitationId = existingInvite.id;
    await gqlWrite(
      `mutation ServerReinvite(
        $id: UUID!
        $role: String!
        $invitedByUid: String!
        $expiresAt: Timestamp!
      ) {
        invitation_update(
          id: $id
          data: {
            role: $role
            status: "pending"
            invitedByUid: $invitedByUid
            expiresAt: $expiresAt
          }
        )
      }`,
      {
        id: invitationId,
        role: input.role,
        invitedByUid: ctx.uid,
        expiresAt,
      },
    );
  } else {
    invitationId = randomUUID();
    await gqlWrite(
      `mutation ServerInsertInvite(
        $id: UUID!
        $orgId: UUID!
        $email: String!
        $role: String!
        $invitedByUid: String!
        $expiresAt: Timestamp!
      ) {
        invitation_insert(
          data: {
            id: $id
            organizationId: $orgId
            email: $email
            role: $role
            status: "pending"
            invitedByUid: $invitedByUid
            expiresAt: $expiresAt
          }
        )
      }`,
      {
        id: invitationId,
        orgId: organizationId,
        email,
        role: input.role,
        invitedByUid: ctx.uid,
        expiresAt,
      },
    );
  }

  await recordActivity(organizationId, {
    action: 'invitation.created',
    entityType: 'invitation',
    entityId: invitationId,
    actorUid: ctx.uid,
    summary: `${ctx.name} invited ${email} as ${input.role}`,
  });

  void syncTeamArchive(organizationId).catch(() => undefined);
  const inviteeUid = await findUidByEmail(email);
  if (inviteeUid) {
    scheduleRealtimeSignal({
      organizationId,
      targetUids: [inviteeUid],
      channels: ['organizations'],
      entityType: 'invitation',
      entityId: invitationId,
      actorUid: ctx.uid,
      source: 'server',
    });
  }

  return { invitationId, email, role: input.role, expiresAt };
}

export async function revokeInvitation(
  ctx: AuthContext,
  organizationId: string,
  invitationId: string,
) {
  await requireOrgPermission(ctx, organizationId, 'members.invite');
  const validId = assertUuid(invitationId, 'invitation ID');
  const res = await gqlRead<{
    invitation: { id: string; organizationId: string; email: string; status: string } | null;
  }>(
    `query ServerGetInvite($id: UUID!) {
      invitation(id: $id) { id organizationId email status }
    }`,
    { id: validId },
  );
  if (!res.invitation || res.invitation.organizationId !== organizationId) {
    throw new ApiError(404, 'NOT_FOUND', 'Invitation not found.');
  }
  if (res.invitation.status !== 'pending') {
    throw new ApiError(409, 'CONFLICT', 'Invitation is no longer pending.');
  }

  await gqlWrite(
    `mutation ServerRevokeInvite($id: UUID!) {
      invitation_update(id: $id, data: { status: "revoked" })
    }`,
    { id: validId },
  );

  await recordActivity(organizationId, {
    action: 'invitation.revoked',
    entityType: 'invitation',
    entityId: validId,
    actorUid: ctx.uid,
    summary: `${ctx.name} revoked the invitation for ${res.invitation.email}`,
  });

  await syncTeamArchive(organizationId);
  const inviteeUid = await findUidByEmail(res.invitation.email);
  if (inviteeUid) {
    scheduleRealtimeSignal({
      organizationId,
      targetUids: [inviteeUid],
      channels: ['organizations'],
      entityType: 'invitation',
      entityId: validId,
      actorUid: ctx.uid,
      source: 'server',
    });
  }

  return { revoked: true };
}

export async function acceptInvitation(ctx: AuthContext, invitationId: string) {
  if (ctx.emailVerified === false) {
    throw new ApiError(403, 'FORBIDDEN', 'Verify your email address before accepting an invitation.');
  }
  const validId = assertUuid(invitationId, 'invitation ID');
  const data = await gqlRead<{
    invitation: {
      id: string;
      organizationId: string;
      email: string;
      role: string;
      status: string;
      expiresAt: string;
      invitedByUid: string | null;
    } | null;
  }>(
    `query ServerFindInvite($id: UUID!) {
      invitation(id: $id) { id organizationId email role status expiresAt invitedByUid }
    }`,
    { id: validId },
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
    organization: {
      id: string;
      organizationRolePermissions_on_organization: RawRolePermRow[];
    } | null;
    organizationMember: { userUid: string } | null;
  }>(
    `query ServerLoadAcceptOrg($orgId: UUID!, $uid: String!) {
      organization(id: $orgId) {
        id
        organizationRolePermissions_on_organization {
          role
          permission
          allowed
        }
      }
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
    orgRoleOverrides: roleRowsToOverrideMap(
      orgRes.organization.organizationRolePermissions_on_organization ?? [],
    ),
  });

  const memberPermRows = permissions.map((permission) => ({
    organizationId: inv.organizationId,
    userUid: ctx.uid,
    permission,
    allowed: true,
  }));

  if (memberPermRows.length > 0) {
    await gqlWrite(
      `mutation ServerAcceptInviteTx(
        $invId: UUID!
        $orgId: UUID!
        $uid: String!
        $role: String!
        $invitedByUid: String
        $memberPerms: [OrganizationMemberPermission_Data!]!
      ) @transaction {
        organizationMember_upsert(
          data: {
            organizationId: $orgId
            userUid: $uid
            role: $role
            status: "active"
            invitedByUid: $invitedByUid
          }
        )
        organizationMemberPermission_deleteMany(
          where: { organizationId: { eq: $orgId }, userUid: { eq: $uid } }
        )
        organizationMemberPermission_insertMany(data: $memberPerms)
        invitation_update(id: $invId, data: { status: "accepted" })
        userProfile_update(
          key: { uid: $uid }
          data: { activeOrganizationId: $orgId, updatedAt_expr: "request.time" }
        )
      }`,
      {
        invId: inv.id,
        orgId: inv.organizationId,
        uid: ctx.uid,
        role: inv.role,
        invitedByUid: inv.invitedByUid,
        memberPerms: memberPermRows,
      },
    );
  } else {
    await gqlWrite(
      `mutation ServerAcceptInviteNoPermsTx(
        $invId: UUID!
        $orgId: UUID!
        $uid: String!
        $role: String!
        $invitedByUid: String
      ) @transaction {
        organizationMember_upsert(
          data: {
            organizationId: $orgId
            userUid: $uid
            role: $role
            status: "active"
            invitedByUid: $invitedByUid
          }
        )
        organizationMemberPermission_deleteMany(
          where: { organizationId: { eq: $orgId }, userUid: { eq: $uid } }
        )
        invitation_update(id: $invId, data: { status: "accepted" })
        userProfile_update(
          key: { uid: $uid }
          data: { activeOrganizationId: $orgId, updatedAt_expr: "request.time" }
        )
      }`,
      {
        invId: inv.id,
        orgId: inv.organizationId,
        uid: ctx.uid,
        role: inv.role,
        invitedByUid: inv.invitedByUid,
      },
    );
  }

  await recordActivity(inv.organizationId, {
    action: 'member.joined',
    entityType: 'member',
    entityId: ctx.uid,
    actorUid: ctx.uid,
    summary: `${ctx.name} joined as ${inv.role}`,
  });

  await syncTeamArchive(inv.organizationId);

  return { organizationId: inv.organizationId, role: inv.role };
}

export async function declineInvitation(ctx: AuthContext, invitationId: string) {
  const validId = assertUuid(invitationId, 'invitation ID');
  const res = await gqlRead<{
    invitation: { id: string; organizationId: string; email: string; status: string } | null;
  }>(
    `query ServerGetDeclineInvite($id: UUID!) {
      invitation(id: $id) { id organizationId email status }
    }`,
    { id: validId },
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
    `mutation ServerDeclineInvite($id: UUID!) {
      invitation_update(id: $id, data: { status: "declined" })
    }`,
    { id: validId },
  );

  await recordActivity(inv.organizationId, {
    action: 'invitation.declined',
    entityType: 'invitation',
    entityId: inv.id,
    actorUid: ctx.uid,
    summary: `${ctx.name} declined the invitation`,
  });

  await syncTeamArchive(inv.organizationId);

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
    organization: {
      organizationRolePermissions_on_organization: RawRolePermRow[];
    } | null;
    organizationMember: {
      userUid: string;
      role: string;
      status: string;
      user: { name: string; email: string } | null;
    } | null;
  }>(
    `query ServerGetMemberTarget($orgId: UUID!, $uid: String!) {
      organization(id: $orgId) {
        organizationRolePermissions_on_organization {
          role
          permission
          allowed
        }
      }
      organizationMember(key: { organizationId: $orgId, userUid: $uid }) {
        userUid
        role
        status
        user {
          name
          email
        }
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
    status: 'active',
    orgRoleOverrides: roleRowsToOverrideMap(
      res.organization.organizationRolePermissions_on_organization ?? [],
    ),
  });

  const activePerms = nextStatus === 'active' ? permissions : [];
  await gqlWrite(
    `mutation ServerUpdateMember(
      $orgId: UUID!
      $uid: String!
      $role: String!
      $status: String!
    ) {
      organizationMember_update(
        key: { organizationId: $orgId, userUid: $uid }
        data: { role: $role, status: $status, updatedAt_expr: "request.time" }
      )
    }`,
    {
      orgId: organizationId,
      uid: targetUid,
      role: nextRole,
      status: nextStatus,
    },
  );

  await syncMemberPermissionRows(organizationId, targetUid, activePerms);

  const targetName = target.user?.name || target.user?.email || targetUid;
  if (nextRole !== target.role) {
    await recordActivity(organizationId, {
      action: 'member.role_changed',
      entityType: 'member',
      entityId: targetUid,
      actorUid: ctx.uid,
      summary: `${ctx.name} changed ${targetName}'s role from ${target.role} to ${nextRole}`,
    });
  }
  if (nextStatus !== target.status) {
    await recordActivity(organizationId, {
      action: nextStatus === 'active' ? 'member.reactivated' : 'member.deactivated',
      entityType: 'member',
      entityId: targetUid,
      actorUid: ctx.uid,
      summary: `${ctx.name} ${nextStatus === 'active' ? 'reactivated' : 'deactivated'} ${targetName}`,
    });
  }

  await syncTeamArchive(organizationId);
  scheduleRealtimeSignal({
    organizationId,
    targetUids: [targetUid],
    channels: ['team', 'organizations'],
    entityType: 'member',
    entityId: targetUid,
    actorUid: ctx.uid,
    source: 'server',
  });

  return { userId: targetUid, role: nextRole, status: nextStatus, permissions: activePerms };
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
    organizationMember: {
      userUid: string;
      role: string;
      user: { name: string; email: string } | null;
    } | null;
  }>(
    `query ServerGetRemoveMember($orgId: UUID!, $uid: String!) {
      organizationMember(key: { organizationId: $orgId, userUid: $uid }) {
        userUid
        role
        user {
          name
          email
        }
      }
    }`,
    { orgId: organizationId, uid: targetUid },
  );

  if (!res.organizationMember) {
    throw new ApiError(404, 'NOT_FOUND', 'Member not found.');
  }
  if (!canManageTargetRole(actor.role, res.organizationMember.role)) {
    throw new ApiError(403, 'FORBIDDEN', 'You cannot remove this member.');
  }

  await gqlWrite(
    `mutation ServerRemoveMemberTx($orgId: UUID!, $uid: String!, $actorUid: String!) @transaction {
      projectMember_deleteMany(
        where: { organizationId: { eq: $orgId }, userUid: { eq: $uid } }
      )
      lead_updateMany(
        where: { organizationId: { eq: $orgId }, assignedToUid: { eq: $uid } }
        data: { assignedToUid: null, updatedByUid: $actorUid, updatedAt_expr: "request.time" }
      )
      organizationMemberPermission_deleteMany(
        where: { organizationId: { eq: $orgId }, userUid: { eq: $uid } }
      )
      organizationMember_delete(key: { organizationId: $orgId, userUid: $uid })
    }`,
    {
      orgId: organizationId,
      uid: targetUid,
      actorUid: ctx.uid,
    },
  );

  const targetName =
    res.organizationMember.user?.name || res.organizationMember.user?.email || targetUid;
  await recordActivity(organizationId, {
    action: 'member.removed',
    entityType: 'member',
    entityId: targetUid,
    actorUid: ctx.uid,
    summary: `${ctx.name} removed ${targetName}`,
  });

  await removeMemberArchive(organizationId, { uid: targetUid, name: targetName });
  scheduleRealtimeSignal({
    organizationId,
    targetUids: [targetUid],
    channels: ['team', 'organizations'],
    entityType: 'member',
    entityId: targetUid,
    actorUid: ctx.uid,
    source: 'server',
  });

  return { removed: true };
}

export async function updateRolePermissions(
  ctx: AuthContext,
  organizationId: string,
  role: string,
  input: z.infer<typeof updateRolePermissionsSchema>,
) {
  const actor = await requireOrgPermission(ctx, organizationId, 'roles.manage');
  if (!isOrgRole(role) || role === 'owner') {
    throw new ApiError(400, 'BAD_REQUEST', 'Owner permissions cannot be modified.');
  }
  if (!canManageTargetRole(actor.role, role)) {
    throw new ApiError(403, 'FORBIDDEN', 'You can only edit permissions for roles below your own.');
  }

  const sanitized = sanitizePermissions(input.permissions);
  const orgRes = await gqlRead<{
    organization: { id: string } | null;
    organizationMembers: Array<{ userUid: string; status: string }>;
  }>(
    `query ServerLoadRoleMatrix($orgId: UUID!, $role: String!) {
      organization(id: $orgId) { id }
      organizationMembers(where: { organizationId: { eq: $orgId }, role: { eq: $role } }) {
        userUid
        status
      }
    }`,
    { orgId: organizationId, role },
  );

  if (!orgRes.organization) throw new ApiError(404, 'NOT_FOUND', 'Organization not found.');

  const allowedSet = new Set(sanitized);
  const rolePermRows = ALL_PERMISSIONS.map((permission) => ({
    organizationId,
    role,
    permission,
    allowed: allowedSet.has(permission),
    updatedByUid: ctx.uid,
  }));

  await gqlWrite(
    `mutation ServerSaveRolePermsTx(
      $orgId: UUID!
      $role: String!
      $rows: [OrganizationRolePermission_Data!]!
    ) @transaction {
      organizationRolePermission_deleteMany(
        where: { organizationId: { eq: $orgId }, role: { eq: $role } }
      )
      organizationRolePermission_insertMany(data: $rows)
    }`,
    {
      orgId: organizationId,
      role,
      rows: rolePermRows,
    },
  );

  for (const member of orgRes.organizationMembers ?? []) {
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
    actorUid: ctx.uid,
    summary: `${ctx.name} updated permissions for ${role}`,
  });

  return { role, permissions: sanitized };
}
