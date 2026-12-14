import { randomUUID } from "node:crypto";
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { logActivity } from "./lib/activity";
import { requireAuth, requirePermission } from "./lib/auth";
import { DEFAULT_USAGE_LIMITS, INVITATION_TTL_DAYS } from "./lib/config";
import { ensureUserProfile, gqlRead, gqlWrite } from "./lib/dataconnect";
import {
  ALL_PERMISSIONS,
  canAssignRole,
  canManageMember,
  effectivePermissions,
  isRole,
  roleRowsToOverrideMap,
  sanitizePermissions,
} from "./lib/permissions";
import { normalizeEmail, requireId, requireString } from "./lib/util";

function args(request: { data: unknown }): Record<string, unknown> {
  return (request.data ?? {}) as Record<string, unknown>;
}

async function getOrg(orgId: string) {
  const res = await gqlRead<{
    organization?: {
      id: string;
      name: string;
      maxMembers: number;
      organizationMembers_on_organization: Array<{
        userUid: string;
        user: { email: string } | null;
      }>;
      organizationRolePermissions_on_organization: Array<{
        role: string;
        permission: string;
        allowed: boolean;
      }>;
    } | null;
  }>(
    `query GetOrgForMemberOp($orgId: UUID!) {
      organization(id: $orgId) {
        id
        name
        maxMembers
        organizationMembers_on_organization {
          userUid
          user { email }
        }
        organizationRolePermissions_on_organization {
          role
          permission
          allowed
        }
      }
    }`,
    { orgId },
  );
  return res.organization ?? null;
}

async function syncMemberPermissionRows(orgId: string, userUid: string, permissions: readonly string[]) {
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

/** Invite someone by email with a role below the inviter's own. */
export const inviteMember = onCall(async (request) => {
  const caller = requireAuth(request);
  const data = args(request);
  const orgId = requireId(data, "organizationId");
  const email = normalizeEmail(requireString(data, "email", { max: 254 }));
  const role = requireString(data, "role", { max: 20 });
  const actor = await requirePermission(orgId, caller.uid, "members.invite");
  if (!isRole(role) || !canAssignRole(actor.role, role)) {
    throw new HttpsError("permission-denied", "You cannot invite members with that role.");
  }

  const org = await getOrg(orgId);
  if (!org) throw new HttpsError("not-found", "Organization not found.");

  const members = org.organizationMembers_on_organization ?? [];
  if (members.some((m) => (m.user?.email ?? "").toLowerCase() === email)) {
    throw new HttpsError("already-exists", "That person is already a member.");
  }

  const invRes = await gqlRead<{
    invitations: Array<{ id: string; email: string; status: string }>;
  }>(
    `query CheckExistingInvites($orgId: UUID!) {
      invitations(where: { organizationId: { eq: $orgId } }) {
        id
        email
        status
      }
    }`,
    { orgId },
  );

  const allInvites = invRes.invitations ?? [];
  const existingInvite = allInvites.find((inv) => inv.email.toLowerCase() === email);
  const pendingCount = allInvites.filter(
    (inv) => inv.status === "pending" && inv.id !== existingInvite?.id,
  ).length;

  const maxMembers = org.maxMembers ?? DEFAULT_USAGE_LIMITS.maxMembers;
  if (members.length + pendingCount >= maxMembers) {
    throw new HttpsError("resource-exhausted", `Member limit reached (${maxMembers}).`);
  }

  const expiresAt = new Date(Date.now() + INVITATION_TTL_DAYS * 24 * 60 * 60 * 1000).toISOString();
  let invitationId: string;

  if (existingInvite) {
    invitationId = existingInvite.id;
    await gqlWrite(
      `mutation UpdateInvite(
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
        role,
        invitedByUid: caller.uid,
        expiresAt,
      },
    );
  } else {
    invitationId = randomUUID();
    await gqlWrite(
      `mutation InsertInvite(
        $id: UUID!
        $organizationId: UUID!
        $email: String!
        $role: String!
        $invitedByUid: String!
        $expiresAt: Timestamp!
      ) {
        invitation_insert(
          data: {
            id: $id
            organizationId: $organizationId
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
        organizationId: orgId,
        email,
        role,
        invitedByUid: caller.uid,
        expiresAt,
      },
    );
  }

  await logActivity(orgId, {
    action: "invitation.created",
    entityType: "invitation",
    entityId: invitationId,
    actorUid: caller.uid,
    summary: `${actor.name || caller.name} invited ${email} as ${role}`,
  });

  return { invitationId };
});

export const revokeInvitation = onCall(async (request) => {
  const caller = requireAuth(request);
  const data = args(request);
  const orgId = requireId(data, "organizationId");
  const invitationId = requireId(data, "invitationId");
  const actor = await requirePermission(orgId, caller.uid, "members.invite");

  const res = await gqlRead<{
    invitation?: { id: string; organizationId: string; email: string; status: string } | null;
  }>(
    `query GetInvite($id: UUID!) {
      invitation(id: $id) { id organizationId email status }
    }`,
    { id: invitationId },
  );
  const inv = res.invitation;
  if (!inv || inv.organizationId !== orgId) throw new HttpsError("not-found", "Invitation not found.");
  if (inv.status !== "pending") throw new HttpsError("failed-precondition", "Invitation is no longer pending.");

  await gqlWrite(
    `mutation RevokeInvite($id: UUID!) {
      invitation_update(id: $id, data: { status: "revoked" })
    }`,
    { id: invitationId },
  );

  await logActivity(orgId, {
    action: "invitation.revoked",
    entityType: "invitation",
    entityId: invitationId,
    actorUid: caller.uid,
    summary: `${actor.name || "A member"} revoked the invitation for ${inv.email}`,
  });
  return { ok: true };
});

/** Accept an invitation addressed to the caller's verified email. */
export const acceptInvitation = onCall(async (request) => {
  const caller = requireAuth(request, { verifiedEmail: true });
  const data = args(request);
  const orgId = requireId(data, "organizationId");
  const invitationId = requireId(data, "invitationId");

  const res = await gqlRead<{
    invitation?: {
      id: string;
      organizationId: string;
      email: string;
      role: string;
      status: string;
      expiresAt: string;
      invitedByUid: string | null;
    } | null;
    organization?: {
      id: string;
      organizationRolePermissions_on_organization: Array<{
        role: string;
        permission: string;
        allowed: boolean;
      }>;
    } | null;
    organizationMember?: { userUid: string } | null;
    userProfile?: { name: string } | null;
  }>(
    `query LoadAcceptInvite($id: UUID!, $orgId: UUID!, $uid: String!) {
      invitation(id: $id) { id organizationId email role status expiresAt invitedByUid }
      organization(id: $orgId) {
        id
        organizationRolePermissions_on_organization { role permission allowed }
      }
      organizationMember(key: { organizationId: $orgId, userUid: $uid }) { userUid }
      userProfile(key: { uid: $uid }) { name }
    }`,
    { id: invitationId, orgId, uid: caller.uid },
  );

  const inv = res.invitation;
  const org = res.organization;
  if (!inv || !org || inv.organizationId !== orgId) throw new HttpsError("not-found", "Invitation not found.");
  if (inv.email.toLowerCase() !== caller.email) {
    throw new HttpsError("permission-denied", "This invitation is for a different email.");
  }
  if (inv.status !== "pending") throw new HttpsError("failed-precondition", "This invitation is no longer valid.");
  if (inv.expiresAt && new Date(inv.expiresAt).getTime() < Date.now()) {
    throw new HttpsError("failed-precondition", "This invitation has expired.");
  }
  if (res.organizationMember) throw new HttpsError("already-exists", "You are already a member of this organization.");

  await ensureUserProfile(caller.uid, { email: caller.email, name: caller.name });
  const displayName = res.userProfile?.name || caller.name;
  const roleOverrides = roleRowsToOverrideMap(org.organizationRolePermissions_on_organization ?? []);
  const permissions = effectivePermissions(inv.role, roleOverrides);
  const memberPerms = permissions.map((permission) => ({
    organizationId: orgId,
    userUid: caller.uid,
    permission,
    allowed: true,
  }));

  if (memberPerms.length > 0) {
    await gqlWrite(
      `mutation AcceptInviteTx(
        $id: UUID!
        $orgId: UUID!
        $uid: String!
        $role: String!
        $invitedByUid: String
        $memberPerms: [OrganizationMemberPermission_Data!]!
      ) @transaction {
        invitation_update(id: $id, data: { status: "accepted" })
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
        userProfile_update(
          key: { uid: $uid }
          data: { activeOrganizationId: $orgId, updatedAt_expr: "request.time" }
        )
      }`,
      {
        id: invitationId,
        orgId,
        uid: caller.uid,
        role: inv.role,
        invitedByUid: inv.invitedByUid ?? null,
        memberPerms,
      },
    );
  } else {
    await gqlWrite(
      `mutation AcceptInviteNoPermsTx(
        $id: UUID!
        $orgId: UUID!
        $uid: String!
        $role: String!
        $invitedByUid: String
      ) @transaction {
        invitation_update(id: $id, data: { status: "accepted" })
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
        userProfile_update(
          key: { uid: $uid }
          data: { activeOrganizationId: $orgId, updatedAt_expr: "request.time" }
        )
      }`,
      {
        id: invitationId,
        orgId,
        uid: caller.uid,
        role: inv.role,
        invitedByUid: inv.invitedByUid ?? null,
      },
    );
  }

  await logActivity(orgId, {
    action: "member.joined",
    entityType: "member",
    entityId: caller.uid,
    actorUid: caller.uid,
    summary: `${displayName} joined as ${inv.role}`,
  });
  return { organizationId: orgId };
});

export const declineInvitation = onCall(async (request) => {
  const caller = requireAuth(request, { verifiedEmail: true });
  const data = args(request);
  const orgId = requireId(data, "organizationId");
  const invitationId = requireId(data, "invitationId");

  const res = await gqlRead<{
    invitation?: { id: string; organizationId: string; email: string; status: string } | null;
  }>(
    `query GetDeclineInvite($id: UUID!) {
      invitation(id: $id) { id organizationId email status }
    }`,
    { id: invitationId },
  );
  const inv = res.invitation;
  if (!inv || inv.organizationId !== orgId || inv.email.toLowerCase() !== caller.email) {
    throw new HttpsError("not-found", "Invitation not found.");
  }
  if (inv.status !== "pending") throw new HttpsError("failed-precondition", "Invitation is no longer pending.");

  await gqlWrite(
    `mutation DeclineInvite($id: UUID!) {
      invitation_update(id: $id, data: { status: "declined" })
    }`,
    { id: invitationId },
  );
  return { ok: true };
});

async function loadManageable(orgId: string, callerUid: string, targetUid: string) {
  if (callerUid === targetUid) throw new HttpsError("failed-precondition", "You cannot change your own membership.");
  const actor = await requirePermission(orgId, callerUid, "members.manage");
  const res = await gqlRead<{
    organizationMember?: {
      userUid: string;
      role: string;
      status: string;
      user?: { name: string; email: string } | null;
    } | null;
  }>(
    `query TargetMember($orgId: UUID!, $uid: String!) {
      organizationMember(key: { organizationId: $orgId, userUid: $uid }) {
        userUid
        role
        status
        user { name email }
      }
    }`,
    { orgId, uid: targetUid },
  );
  const target = res.organizationMember;
  if (!target) throw new HttpsError("not-found", "Member not found.");
  if (!canManageMember(actor.role, target.role)) {
    throw new HttpsError("permission-denied", "You can only manage members whose role is below yours.");
  }
  return {
    actor,
    target: {
      userUid: target.userUid,
      role: target.role,
      status: target.status,
      name: target.user?.name ?? "",
      email: target.user?.email ?? "",
    },
  };
}

export const updateMemberRole = onCall(async (request) => {
  const caller = requireAuth(request);
  const data = args(request);
  const orgId = requireId(data, "organizationId");
  const userId = requireId(data, "userId");
  const role = requireString(data, "role", { max: 20 });

  const { actor, target } = await loadManageable(orgId, caller.uid, userId);
  if (!isRole(role) || !canAssignRole(actor.role, role)) {
    throw new HttpsError("permission-denied", "You cannot assign that role.");
  }
  const org = await getOrg(orgId);
  const roleOverrides = roleRowsToOverrideMap(org?.organizationRolePermissions_on_organization ?? []);
  const permissions = effectivePermissions(role, roleOverrides);

  await gqlWrite(
    `mutation UpdateRole($orgId: UUID!, $uid: String!, $role: String!) {
      organizationMember_update(
        key: { organizationId: $orgId, userUid: $uid }
        data: { role: $role, updatedAt_expr: "request.time" }
      )
    }`,
    { orgId, uid: userId, role },
  );
  await syncMemberPermissionRows(orgId, userId, permissions);

  await logActivity(orgId, {
    action: "member.role_changed",
    entityType: "member",
    entityId: userId,
    actorUid: caller.uid,
    summary: `${actor.name || "A member"} changed ${target.name || target.email}'s role to ${role}`,
  });
  return { ok: true };
});

export const setMemberStatus = onCall(async (request) => {
  const caller = requireAuth(request);
  const data = args(request);
  const orgId = requireId(data, "organizationId");
  const userId = requireId(data, "userId");
  const status = requireString(data, "status", { max: 10 });
  if (status !== "active" && status !== "inactive") {
    throw new HttpsError("invalid-argument", "status must be active or inactive.");
  }
  const { actor, target } = await loadManageable(orgId, caller.uid, userId);

  await gqlWrite(
    `mutation SetMemberStatus($orgId: UUID!, $uid: String!, $status: String!) {
      organizationMember_update(
        key: { organizationId: $orgId, userUid: $uid }
        data: { status: $status, updatedAt_expr: "request.time" }
      )
    }`,
    { orgId, uid: userId, status },
  );

  await logActivity(orgId, {
    action: status === "active" ? "member.activated" : "member.deactivated",
    entityType: "member",
    entityId: userId,
    actorUid: caller.uid,
    summary: `${actor.name || "A member"} ${status === "active" ? "activated" : "deactivated"} ${target.name || target.email}`,
  });
  return { ok: true };
});

/** Removes a member and unassigns them from leads and projects. */
export const removeMember = onCall(async (request) => {
  const caller = requireAuth(request);
  const data = args(request);
  const orgId = requireId(data, "organizationId");
  const userId = requireId(data, "userId");
  const { actor, target } = await loadManageable(orgId, caller.uid, userId);

  await gqlWrite(
    `mutation RemoveMemberTx($orgId: UUID!, $uid: String!, $callerUid: String!) @transaction {
      projectMember_deleteMany(where: { organizationId: { eq: $orgId }, userUid: { eq: $uid } })
      lead_updateMany(
        where: { organizationId: { eq: $orgId }, assignedToUid: { eq: $uid } }
        data: { assignedToUid: null, updatedByUid: $callerUid, updatedAt_expr: "request.time" }
      )
      organizationMemberPermission_deleteMany(
        where: { organizationId: { eq: $orgId }, userUid: { eq: $uid } }
      )
      organizationMember_delete(key: { organizationId: $orgId, userUid: $uid })
    }`,
    {
      orgId,
      uid: userId,
      callerUid: caller.uid,
    },
  );

  await logActivity(orgId, {
    action: "member.removed",
    entityType: "member",
    entityId: userId,
    actorUid: caller.uid,
    summary: `${actor.name || "A member"} removed ${target.name || target.email}`,
  });
  return { ok: true };
});

export const updateRolePermissions = onCall(async (request) => {
  const caller = requireAuth(request);
  const data = args(request);
  const orgId = requireId(data, "organizationId");
  const role = requireString(data, "role", { max: 20 });
  const actor = await requirePermission(orgId, caller.uid, "roles.manage");
  if (!isRole(role) || !canAssignRole(actor.role, role)) {
    throw new HttpsError("permission-denied", "You cannot configure that role.");
  }

  const org = await getOrg(orgId);
  if (!org) throw new HttpsError("not-found", "Organization not found.");
  const permissions = sanitizePermissions(data.permissions);
  const permSet = new Set(permissions);

  const membersRes = await gqlRead<{ organizationMembers: Array<{ userUid: string }> }>(
    `query RoleMembers($orgId: UUID!, $role: String!) {
      organizationMembers(where: { organizationId: { eq: $orgId }, role: { eq: $role } }) {
        userUid
      }
    }`,
    { orgId, role },
  );

  const roleRows = ALL_PERMISSIONS.map((permission) => ({
    organizationId: orgId,
    role,
    permission,
    allowed: permSet.has(permission),
    updatedByUid: caller.uid,
  }));

  await gqlWrite(
    `mutation UpdateRoleMatrixTx(
      $orgId: UUID!
      $role: String!
      $roleRows: [OrganizationRolePermission_Data!]!
      $updatedByUid: String!
    ) @transaction {
      organizationRolePermission_deleteMany(
        where: { organizationId: { eq: $orgId }, role: { eq: $role } }
      )
      organizationRolePermission_insertMany(data: $roleRows)
      organization_update(
        id: $orgId
        data: { updatedByUid: $updatedByUid, updatedAt_expr: "request.time" }
      )
    }`,
    {
      orgId,
      role,
      roleRows,
      updatedByUid: caller.uid,
    },
  );

  const memberUids = (membersRes.organizationMembers ?? []).map((m) => m.userUid);
  for (const uid of memberUids) {
    await syncMemberPermissionRows(orgId, uid, permissions);
  }

  await logActivity(orgId, {
    action: "role.permissions_changed",
    entityType: "organization",
    entityId: orgId,
    actorUid: caller.uid,
    summary: `${actor.name || "A member"} updated permissions for the ${role} role`,
  });
  return { ok: true, updatedMembers: memberUids.length };
});
