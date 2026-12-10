import 'server-only';
import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import { ALL_PERMISSIONS } from '../../lib/permissions.ts';
import type { AuthContext } from '../auth/context.ts';
import { defaultRolePermissionsMap } from '../authorization/rbac.ts';
import { requireOrgMembership, requireOrgPermission } from '../authorization/tenant.ts';
import { ensureUserProfileRow, gqlRead, gqlWrite } from '../firebase/admin.ts';
import { ApiError } from '../http/errors.ts';
import { recordActivity } from './activity.service.ts';

const MAX_ORGS_PER_USER = 5;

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
      organization: {
        id: string;
        name: string;
        slug: string;
        plan: string;
        status: string;
        industry: string;
        website: string;
        phone: string;
        address: string;
        description: string;
        ownerId: string;
        maxMembers: number;
        maxLeads: number;
        memberCount: number;
        rolePermissionsJson: string;
      };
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
          ownerId
          maxMembers
          maxLeads
          memberCount
          rolePermissionsJson
        }
      }
    }`,
    { uid: ctx.uid },
  );

  return (res.organizationMembers ?? []).map((m) => ({
    ...m.organization,
    myRole: m.role,
    joinedAt: m.joinedAt,
  }));
}

export async function createOrganization(
  ctx: AuthContext,
  input: z.infer<typeof createOrganizationSchema>,
) {
  const owned = await gqlRead<{ organizations: Array<{ id: string }> }>(
    `query CheckOwnedOrgs($ownerId: String!) {
      organizations(where: { ownerId: { eq: $ownerId } }) { id }
    }`,
    { ownerId: ctx.uid },
  );
  if ((owned.organizations?.length ?? 0) >= MAX_ORGS_PER_USER) {
    throw new ApiError(429, 'RATE_LIMITED', `You can own at most ${MAX_ORGS_PER_USER} organizations.`);
  }

  await ensureUserProfileRow(ctx.uid, { email: ctx.email, name: ctx.name });
  const rolePermissions = defaultRolePermissionsMap();
  const slug = `${slugify(input.name)}-${randomBytes(3).toString('hex')}`;

  const created = await gqlWrite<{ organization_insert: { id: string } }>(
    `mutation ServerCreateOrg(
      $name: String!
      $slug: String!
      $ownerId: String!
      $industry: String!
      $website: String!
      $phone: String!
      $address: String!
      $description: String!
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
          maxMembers: 25
          maxLeads: 5000
          memberCount: 1
          rolePermissionsJson: $rolePermissionsJson
          updatedBy: $updatedBy
        }
      )
    }`,
    {
      name: input.name,
      slug,
      ownerId: ctx.uid,
      industry: input.industry,
      website: input.website,
      phone: input.phone,
      address: input.address,
      description: input.description,
      rolePermissionsJson: JSON.stringify(rolePermissions),
      updatedBy: ctx.uid,
    },
  );

  const organizationId = created.organization_insert.id;
  await gqlWrite(
    `mutation ServerSeedOwner(
      $orgId: UUID!
      $activeOrgId: String!
      $uid: String!
      $name: String!
      $email: String!
      $permsJson: String!
    ) {
      organizationMember_upsert(
        data: {
          organizationId: $orgId
          userUid: $uid
          name: $name
          email: $email
          role: "owner"
          permissionsJson: $permsJson
          status: "active"
        }
      )
      userProfile_update(key: { uid: $uid }, data: { activeOrganizationId: $activeOrgId, updatedAt_expr: "request.time" })
    }`,
    {
      orgId: organizationId,
      activeOrgId: organizationId,
      uid: ctx.uid,
      name: ctx.name,
      email: ctx.email,
      permsJson: JSON.stringify([...ALL_PERMISSIONS]),
    },
  );

  await recordActivity(organizationId, {
    action: 'organization.created',
    entityType: 'organization',
    entityId: organizationId,
    actorId: ctx.uid,
    actorName: ctx.name,
    summary: `${ctx.name} created organization ${input.name}`,
  });

  return getOrganizationDetail(ctx, organizationId);
}

export async function getOrganizationDetail(ctx: AuthContext, organizationId: string) {
  const member = await requireOrgMembership(ctx, organizationId);
  const res = await gqlRead<{
    organization: {
      id: string;
      name: string;
      slug: string;
      ownerId: string;
      logoUrl: string | null;
      plan: string;
      status: string;
      industry: string;
      website: string;
      phone: string;
      address: string;
      description: string;
      maxMembers: number;
      maxLeads: number;
      memberCount: number;
      rolePermissionsJson: string;
      createdAt: string;
      updatedAt: string;
    } | null;
  }>(
    `query ServerGetOrg($id: UUID!) {
      organization(id: $id) {
        id
        name
        slug
        ownerId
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
        memberCount
        rolePermissionsJson
        createdAt
        updatedAt
      }
    }`,
    { id: organizationId },
  );

  if (!res.organization) {
    throw new ApiError(404, 'NOT_FOUND', 'Organization not found.');
  }

  let rolePermissions: Record<string, string[]> = {};
  try {
    rolePermissions = JSON.parse(res.organization.rolePermissionsJson || '{}');
  } catch {
    rolePermissions = {};
  }

  return {
    ...res.organization,
    rolePermissions,
    membership: {
      role: member.role,
      status: member.status,
      permissions: member.permissions,
    },
  };
}

export async function propagateOrganizationName(orgId: string, name: string): Promise<void> {
  const res = await gqlRead<{ invitations: Array<{ id: string }> }>(
    `query ListInvitesForOrgName($orgId: UUID!) {
      invitations(where: { organizationId: { eq: $orgId }, status: { eq: "pending" } }) { id }
    }`,
    { orgId },
  );
  for (const inv of res.invitations ?? []) {
    await gqlWrite(
      `mutation SyncInviteOrgName($id: String!, $name: String!) {
        invitation_update(id: $id, data: { organizationName: $name })
      }`,
      { id: inv.id, name },
    );
  }
}

export async function updateOrganization(
  ctx: AuthContext,
  organizationId: string,
  input: z.infer<typeof updateOrganizationSchema>,
) {
  await requireOrgPermission(ctx, organizationId, 'organization.manage');
  const vars: Record<string, unknown> = { id: organizationId, updatedBy: ctx.uid };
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
      $updatedBy: String!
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
          updatedBy: $updatedBy
          updatedAt_expr: "request.time"
        }
      )
    }`,
    vars,
  );

  if (input.name) {
    await propagateOrganizationName(organizationId, input.name);
  }

  await recordActivity(organizationId, {
    action: 'organization.updated',
    entityType: 'organization',
    entityId: organizationId,
    actorId: ctx.uid,
    actorName: ctx.name,
    summary: `${ctx.name} updated organization profile`,
  });

  return getOrganizationDetail(ctx, organizationId);
}
