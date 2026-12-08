import { onCall, HttpsError } from "firebase-functions/v2/https";
import { db, FieldValue } from "./lib/firebase";
import { requireAuth } from "./lib/auth";
import { requireString, slugify } from "./lib/util";
import { ALL_PERMISSIONS, defaultRolePermissions } from "./lib/permissions";
import { DEFAULT_USAGE_LIMITS, MAX_ORGS_PER_USER } from "./lib/config";
import { activityData, activityRef } from "./lib/activity";
import { randomBytes } from "node:crypto";

/**
 * Creates an organisation with the caller as owner. Writes the organisation,
 * the owner's member document and the caller's membership mirror atomically.
 */
export const createOrganization = onCall(async (request) => {
  const caller = requireAuth(request, { verifiedEmail: true });
  const data = (request.data ?? {}) as Record<string, unknown>;
  const name = requireString(data, "name", { max: 100 });
  const profile = {
    industry: requireString(data, "industry", { max: 100, optional: true }),
    website: requireString(data, "website", { max: 200, optional: true }),
    phone: requireString(data, "phone", { max: 30, optional: true }),
    address: requireString(data, "address", { max: 300, optional: true }),
    description: requireString(data, "description", { max: 1000, optional: true }),
  };

  const owned = await db.collection("organizations").where("ownerId", "==", caller.uid).count().get();
  if (owned.data().count >= MAX_ORGS_PER_USER) {
    throw new HttpsError("resource-exhausted", `You can own at most ${MAX_ORGS_PER_USER} organizations.`);
  }

  const userSnap = await db.collection("users").doc(caller.uid).get();
  const displayName = (userSnap.get("name") as string | undefined) || caller.name;

  const orgRef = db.collection("organizations").doc();
  const slug = `${slugify(name)}-${randomBytes(3).toString("hex")}`;
  const now = FieldValue.serverTimestamp();
  const batch = db.batch();
  batch.set(orgRef, {
    name,
    slug,
    ownerId: caller.uid,
    logoUrl: null,
    plan: "free",
    status: "active",
    settings: {},
    usageLimits: DEFAULT_USAGE_LIMITS,
    rolePermissions: defaultRolePermissions(),
    memberCount: 1,
    ...profile,
    createdAt: now,
    updatedAt: now,
    updatedBy: caller.uid,
  });
  batch.set(orgRef.collection("members").doc(caller.uid), {
    userId: caller.uid,
    name: displayName,
    email: caller.email,
    role: "owner",
    permissions: [...ALL_PERMISSIONS],
    status: "active",
    invitedBy: null,
    joinedAt: now,
    updatedAt: now,
  });
  batch.set(db.collection("users").doc(caller.uid).collection("memberships").doc(orgRef.id), {
    organizationId: orgRef.id,
    organizationName: name,
    role: "owner",
    status: "active",
    joinedAt: now,
  });
  batch.set(
    activityRef(orgRef.id),
    activityData(orgRef.id, {
      action: "organization.created",
      entityType: "organization",
      entityId: orgRef.id,
      actorId: caller.uid,
      actorName: displayName,
      summary: `${displayName} created the organization`,
    }),
  );
  await batch.commit();
  return { organizationId: orgRef.id };
});

/**
 * Keeps the organisation name denormalised on membership mirrors and
 * invitations in sync when the profile is edited (directly, via rules).
 */
export async function propagateOrganizationName(orgId: string, name: string): Promise<void> {
  const members = await db.collection("organizations").doc(orgId).collection("members").get();
  const writer = db.bulkWriter();
  for (const m of members.docs) {
    writer.set(db.collection("users").doc(m.id).collection("memberships").doc(orgId), { organizationName: name }, { merge: true });
  }
  const invites = await db.collection("organizations").doc(orgId).collection("invitations").where("status", "==", "pending").get();
  for (const inv of invites.docs) writer.update(inv.ref, { organizationName: name });
  await writer.close();
}
