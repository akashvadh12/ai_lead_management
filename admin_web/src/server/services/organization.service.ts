import 'server-only';
import { randomBytes, randomUUID } from 'node:crypto';
import { z } from 'zod';
import { ALL_PERMISSIONS } from '../../lib/permissions.ts';
import type { AuthContext } from '../auth/context.ts';
import { requireOrgMembership, requireOrgPermission } from '../authorization/tenant.ts';
import { ensureUserProfileRow, gqlRead, gqlWrite } from '../firebase/admin.ts';
import { ApiError } from '../http/errors.ts';
import { findRecentDuplicateOrg } from '../http/validation.ts';
import { syncOrganizationArchive, syncTeamArchive } from '../storage/archive.ts';
import { recordActivity } from './activity.service.ts';
import { hydrateOrgSummary, type RawOrgRow } from './hydration.ts';

const MAX_ORGS_PER_USER = 5;

type OrganizationDetail = Awaited<ReturnType<typeof getOrganizationDetail>>;
const inFlightOrgCreates = new Map<string, Promise<OrganizationDetail>>();

export const createOrganizationSchema = z.object({
  name: z.string().trim().min(1).max(100),
  industry: z.string().trim().max(100).optional().default(''),
  website: z.string().trim().max(200).optional().default(''),
  phone: z.string().trim().max(30).optional().default(''),
  address: z.string().trim().max(300).optional().default(''),
  description: z.string().trim().max(1000).optional().default(''),
});

export const updateOrganizationSchema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  industry: z.string().trim().max(100).optional(),
  website: z.string().trim().max(200).optional(),
  phone: z.string().trim().max(30).optional(),
  address: z.string().trim().max(300).optional(),
  description: z.string().trim().max(1000).optional(),
});

function slugify(name: string): string {
  const base = name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return base || 'org';
}

export async function listMyOrganizations(ctx: AuthContext) {
  const res = await gqlRead<{
    organizationMembers: Array<{
      role: string;
      status: string;
      joinedAt: string;
      organization: RawOrgRow;
    }>;
  }>(
    `query ServerListMyOrgs($uid: String!) {
      organizationMembers(where: { userUid: { eq: $uid }, status: { eq: "active" } }) {
        role
        status
        joinedAt
        organization {
          id
          name
          slug
          plan
          status
          industry
          website
          phone
          address
          description
          ownerUid
          maxMembers
          maxLeads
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
    }`,
    { uid: ctx.uid },
  );

  return (res.organizationMembers ?? []).map((m) => ({
    ...hydrateOrgSummary(m.organization),
    myRole: m.role,
    joinedAt: m.joinedAt,
  }));
}

export async function createOrganization(
  ctx: AuthContext,
  input: z.infer<typeof createOrganizationSchema>,
): Promise<OrganizationDetail> {
  const dedupeKey = `${ctx.uid}:${input.name.trim().toLowerCase()}`;
  const inFlight = inFlightOrgCreates.get(dedupeKey);
  if (inFlight) return inFlight;

  const task = createOrganizationInternal(ctx, input).finally(() => {
    inFlightOrgCreates.delete(dedupeKey);
  });
  inFlightOrgCreates.set(dedupeKey, task);
  return task;
}

async function createOrganizationInternal(
  ctx: AuthContext,
  input: z.infer<typeof createOrganizationSchema>,
): Promise<OrganizationDetail> {
  if (ctx.emailVerified === false) {
    throw new ApiError(403, 'FORBIDDEN', 'Verify your email address before creating an organization.');
  }
  const owned = await gqlRead<{
    organizations: Array<{ id: string; name: string; createdAt: string }>;
  }>(
    `query CheckOwnedOrgs($ownerUid: String!) {
      organizations(where: { ownerUid: { eq: $ownerUid } }) {
        id
        name
        createdAt
      }
    }`,
    { ownerUid: ctx.uid },
  );
  const ownedList = owned.organizations ?? [];
  const recentDuplicate = findRecentDuplicateOrg(ownedList, input.name);
  if (recentDuplicate) {
    return getOrganizationDetail(ctx, recentDuplicate.id);
  }
  if (ownedList.length >= MAX_ORGS_PER_USER) {
    throw new ApiError(429, 'RATE_LIMITED', `You can own at most ${MAX_ORGS_PER_USER} organizations.`);
  }

  await ensureUserProfileRow(ctx.uid, { email: ctx.email, name: ctx.name });
  const organizationId = randomUUID();
  const slug = `${slugify(input.name)}-${randomBytes(3).toString('hex')}`;
  const memberPerms = ALL_PERMISSIONS.map((permission) => ({
    organizationId,
    userUid: ctx.uid,
    permission,
    allowed: true,
  }));

  await gqlWrite(
    `mutation ServerCreateOrgTx(
      $orgId: UUID!
      $name: String!
      $slug: String!
      $ownerUid: String!
      $industry: String!
      $website: String!
      $phone: String!
      $address: String!
      $description: String!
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
          maxMembers: 25
          maxLeads: 5000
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
      name: input.name,
      slug,
      ownerUid: ctx.uid,
      industry: input.industry,
      website: input.website,
      phone: input.phone,
      address: input.address,
      description: input.description,
      memberPerms,
    },
  );

  await recordActivity(organizationId, {
    action: 'organization.created',
    entityType: 'organization',
    entityId: organizationId,
    actorUid: ctx.uid,
    summary: `${ctx.name} created organization ${input.name}`,
  });

  await Promise.all([
    syncOrganizationArchive(organizationId),
    syncTeamArchive(organizationId),
  ]);

  return getOrganizationDetail(ctx, organizationId);
}

export async function getOrganizationDetail(ctx: AuthContext, organizationId: string) {
  const member = await requireOrgMembership(ctx, organizationId);
  const res = await gqlRead<{
    organization: RawOrgRow | null;
  }>(
    `query ServerGetOrg($id: UUID!) {
      organization(id: $id) {
        id
        name
        slug
        ownerUid
        logoUrl
        plan
        status
        industry
        website
        phone
        address
        description
        maxMembers
        maxLeads
        createdAt
        updatedAt
        organizationMembers_on_organization {
          userUid
        }
        organizationRolePermissions_on_organization {
          role
          permission
          allowed
        }
      }
    }`,
    { id: organizationId },
  );

  if (!res.organization) {
    throw new ApiError(404, 'NOT_FOUND', 'Organization not found.');
  }

  return {
    ...hydrateOrgSummary(res.organization),
    membership: {
      role: member.role,
      status: member.status,
      permissions: member.permissions,
    },
  };
}

export async function updateOrganization(
  ctx: AuthContext,
  organizationId: string,
  input: z.infer<typeof updateOrganizationSchema>,
) {
  await requireOrgPermission(ctx, organizationId, 'organization.manage');
  const vars: Record<string, unknown> = { id: organizationId, updatedByUid: ctx.uid };
  if (input.name !== undefined) vars.name = input.name;
  if (input.industry !== undefined) vars.industry = input.industry;
  if (input.website !== undefined) vars.website = input.website;
  if (input.phone !== undefined) vars.phone = input.phone;
  if (input.address !== undefined) vars.address = input.address;
  if (input.description !== undefined) vars.description = input.description;

  await gqlWrite(
    `mutation ServerUpdateOrg(
      $id: UUID!
      $name: String
      $industry: String
      $website: String
      $phone: String
      $address: String
      $description: String
      $updatedByUid: String!
    ) {
      organization_update(
        id: $id
        data: {
          name: $name
          industry: $industry
          website: $website
          phone: $phone
          address: $address
          description: $description
          updatedByUid: $updatedByUid
          updatedAt_expr: "request.time"
        }
      )
    }`,
    vars,
  );

  await recordActivity(organizationId, {
    action: 'organization.updated',
    entityType: 'organization',
    entityId: organizationId,
    actorUid: ctx.uid,
    summary: `${ctx.name} updated organization profile`,
  });

  await syncOrganizationArchive(organizationId);

  return getOrganizationDetail(ctx, organizationId);
}
