import { onCall, HttpsError } from "firebase-functions/v2/https";
import { randomBytes, randomUUID } from "node:crypto";
import { requireAuth } from "./lib/auth";
import { logActivity } from "./lib/activity";
import { DEFAULT_USAGE_LIMITS, MAX_ORGS_PER_USER } from "./lib/config";
import { ensureUserProfile, gqlRead, gqlWrite } from "./lib/dataconnect";
import { ALL_PERMISSIONS } from "./lib/permissions";
import { requireString, slugify } from "./lib/util";

export const createOrganization = onCall(async (request) => {
  const caller = requireAuth(request, { verifiedEmail: true });
  const data = (request.data ?? {}) as Record<string, unknown>;
  const name = requireString(data, "name", { max: 100 });
  const industry = requireString(data, "industry", { max: 100, optional: true });
  const website = requireString(data, "website", { max: 200, optional: true });
  const phone = requireString(data, "phone", { max: 30, optional: true });
  const address = requireString(data, "address", { max: 300, optional: true });
  const description = requireString(data, "description", { max: 1000, optional: true });

  const owned = await gqlRead<{ organizations: Array<{ id: string }> }>(
    `query OwnedOrgs($ownerUid: String!) {
      organizations(where: { ownerUid: { eq: $ownerUid } }) { id }
    }`,
    { ownerUid: caller.uid },
  );
  if ((owned.organizations?.length ?? 0) >= MAX_ORGS_PER_USER) {
    throw new HttpsError("resource-exhausted", `You can own at most ${MAX_ORGS_PER_USER} organizations.`);
  }

  await ensureUserProfile(caller.uid, { email: caller.email, name: caller.name });
  const profile = await gqlRead<{ userProfile?: { name?: string } | null }>(
    `query ProfileName($uid: String!) { userProfile(key: { uid: $uid }) { name } }`,
    { uid: caller.uid },
  );
  const displayName = profile.userProfile?.name || caller.name;

  const organizationId = randomUUID();
  const slug = `${slugify(name)}-${randomBytes(3).toString("hex")}`;
  const memberPerms = ALL_PERMISSIONS.map((permission) => ({
    organizationId,
    userUid: caller.uid,
    permission,
    allowed: true,
  }));

  await gqlWrite(
    `mutation CreateOrgTx(
      $orgId: UUID!
      $name: String!
      $slug: String!
      $ownerUid: String!
      $industry: String!
      $website: String!
      $phone: String!
      $address: String!
      $description: String!
      $maxMembers: Int!
      $maxLeads: Int!
      $memberPerms: [OrganizationMemberPermission_Data!]!
    ) @transaction {
      organization_insert(
        data: {
          id: $orgId
          name: $name
          slug: $slug
          ownerUid: $ownerUid
          plan: "free"
          status: "active"
          industry: $industry
          website: $website
          phone: $phone
          address: $address
          description: $description
          maxMembers: $maxMembers
          maxLeads: $maxLeads
          updatedByUid: $ownerUid
        }
      )
      organizationMember_upsert(
        data: {
          organizationId: $orgId
          userUid: $ownerUid
          role: "owner"
          status: "active"
        }
      )
      organizationMemberPermission_insertMany(data: $memberPerms)
      userProfile_update(
        key: { uid: $ownerUid }
        data: { activeOrganizationId: $orgId, updatedAt_expr: "request.time" }
      )
    }`,
    {
      orgId: organizationId,
      name,
      slug,
      ownerUid: caller.uid,
      industry,
      website,
      phone,
      address,
      description,
      maxMembers: DEFAULT_USAGE_LIMITS.maxMembers,
      maxLeads: DEFAULT_USAGE_LIMITS.maxLeads,
      memberPerms,
    },
  );

  await logActivity(organizationId, {
    action: "organization.created",
    entityType: "organization",
    entityId: organizationId,
    actorUid: caller.uid,
    summary: `${displayName} created the organization`,
  });

  return { organizationId };
});
