import { onCall, HttpsError } from "firebase-functions/v2/https";
import { logActivity } from "./lib/activity";
import { requireAuth, requirePermission } from "./lib/auth";
import { DEFAULT_USAGE_LIMITS, INVITATION_TTL_DAYS } from "./lib/config";
import { ensureUserProfile, gqlRead, gqlWrite } from "./lib/dataconnect";
import { canAssignRole, canManageMember, effectivePermissions, isRole, sanitizePermissions } from "./lib/permissions";
import { invitationIdFor, normalizeEmail, requireId, requireString } from "./lib/util";

function args(request: { data: unknown }): Record<string, unknown> {
  return (request.data ?? {}) as Record<string, unknown>;
}

function parseJsonRecord(raw: string | undefined): Record<string, unknown> {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

async function getOrg(orgId: string) {
  const res = await gqlRead<{
    organization?: {
      id: string;
      name: string;
      maxMembers: number;
      memberCount: number;
      rolePermissionsJson: string;
    } | null;
  }>(
    `query GetOrgForMemberOp($orgId: UUID!) {
      organization(id: $orgId) {
        id
        name
        maxMembers
        memberCount
        rolePermissionsJson
      }
    }`,
    { orgId },
  );
  return res.organization ?? null;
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

  const existing = await gqlRead<{
    organizationMembers: Array<{ userUid: string }>;
    invitations: Array<{ id: string }>;
  }>(
    `query CheckExistingInvite($orgId: UUID!, $email: String!) {
      organizationMembers(where: { organizationId: { eq: $orgId }, email: { eq: $email } }) {
        userUid
      }
      invitations(where: { organizationId: { eq: $orgId }, status: { eq: "pending" } }) {
        id
      }
    }`,
    { orgId, email },
  );

  if ((existing.organizationMembers?.length ?? 0) > 0) {
    throw new HttpsError("already-exists", "That person is already a member.");
  }

  const maxMembers = org.maxMembers ?? DEFAULT_USAGE_LIMITS.maxMembers;
  if (org.memberCount + (existing.invitations?.length ?? 0) >= maxMembers) {
    throw new HttpsError("resource-exhausted", `Member limit reached (${maxMembers}).`);
  }

  const invitationId = invitationIdFor(email);
  const expiresAt = new Date(Date.now() + INVITATION_TTL_DAYS * 24 * 60 * 60 * 1000).toISOString();

  await gqlWrite(
    `mutation UpsertInvite(
      $id: String!
      $organizationId: UUID!
      $organizationName: String!
      $email: String!
      $role: String!
      $invitedBy: String!
      $invitedByName: String!
      $expiresAt: Timestamp!
    ) {
      invitation_upsert(
        data: {
          id: $id
          organizationId: $organizationId
          organizationName: $organizationName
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
      organizationId: orgId,
      organizationName: org.name,
      email,
      role,
      invitedBy: caller.uid,
      invitedByName: actor.name ?? caller.name,
      expiresAt,
    },
  );

  await logActivity(orgId, {
    action: "invitation.created",
    entityType: "invitation",
    entityId: invitationId,
    actorId: caller.uid,
    actorName: actor.name ?? caller.name,
    summary: `${actor.name ?? caller.name} invited ${email} as ${role}`,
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
    `query GetInvite($id: String!) {
      invitation(id: $id) { id organizationId email status }
    }`,
    { id: invitationId },
  );
  const inv = res.invitation;
  if (!inv || inv.organizationId !== orgId) throw new HttpsError("not-found", "Invitation not found.");
  if (inv.status !== "pending") throw new HttpsError("failed-precondition", "Invitation is no longer pending.");

  await gqlWrite(
    `mutation RevokeInvite($id: String!) {
      invitation_update(id: $id, data: { status: "revoked" })
    }`,
    { id: invitationId },
  );

  await logActivity(orgId, {
    action: "invitation.revoked",
    entityType: "invitation",
    entityId: invitationId,
    actorId: caller.uid,
    actorName: actor.name,
    summary: `${actor.name ?? "A member"} revoked the invitation for ${inv.email}`,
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
      invitedBy: string;
    } | null;
    organization?: { id: string; memberCount: number; rolePermissionsJson: string } | null;
    organizationMember?: { userUid: string } | null;
    userProfile?: { name: string } | null;
  }>(
    `query LoadAcceptInvite($id: String!, $orgId: UUID!, $uid: String!) {
      invitation(id: $id) { id organizationId email role status expiresAt invitedBy }
      organization(id: $orgId) { id memberCount rolePermissionsJson }
      organizationMember(key: { organizationId: $orgId, userUid: $uid }) { userUid }
      userProfile(key: { uid: $uid }) { name }
    }`,
    { id: invitationId, orgId, uid: caller.uid },
  );

  const inv = res.invitation;
  const org = res.organization;
  if (!inv || !org || inv.organizationId !== orgId) throw new HttpsError("not-found", "Invitation not found.");
  if (inv.email !== caller.email) throw new HttpsError("permission-denied", "This invitation is for a different email.");
  if (inv.status !== "pending") throw new HttpsError("failed-precondition", "This invitation is no longer valid.");
  if (inv.expiresAt && new Date(inv.expiresAt).getTime() < Date.now()) {
    throw new HttpsError("failed-precondition", "This invitation has expired.");
  }
  if (res.organizationMember) throw new HttpsError("already-exists", "You are already a member of this organization.");

  await ensureUserProfile(caller.uid, { email: caller.email, name: caller.name });
  const displayName = res.userProfile?.name || caller.name;
  const permissions = effectivePermissions(inv.role, parseJsonRecord(org.rolePermissionsJson));

  await gqlWrite(
    `mutation AcceptInvite(
      $id: String!
      $orgId: UUID!
      $activeOrgId: String!
      $uid: String!
      $name: String!
      $email: String!
      $role: String!
      $permissionsJson: String!
      $invitedBy: String
      $nextCount: Int!
    ) {
      invitation_update(id: $id, data: { status: "accepted" })
      organizationMember_upsert(
        data: {
          organizationId: $orgId
          userUid: $uid
          name: $name
          email: $email
          role: $role
          permissionsJson: $permissionsJson
          status: "active"
          invitedBy: $invitedBy
        }
      )
      organization_update(id: $orgId, data: { memberCount: $nextCount })
      userProfile_update(key: { uid: $uid }, data: { activeOrganizationId: $activeOrgId })
    }`,
    {
      id: invitationId,
      orgId,
      activeOrgId: orgId,
      uid: caller.uid,
      name: displayName,
      email: caller.email ?? "",
      role: inv.role,
      permissionsJson: JSON.stringify(permissions),
      invitedBy: inv.invitedBy ?? null,
      nextCount: (org.memberCount ?? 0) + 1,
    },
  );

  await logActivity(orgId, {
    action: "member.joined",
    entityType: "member",
    entityId: caller.uid,
    actorId: caller.uid,
    actorName: displayName,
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
    `query GetDeclineInvite($id: String!) {
      invitation(id: $id) { id organizationId email status }
    }`,
    { id: invitationId },
  );
  const inv = res.invitation;
  if (!inv || inv.organizationId !== orgId || inv.email !== caller.email) {
    throw new HttpsError("not-found", "Invitation not found.");
  }
  if (inv.status !== "pending") throw new HttpsError("failed-precondition", "Invitation is no longer pending.");

  await gqlWrite(
    `mutation DeclineInvite($id: String!) {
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
    organizationMember?: { userUid: string; role: string; name: string; email: string; status: string } | null;
  }>(
    `query TargetMember($orgId: UUID!, $uid: String!) {
      organizationMember(key: { organizationId: $orgId, userUid: $uid }) {
        userUid
        role
        name
        email
        status
      }
    }`,
    { orgId, uid: targetUid },
  );
  const target = res.organizationMember;
  if (!target) throw new HttpsError("not-found", "Member not found.");
  if (!canManageMember(actor.role, target.role)) {
    throw new HttpsError("permission-denied", "You can only manage members whose role is below yours.");
  }
  return { actor, target };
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
  const permissions = effectivePermissions(role, parseJsonRecord(org?.rolePermissionsJson));

  await gqlWrite(
    `mutation UpdateRole($orgId: UUID!, $uid: String!, $role: String!, $permissionsJson: String!) {
      organizationMember_update(
        key: { organizationId: $orgId, userUid: $uid }
        data: { role: $role, permissionsJson: $permissionsJson, updatedAt_expr: "request.time" }
      )
    }`,
    { orgId, uid: userId, role, permissionsJson: JSON.stringify(permissions) },
  );

  await logActivity(orgId, {
    action: "member.role_changed",
    entityType: "member",
    entityId: userId,
    actorId: caller.uid,
    actorName: actor.name,
    summary: `${actor.name ?? "A member"} changed ${target.name || target.email}'s role to ${role}`,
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
    actorId: caller.uid,
    actorName: actor.name,
    summary: `${actor.name ?? "A member"} ${status === "active" ? "activated" : "deactivated"} ${target.name || target.email}`,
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

  const org = await getOrg(orgId);
  const projRes = await gqlRead<{ projects: Array<{ id: string; assignedTeamJson: string }> }>(
    `query OrgProjectsTeam($orgId: UUID!) {
      projects(where: { organizationId: { eq: $orgId } }) { id assignedTeamJson }
    }`,
    { orgId },
  );

  for (const p of projRes.projects ?? []) {
    try {
      const team = JSON.parse(p.assignedTeamJson) as string[];
      if (Array.isArray(team) && team.includes(userId)) {
        const nextTeam = team.filter((id) => id !== userId);
        await gqlWrite(
          `mutation UnassignProj($id: UUID!, $teamJson: String!, $uid: String!) {
            project_update(id: $id, data: { assignedTeamJson: $teamJson, updatedBy: $uid, updatedAt_expr: "request.time" })
          }`,
          { id: p.id, teamJson: JSON.stringify(nextTeam), uid: caller.uid },
        );
      }
    } catch {
      // Ignore malformed JSON
    }
  }

  await gqlWrite(
    `mutation RemoveMember($orgId: UUID!, $uid: String!, $callerUid: String!, $nextCount: Int!) {
      lead_updateMany(
        where: { organizationId: { eq: $orgId }, assignedToUid: { eq: $uid } }
        data: { assignedToUid: null, assignedToName: null, updatedBy: $callerUid, updatedAt_expr: "request.time" }
      )
      organizationMember_delete(key: { organizationId: $orgId, userUid: $uid })
      organization_update(id: $orgId, data: { memberCount: $nextCount })
    }`,
    {
      orgId,
      uid: userId,
      callerUid: caller.uid,
      nextCount: Math.max(1, (org?.memberCount ?? 1) - 1),
    },
  );

  await logActivity(orgId, {
    action: "member.removed",
    entityType: "member",
    entityId: userId,
    actorId: caller.uid,
    actorName: actor.name,
    summary: `${actor.name ?? "A member"} removed ${target.name || target.email}`,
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
  const roleMap = parseJsonRecord(org.rolePermissionsJson);
  roleMap[role] = permissions;

  const membersRes = await gqlRead<{ organizationMembers: Array<{ userUid: string }> }>(
    `query RoleMembers($orgId: UUID!, $role: String!) {
      organizationMembers(where: { organizationId: { eq: $orgId }, role: { eq: $role } }) {
        userUid
      }
    }`,
    { orgId, role },
  );

  await gqlWrite(
    `mutation UpdateRoleMatrix(
      $orgId: UUID!
      $role: String!
      $rolePermissionsJson: String!
      $permissionsJson: String!
      $updatedBy: String!
    ) {
      organization_update(
        id: $orgId
        data: { rolePermissionsJson: $rolePermissionsJson, updatedBy: $updatedBy, updatedAt_expr: "request.time" }
      )
      organizationMember_updateMany(
        where: { organizationId: { eq: $orgId }, role: { eq: $role } }
        data: { permissionsJson: $permissionsJson, updatedAt_expr: "request.time" }
      )
    }`,
    {
      orgId,
      role,
      rolePermissionsJson: JSON.stringify(roleMap),
      permissionsJson: JSON.stringify(permissions),
      updatedBy: caller.uid,
    },
  );

  await logActivity(orgId, {
    action: "role.permissions_changed",
    entityType: "organization",
    entityId: orgId,
    actorId: caller.uid,
    actorName: actor.name,
    summary: `${actor.name ?? "A member"} updated permissions for the ${role} role`,
  });
  return { ok: true, updatedMembers: membersRes.organizationMembers?.length ?? 0 };
});
