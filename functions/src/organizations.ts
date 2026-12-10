import { onCall, HttpsError } from "firebase-functions/v2/https";
import { randomBytes } from "node:crypto";
import { requireAuth } from "./lib/auth";
import { logActivity } from "./lib/activity";
import { DEFAULT_USAGE_LIMITS, MAX_ORGS_PER_USER } from "./lib/config";
import { ensureUserProfile, gqlRead, gqlWrite } from "./lib/dataconnect";
import { ALL_PERMISSIONS, defaultRolePermissions } from "./lib/permissions";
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
    `query OwnedOrgs($ownerId: String!) {
      organizations(where: { ownerId: { eq: $ownerId } }) { id }
    }`,
    { ownerId: caller.uid },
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

  const slug = `${slugify(name)}-${randomBytes(3).toString("hex")}`;
  const created = await gqlWrite<{ organization_insert: { id: string } }>(
    `mutation CreateOrg(
      $name: String!
      $slug: String!
      $ownerId: String!
      $industry: String!
      $website: String!
      $phone: String!
      $address: String!
      $description: String!
      $maxMembers: Int!
      $maxLeads: Int!
      $rolePermissionsJson: String!
      $updatedBy: String!
    ) {
      organization_insert(
        data: {
          name: $name
          slug: $slug
          ownerId: $ownerId
          plan: "free"
          status: "active"
          industry: $industry
          website: $website
          phone: $phone
          address: $address
          description: $description
          maxMembers: $maxMembers
          maxLeads: $maxLeads
          memberCount: 1
          rolePermissionsJson: $rolePermissionsJson
          updatedBy: $updatedBy
        }
      )
    }`,
    {
      name,
      slug,
      ownerId: caller.uid,
      industry,
      website,
      phone,
      address,
      description,
      maxMembers: DEFAULT_USAGE_LIMITS.maxMembers,
      maxLeads: DEFAULT_USAGE_LIMITS.maxLeads,
      rolePermissionsJson: JSON.stringify(defaultRolePermissions()),
      updatedBy: caller.uid,
    },
  );
  const organizationId = created.organization_insert.id;

  await gqlWrite(
    `mutation AddOwnerMember(
      $organizationId: UUID!
      $activeOrgId: String!
      $userUid: String!
      $name: String!
      $email: String!
      $permissionsJson: String!
    ) {
      organizationMember_upsert(
        data: {
          organizationId: $organizationId
          userUid: $userUid
          name: $name
          email: $email
          role: "owner"
          permissionsJson: $permissionsJson
          status: "active"
          invitedBy: null
        }
      )
      userProfile_update(
        key: { uid: $userUid }
        data: { activeOrganizationId: $activeOrgId }
      )
    }`,
    {
      organizationId,
      activeOrgId: organizationId,
      userUid: caller.uid,
      name: displayName,
      email: caller.email ?? "",
      permissionsJson: JSON.stringify([...ALL_PERMISSIONS]),
    },
  );

  await logActivity(organizationId, {
    action: "organization.created",
    entityType: "organization",
    entityId: organizationId,
    actorId: caller.uid,
    actorName: displayName,
    summary: `${displayName} created the organization`,
  });

  return { organizationId };
});

export async function propagateOrganizationName(orgId: string, name: string): Promise<void> {
  await gqlWrite(
    `mutation SyncInviteOrgName($orgId: UUID!, $name: String!) {
      invitation_updateMany(
        where: { organizationId: { eq: $orgId }, status: { eq: "pending" } }
        data: { organizationName: $name }
      )
    }`,
    { orgId, name },
  );
}
