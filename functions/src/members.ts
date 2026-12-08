import { onCall, HttpsError } from "firebase-functions/v2/https";
import { db, FieldValue, Timestamp } from "./lib/firebase";
import { memberRef, requireAuth, requirePermission } from "./lib/auth";
import { invitationIdFor, normalizeEmail, requireId, requireString } from "./lib/util";
import { canAssignRole, canManageMember, effectivePermissions, isRole, sanitizePermissions } from "./lib/permissions";
import { DEFAULT_USAGE_LIMITS, INVITATION_TTL_DAYS } from "./lib/config";
import { activityData, activityRef, logActivity } from "./lib/activity";

function orgRef(orgId: string) {
  return db.collection("organizations").doc(orgId);
}

function membershipRef(uid: string, orgId: string) {
  return db.collection("users").doc(uid).collection("memberships").doc(orgId);
}

function args(request: { data: unknown }): Record<string, unknown> {
  return (request.data ?? {}) as Record<string, unknown>;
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

  const org = await orgRef(orgId).get();
  if (!org.exists) throw new HttpsError("not-found", "Organization not found.");
  const existing = await orgRef(orgId).collection("members").where("email", "==", email).limit(1).get();
  if (!existing.empty) throw new HttpsError("already-exists", "That person is already a member.");

  const maxMembers = (org.get("usageLimits.maxMembers") as number | undefined) ?? DEFAULT_USAGE_LIMITS.maxMembers;
  const pending = await orgRef(orgId).collection("invitations").where("status", "==", "pending").count().get();
  const memberCount = (org.get("memberCount") as number | undefined) ?? 0;
  if (memberCount + pending.data().count >= maxMembers) {
    throw new HttpsError("resource-exhausted", `Member limit reached (${maxMembers}).`);
  }

  const invitationId = invitationIdFor(email);
  const expiresAt = Timestamp.fromMillis(Date.now() + INVITATION_TTL_DAYS * 24 * 60 * 60 * 1000);
  const batch = db.batch();
  batch.set(orgRef(orgId).collection("invitations").doc(invitationId), {
    organizationId: orgId,
    organizationName: org.get("name"),
    email,
    role,
    status: "pending",
    invitedBy: caller.uid,
    invitedByName: actor.name ?? caller.name,
    createdAt: FieldValue.serverTimestamp(),
    expiresAt,
  });
  batch.set(
    activityRef(orgId),
    activityData(orgId, {
      action: "invitation.created",
      entityType: "invitation",
      entityId: invitationId,
      actorId: caller.uid,
      actorName: actor.name ?? caller.name,
      summary: `${actor.name ?? caller.name} invited ${email} as ${role}`,
    }),
  );
  await batch.commit();
  // NOTE: email delivery is not wired yet (needs an email provider, e.g. the
  // "Trigger Email" extension). The invitee sees the invitation in the app.
  return { invitationId };
});

export const revokeInvitation = onCall(async (request) => {
  const caller = requireAuth(request);
  const data = args(request);
  const orgId = requireId(data, "organizationId");
  const invitationId = requireId(data, "invitationId");
  const actor = await requirePermission(orgId, caller.uid, "members.invite");
  const ref = orgRef(orgId).collection("invitations").doc(invitationId);
  const snap = await ref.get();
  if (!snap.exists) throw new HttpsError("not-found", "Invitation not found.");
  if (snap.get("status") !== "pending") throw new HttpsError("failed-precondition", "Invitation is no longer pending.");
  await ref.update({ status: "revoked", revokedBy: caller.uid, revokedAt: FieldValue.serverTimestamp() });
  await logActivity(orgId, {
    action: "invitation.revoked",
    entityType: "invitation",
    entityId: invitationId,
    actorId: caller.uid,
    actorName: actor.name,
    summary: `${actor.name ?? "A member"} revoked the invitation for ${snap.get("email")}`,
  });
  return { ok: true };
});

/** Accept an invitation addressed to the caller's verified email. */
export const acceptInvitation = onCall(async (request) => {
  const caller = requireAuth(request, { verifiedEmail: true });
  const data = args(request);
  const orgId = requireId(data, "organizationId");
  const invitationId = requireId(data, "invitationId");
  const invRef = orgRef(orgId).collection("invitations").doc(invitationId);
  const userSnap = await db.collection("users").doc(caller.uid).get();
  const displayName = (userSnap.get("name") as string | undefined) || caller.name;

  await db.runTransaction(async (tx) => {
    const [inv, org, existing] = await Promise.all([
      tx.get(invRef),
      tx.get(orgRef(orgId)),
      tx.get(memberRef(orgId, caller.uid)),
    ]);
    if (!inv.exists || !org.exists) throw new HttpsError("not-found", "Invitation not found.");
    if (inv.get("email") !== caller.email) throw new HttpsError("permission-denied", "This invitation is for a different email.");
    if (inv.get("status") !== "pending") throw new HttpsError("failed-precondition", "This invitation is no longer valid.");
    const expiresAt = inv.get("expiresAt") as Timestamp | undefined;
    if (expiresAt && expiresAt.toMillis() < Date.now()) throw new HttpsError("failed-precondition", "This invitation has expired.");
    if (existing.exists) throw new HttpsError("already-exists", "You are already a member of this organization.");

    const role = String(inv.get("role"));
    const now = FieldValue.serverTimestamp();
    tx.set(memberRef(orgId, caller.uid), {
      userId: caller.uid,
      name: displayName,
      email: caller.email,
      role,
      permissions: effectivePermissions(role, org.get("rolePermissions")),
      status: "active",
      invitedBy: inv.get("invitedBy") ?? null,
      joinedAt: now,
      updatedAt: now,
    });
    tx.set(membershipRef(caller.uid, orgId), {
      organizationId: orgId,
      organizationName: org.get("name"),
      role,
      status: "active",
      joinedAt: now,
    });
    tx.update(invRef, { status: "accepted", acceptedBy: caller.uid, acceptedAt: now });
    tx.update(orgRef(orgId), { memberCount: FieldValue.increment(1) });
    tx.set(
      activityRef(orgId),
      activityData(orgId, {
        action: "member.joined",
        entityType: "member",
        entityId: caller.uid,
        actorId: caller.uid,
        actorName: displayName,
        summary: `${displayName} joined as ${role}`,
      }),
    );
  });
  return { organizationId: orgId };
});

export const declineInvitation = onCall(async (request) => {
  const caller = requireAuth(request, { verifiedEmail: true });
  const data = args(request);
  const orgId = requireId(data, "organizationId");
  const invitationId = requireId(data, "invitationId");
  const ref = orgRef(orgId).collection("invitations").doc(invitationId);
  const snap = await ref.get();
  if (!snap.exists || snap.get("email") !== caller.email) throw new HttpsError("not-found", "Invitation not found.");
  if (snap.get("status") !== "pending") throw new HttpsError("failed-precondition", "Invitation is no longer pending.");
  await ref.update({ status: "declined", declinedAt: FieldValue.serverTimestamp() });
  return { ok: true };
});

/** Shared guard for role / status / removal changes. */
async function loadManageable(orgId: string, callerUid: string, targetUid: string) {
  if (callerUid === targetUid) throw new HttpsError("failed-precondition", "You cannot change your own membership.");
  const actor = await requirePermission(orgId, callerUid, "members.manage");
  const targetSnap = await memberRef(orgId, targetUid).get();
  if (!targetSnap.exists) throw new HttpsError("not-found", "Member not found.");
  const targetRole = String(targetSnap.get("role"));
  if (!canManageMember(actor.role, targetRole)) {
    throw new HttpsError("permission-denied", "You can only manage members whose role is below yours.");
  }
  return { actor, targetSnap, targetRole };
}

export const updateMemberRole = onCall(async (request) => {
  const caller = requireAuth(request);
  const data = args(request);
  const orgId = requireId(data, "organizationId");
  const userId = requireId(data, "userId");
  const role = requireString(data, "role", { max: 20 });
  const { actor, targetSnap } = await loadManageable(orgId, caller.uid, userId);
  if (!isRole(role) || !canAssignRole(actor.role, role)) {
    throw new HttpsError("permission-denied", "You cannot assign that role.");
  }
  const org = await orgRef(orgId).get();
  const batch = db.batch();
  batch.update(targetSnap.ref, {
    role,
    permissions: effectivePermissions(role, org.get("rolePermissions")),
    updatedAt: FieldValue.serverTimestamp(),
  });
  batch.set(membershipRef(userId, orgId), { role }, { merge: true });
  batch.set(
    activityRef(orgId),
    activityData(orgId, {
      action: "member.role_changed",
      entityType: "member",
      entityId: userId,
      actorId: caller.uid,
      actorName: actor.name,
      summary: `${actor.name ?? "A member"} changed ${targetSnap.get("name") || targetSnap.get("email")}'s role to ${role}`,
    }),
  );
  await batch.commit();
  return { ok: true };
});

export const setMemberStatus = onCall(async (request) => {
  const caller = requireAuth(request);
  const data = args(request);
  const orgId = requireId(data, "organizationId");
  const userId = requireId(data, "userId");
  const status = requireString(data, "status", { max: 10 });
  if (status !== "active" && status !== "inactive") throw new HttpsError("invalid-argument", "status must be active or inactive.");
  const { actor, targetSnap } = await loadManageable(orgId, caller.uid, userId);
  const batch = db.batch();
  batch.update(targetSnap.ref, { status, updatedAt: FieldValue.serverTimestamp() });
  batch.set(membershipRef(userId, orgId), { status }, { merge: true });
  batch.set(
    activityRef(orgId),
    activityData(orgId, {
      action: status === "active" ? "member.activated" : "member.deactivated",
      entityType: "member",
      entityId: userId,
      actorId: caller.uid,
      actorName: actor.name,
      summary: `${actor.name ?? "A member"} ${status === "active" ? "activated" : "deactivated"} ${targetSnap.get("name") || targetSnap.get("email")}`,
    }),
  );
  await batch.commit();
  return { ok: true };
});

/** Removes a member and unassigns them from leads and projects. */
export const removeMember = onCall(async (request) => {
  const caller = requireAuth(request);
  const data = args(request);
  const orgId = requireId(data, "organizationId");
  const userId = requireId(data, "userId");
  const { actor, targetSnap } = await loadManageable(orgId, caller.uid, userId);

  const [leads, projects] = await Promise.all([
    orgRef(orgId).collection("leads").where("assignedTo", "==", userId).get(),
    db.collectionGroup("projects").where("organizationId", "==", orgId).where("assignedTeam", "array-contains", userId).get(),
  ]);
  const writer = db.bulkWriter();
  for (const l of leads.docs) writer.update(l.ref, { assignedTo: null, assignedToName: null, updatedAt: FieldValue.serverTimestamp(), updatedBy: caller.uid });
  for (const p of projects.docs) writer.update(p.ref, { assignedTeam: FieldValue.arrayRemove(userId), updatedAt: FieldValue.serverTimestamp(), updatedBy: caller.uid });
  writer.delete(targetSnap.ref);
  writer.delete(membershipRef(userId, orgId));
  writer.update(orgRef(orgId), { memberCount: FieldValue.increment(-1) });
  await writer.close();
  await logActivity(orgId, {
    action: "member.removed",
    entityType: "member",
    entityId: userId,
    actorId: caller.uid,
    actorName: actor.name,
    summary: `${actor.name ?? "A member"} removed ${targetSnap.get("name") || targetSnap.get("email")}`,
  });
  return { ok: true };
});

/**
 * Configures a role's permission set for the organisation and recomputes the
 * permissions of every member holding that role.
 */
export const updateRolePermissions = onCall(async (request) => {
  const caller = requireAuth(request);
  const data = args(request);
  const orgId = requireId(data, "organizationId");
  const role = requireString(data, "role", { max: 20 });
  const actor = await requirePermission(orgId, caller.uid, "roles.manage");
  if (!isRole(role) || !canAssignRole(actor.role, role)) {
    throw new HttpsError("permission-denied", "You cannot configure that role.");
  }
  const permissions = sanitizePermissions(data.permissions);
  await orgRef(orgId).update({
    [`rolePermissions.${role}`]: permissions,
    updatedAt: FieldValue.serverTimestamp(),
    updatedBy: caller.uid,
  });
  const members = await orgRef(orgId).collection("members").where("role", "==", role).get();
  const writer = db.bulkWriter();
  for (const m of members.docs) writer.update(m.ref, { permissions, updatedAt: FieldValue.serverTimestamp() });
  await writer.close();
  await logActivity(orgId, {
    action: "role.permissions_changed",
    entityType: "organization",
    entityId: orgId,
    actorId: caller.uid,
    actorName: actor.name,
    summary: `${actor.name ?? "A member"} updated permissions for the ${role} role`,
  });
  return { ok: true, updatedMembers: members.size };
});

