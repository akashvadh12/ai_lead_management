import 'server-only';
import { randomBytes, randomUUID } from 'node:crypto';
import { z } from 'zod';
import { ALL_PERMISSIONS } from '../../lib/permissions.ts';
import { requireSuperadmin, type AuthContext } from '../auth/context.ts';
import {
  isOrgRole,
  resolveEffectivePermissions,
  roleRowsToOverrideMap,
} from '../authorization/rbac.ts';
import { adminAuth, ensureUserProfileRow, gqlRead, gqlWrite } from '../firebase/admin.ts';
import { ApiError } from '../http/errors.ts';
import { dcUuidSchema } from '../http/validation.ts';
import { syncOrganizationArchive, syncTeamArchive } from '../storage/archive.ts';
import { recordActivity } from './activity.service.ts';
import {
  hydrateMeetingDto,
  type RawMeetingRow,
  type RawRolePermRow,
} from './hydration.ts';

export const superadminCreateOrgSchema = z.object({
  name: z.string().trim().min(1).max(100),
  ownerEmail: z.string().trim().email().max(254).optional(),
  plan: z.enum(['free', 'pro', 'enterprise']).optional().default('free'),
  status: z.enum(['active', 'suspended']).optional().default('active'),
  industry: z.string().trim().max(100).optional().default(''),
  website: z.string().trim().max(200).optional().default(''),
  maxMembers: z.number().int().min(1).max(5000).optional().default(25),
  maxLeads: z.number().int().min(1).max(500000).optional().default(5000),
});

export const superadminUpdateOrgSchema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  plan: z.enum(['free', 'pro', 'enterprise']).optional(),
  status: z.enum(['active', 'suspended']).optional(),
  industry: z.string().trim().max(100).optional(),
  website: z.string().trim().max(200).optional(),
  maxMembers: z.number().int().min(1).max(5000).optional(),
  maxLeads: z.number().int().min(1).max(500000).optional(),
});

export const superadminCreateUserSchema = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().email().max(254),
  password: z.string().min(6).max(128),
  organizationId: dcUuidSchema.optional(),
  role: z.string().trim().max(20).optional().default('member'),
});

export const superadminManageUserSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('grant_superadmin') }),
  z.object({ action: z.literal('revoke_superadmin') }),
  z.object({ action: z.literal('disable') }),
  z.object({ action: z.literal('enable') }),
  z.object({ action: z.literal('verify_email') }),
  z.object({
    action: z.literal('assign_to_org'),
    organizationId: dcUuidSchema,
    role: z.string().trim().min(1).max(20),
  }),
  z.object({
    action: z.literal('update_org_role'),
    organizationId: dcUuidSchema,
    role: z.string().trim().min(1).max(20),
  }),
  z.object({
    action: z.literal('set_org_status'),
    organizationId: dcUuidSchema,
    status: z.enum(['active', 'inactive']),
  }),
  z.object({
    action: z.literal('remove_from_org'),
    organizationId: dcUuidSchema,
  }),
]);

function slugify(name: string): string {
  const base = name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return base || 'org';
}

export async function getSuperadminOverview(ctx: AuthContext) {
  await requireSuperadmin(ctx);

  const counts = await gqlRead<{
    organizations: Array<{ _count: number }>;
    activeOrganizations: Array<{ _count: number }>;
    suspendedOrganizations: Array<{ _count: number }>;
    freeOrgs: Array<{ _count: number }>;
    proOrgs: Array<{ _count: number }>;
    enterpriseOrgs: Array<{ _count: number }>;
    userProfiles: Array<{ _count: number }>;
    leads: Array<{ _count: number }>;
    projects: Array<{ _count: number }>;
    aiAnalyses: Array<{ _count: number }>;
    meetings: Array<{ _count: number }>;
    completedMeetings: Array<{ _count: number }>;
    recentOrgs: Array<{
      id: string;
      name: string;
      slug: string;
      plan: string;
      status: string;
      industry: string;
      maxMembers: number;
      maxLeads: number;
      createdAt: string;
      organizationMembers_on_organization: Array<{ userUid: string }>;
    }>;
    recentMeetings: Array<{
      id: string;
      organizationId: string;
      organization: { name: string } | null;
      title: string;
      status: string;
      source: string;
      durationSeconds: number;
      createdAt: string;
      meetingTranscripts_on_meeting: Array<{ isPrimary: boolean; provider: string }>;
      aiAnalyses_on_meeting: Array<{ provider: string }>;
    }>;
  }>(
    `query ServerSuperadminOverview {
      organizations { _count }
      activeOrganizations: organizations(where: { status: { eq: "active" } }) { _count }
      suspendedOrganizations: organizations(where: { status: { eq: "suspended" } }) { _count }
      freeOrgs: organizations(where: { plan: { eq: "free" } }) { _count }
      proOrgs: organizations(where: { plan: { eq: "pro" } }) { _count }
      enterpriseOrgs: organizations(where: { plan: { eq: "enterprise" } }) { _count }
      userProfiles { _count }
      leads { _count }
      projects { _count }
      aiAnalyses { _count }
      meetings { _count }
      completedMeetings: meetings(where: { status: { eq: "completed" } }) { _count }
      recentOrgs: organizations(orderBy: [{ createdAt: DESC }], limit: 15) {
        id name slug plan status industry maxMembers maxLeads createdAt
        organizationMembers_on_organization { userUid }
      }
      recentMeetings: meetings(orderBy: [{ createdAt: DESC }], limit: 15) {
        id organizationId title status source durationSeconds createdAt
        organization { name }
        meetingTranscripts_on_meeting { isPrimary provider }
        aiAnalyses_on_meeting(orderBy: [{ createdAt: DESC }], limit: 1) { provider }
      }
    }`,
  );

  const totalOrgs = counts.organizations?.[0]?._count ?? 0;

  return {
    counts: {
      organizations: totalOrgs,
      activeOrganizations: counts.activeOrganizations?.[0]?._count ?? 0,
      suspendedOrganizations: counts.suspendedOrganizations?.[0]?._count ?? 0,
      users: counts.userProfiles?.[0]?._count ?? 0,
      leads: counts.leads?.[0]?._count ?? 0,
      projects: counts.projects?.[0]?._count ?? 0,
      meetings: counts.meetings?.[0]?._count ?? 0,
      completedMeetings: counts.completedMeetings?.[0]?._count ?? 0,
      aiAnalyses: counts.aiAnalyses?.[0]?._count ?? 0,
    },
    planCounts: {
      free: counts.freeOrgs?.[0]?._count ?? 0,
      pro: counts.proOrgs?.[0]?._count ?? 0,
      enterprise: counts.enterpriseOrgs?.[0]?._count ?? 0,
    },
    recentOrganizations: (counts.recentOrgs ?? []).map((o) => ({
      id: o.id,
      name: o.name,
      slug: o.slug,
      plan: o.plan,
      status: o.status,
      industry: o.industry,
      memberCount: o.organizationMembers_on_organization?.length ?? 0,
      maxMembers: o.maxMembers,
      maxLeads: o.maxLeads,
      createdAt: o.createdAt,
    })),
    recentMeetings: (counts.recentMeetings ?? []).map((m) => {
      const primaryTranscript =
        m.meetingTranscripts_on_meeting?.find((t) => t.isPrimary) ??
        m.meetingTranscripts_on_meeting?.[0];
      return {
        id: m.id,
        organizationId: m.organizationId,
        organizationName: m.organization?.name ?? 'Organization',
        title: m.title,
        status: m.status,
        source: m.source,
        durationSeconds: m.durationSeconds,
        provider: m.aiAnalyses_on_meeting?.[0]?.provider ?? primaryTranscript?.provider ?? 'gemini',
        createdAt: m.createdAt,
      };
    }),
  };
}

export async function listSuperadminOrganizations(
  ctx: AuthContext,
  opts: { limit?: number; offset?: number; status?: string; plan?: string; search?: string } = {},
) {
  await requireSuperadmin(ctx);
  const limit = Math.min(Math.max(opts.limit ?? 50, 1), 200);
  const offset = Math.max(opts.offset ?? 0, 0);

  const res = await gqlRead<{
    organizations: Array<{
      id: string;
      name: string;
      slug: string;
      ownerUid: string;
      plan: string;
      status: string;
      industry: string;
      website: string;
      maxMembers: number;
      maxLeads: number;
      createdAt: string;
      updatedAt: string;
      organizationMembers_on_organization: Array<{ userUid: string }>;
      leads_on_organization: Array<{ _count: number }>;
      meetings_on_organization: Array<{ _count: number }>;
    }>;
  }>(
    `query ServerSuperadminOrgsPage($limit: Int!, $offset: Int!) {
      organizations(orderBy: [{ createdAt: DESC }], limit: $limit, offset: $offset) {
        id name slug ownerUid plan status industry website maxMembers maxLeads createdAt updatedAt
        organizationMembers_on_organization { userUid }
        leads_on_organization { _count }
        meetings_on_organization { _count }
      }
    }`,
    { limit: limit + 1, offset },
  );

  let rows = res.organizations ?? [];
  const hasMore = rows.length > limit;
  if (hasMore) rows = rows.slice(0, limit);
  if (opts.status) rows = rows.filter((o) => o.status === opts.status);
  if (opts.plan) rows = rows.filter((o) => o.plan === opts.plan);
  if (opts.search) {
    const q = opts.search.trim().toLowerCase();
    rows = rows.filter(
      (o) =>
        o.name.toLowerCase().includes(q) ||
        o.slug.toLowerCase().includes(q) ||
        o.industry.toLowerCase().includes(q) ||
        o.id.toLowerCase().includes(q),
    );
  }

  return {
    items: rows.map((o) => ({
      id: o.id,
      name: o.name,
      slug: o.slug,
      ownerId: o.ownerUid,
      plan: o.plan,
      status: o.status,
      industry: o.industry,
      website: o.website,
      memberCount: o.organizationMembers_on_organization?.length ?? 0,
      leadCount: o.leads_on_organization?.[0]?._count ?? 0,
      meetingCount: o.meetings_on_organization?.[0]?._count ?? 0,
      usageLimits: { maxMembers: o.maxMembers, maxLeads: o.maxLeads },
      createdAt: o.createdAt,
      updatedAt: o.updatedAt,
    })),
    nextCursor: hasMore ? String(offset + limit) : null,
  };
}

export async function superadminCreateOrganization(
  ctx: AuthContext,
  input: z.infer<typeof superadminCreateOrgSchema>,
) {
  await requireSuperadmin(ctx);
  let ownerUid = ctx.uid;
  let ownerName = ctx.name;
  let ownerEmail = ctx.email;

  if (input.ownerEmail) {
    const ownerRecord = await adminAuth.getUserByEmail(input.ownerEmail).catch(() => null);
    if (!ownerRecord) {
      throw new ApiError(404, 'NOT_FOUND', `Owner account ${input.ownerEmail} not found.`);
    }
    ownerUid = ownerRecord.uid;
    ownerEmail = (ownerRecord.email || input.ownerEmail).toLowerCase();
    ownerName = ownerRecord.displayName || ownerEmail.split('@')[0] || 'Owner';
  }

  await ensureUserProfileRow(ownerUid, { email: ownerEmail, name: ownerName });
  const orgId = randomUUID();
  const slug = `${slugify(input.name)}-${randomBytes(3).toString('hex')}`;
  const memberPerms = ALL_PERMISSIONS.map((permission) => ({
    organizationId: orgId,
    userUid: ownerUid,
    permission,
    allowed: true,
  }));

  await gqlWrite(
    `mutation ServerSuperadminCreateOrgTx(
      $orgId: UUID!
      $name: String!
      $slug: String!
      $ownerUid: String!
      $plan: String!
      $status: String!
      $industry: String!
      $website: String!
      $maxMembers: Int!
      $maxLeads: Int!
      $updatedByUid: String!
      $memberPerms: [OrganizationMemberPermission_Data!]!
    ) @transaction {
      organization_insert(data: {
        id: $orgId
        name: $name
        slug: $slug
        ownerUid: $ownerUid
        plan: $plan
        status: $status
        industry: $industry
        website: $website
        phone: ""
        address: ""
        description: ""
        maxMembers: $maxMembers
        maxLeads: $maxLeads
        updatedByUid: $updatedByUid
      })
      organizationMember_upsert(data: {
        organizationId: $orgId
        userUid: $ownerUid
        role: "owner"
        status: "active"
      })
      organizationMemberPermission_insertMany(data: $memberPerms)
    }`,
    {
      orgId,
      name: input.name,
      slug,
      ownerUid,
      plan: input.plan,
      status: input.status,
      industry: input.industry,
      website: input.website,
      maxMembers: input.maxMembers,
      maxLeads: input.maxLeads,
      updatedByUid: ctx.uid,
      memberPerms,
    },
  );

  await recordActivity(orgId, {
    action: 'organization.created',
    entityType: 'organization',
    entityId: orgId,
    actorUid: ctx.uid,
    summary: `Superadmin provisioned organization "${input.name}" (${input.plan})`,
  });

  await Promise.all([syncOrganizationArchive(orgId), syncTeamArchive(orgId)]);

  return { organizationId: orgId, name: input.name, slug, plan: input.plan, status: input.status };
}

export async function superadminUpdateOrganization(
  ctx: AuthContext,
  organizationId: string,
  input: z.infer<typeof superadminUpdateOrgSchema>,
) {
  await requireSuperadmin(ctx);
  const vars: Record<string, unknown> = { id: organizationId, updatedByUid: ctx.uid };
  if (input.name !== undefined) vars.name = input.name;
  if (input.plan !== undefined) vars.plan = input.plan;
  if (input.status !== undefined) vars.status = input.status;
  if (input.industry !== undefined) vars.industry = input.industry;
  if (input.website !== undefined) vars.website = input.website;
  if (input.maxMembers !== undefined) vars.maxMembers = input.maxMembers;
  if (input.maxLeads !== undefined) vars.maxLeads = input.maxLeads;

  await gqlWrite(
    `mutation ServerSuperadminUpdateOrg(
      $id: UUID! $name: String $plan: String $status: String $industry: String
      $website: String $maxMembers: Int $maxLeads: Int $updatedByUid: String!
    ) {
      organization_update(id: $id, data: {
        name: $name plan: $plan status: $status industry: $industry
        website: $website maxMembers: $maxMembers maxLeads: $maxLeads
        updatedByUid: $updatedByUid updatedAt_expr: "request.time"
      })
    }`,
    vars,
  );

  await recordActivity(organizationId, {
    action: 'organization.updated',
    entityType: 'organization',
    entityId: organizationId,
    actorUid: ctx.uid,
    summary: `Superadmin updated organization settings`,
  });
  await syncOrganizationArchive(organizationId);
  return { updated: true, organizationId };
}

export async function listSuperadminUsers(
  ctx: AuthContext,
  opts: { pageSize?: number; pageToken?: string } = {},
) {
  await requireSuperadmin(ctx);
  const pageSize = Math.min(Math.max(opts.pageSize ?? 50, 1), 1000);
  const authPage = await adminAuth.listUsers(pageSize, opts.pageToken);

  const sql = await gqlRead<{
    userProfiles: Array<{ uid: string; isPlatformAdmin: boolean }>;
    organizationMembers: Array<{
      userUid: string;
      organizationId: string;
      role: string;
      status: string;
      organization: { name: string };
    }>;
  }>(
    `query ServerSuperadminUsersMeta {
      userProfiles(where: { isPlatformAdmin: { eq: true } }) {
        uid
        isPlatformAdmin
      }
      organizationMembers {
        userUid organizationId role status
        organization { name }
      }
    }`,
  );

  const adminSet = new Set((sql.userProfiles ?? []).filter((u) => u.isPlatformAdmin).map((u) => u.uid));
  const membershipByUid = new Map<
    string,
    Array<{ orgId: string; organizationName: string; role: string; status: string }>
  >();

  for (const m of sql.organizationMembers ?? []) {
    const arr = membershipByUid.get(m.userUid) ?? [];
    arr.push({
      orgId: m.organizationId,
      organizationName: m.organization.name,
      role: m.role,
      status: m.status,
    });
    membershipByUid.set(m.userUid, arr);
  }

  const users = authPage.users.map((u) => {
    const claims = (u.customClaims ?? {}) as Record<string, unknown>;
    return {
      uid: u.uid,
      email: (u.email || '').toLowerCase(),
      name: u.displayName || (u.email || '').split('@')[0] || 'User',
      phone: u.phoneNumber || '',
      emailVerified: u.emailVerified,
      disabled: u.disabled,
      isSuperadmin: claims.superadmin === true || adminSet.has(u.uid),
      createdAt: u.metadata.creationTime || null,
      lastSignInTime: u.metadata.lastSignInTime || null,
      memberships: membershipByUid.get(u.uid) ?? [],
    };
  });

  return {
    items: users,
    nextCursor: authPage.pageToken ?? null,
  };
}

async function assignUserToOrganizationInternal(
  actor: AuthContext,
  targetUid: string,
  organizationId: string,
  role: string,
  status: 'active' | 'inactive' = 'active',
) {
  if (!isOrgRole(role) || role === 'owner') {
    throw new ApiError(400, 'BAD_REQUEST', 'Select a valid non-owner role.');
  }
  const target = await adminAuth.getUser(targetUid).catch(() => null);
  if (!target) throw new ApiError(404, 'NOT_FOUND', 'User not found.');

  const orgRes = await gqlRead<{
    organization: {
      id: string;
      organizationRolePermissions_on_organization: RawRolePermRow[];
    } | null;
  }>(
    `query LoadOrgForAssign($orgId: UUID!) {
      organization(id: $orgId) {
        id
        organizationRolePermissions_on_organization {
          role
          permission
          allowed
        }
      }
    }`,
    { orgId: organizationId },
  );
  if (!orgRes.organization) throw new ApiError(404, 'NOT_FOUND', 'Organization not found.');

  const email = (target.email || '').toLowerCase();
  const name = target.displayName || email.split('@')[0] || 'User';
  await ensureUserProfileRow(targetUid, { email, name });

  const perms = resolveEffectivePermissions({
    role,
    status: 'active',
    orgRoleOverrides: roleRowsToOverrideMap(
      orgRes.organization.organizationRolePermissions_on_organization ?? [],
    ),
  });

  const activePerms =
    status === 'active'
      ? perms.map((permission) => ({
          organizationId,
          userUid: targetUid,
          permission,
          allowed: true,
        }))
      : [];

  if (activePerms.length > 0) {
    await gqlWrite(
      `mutation ServerSuperadminUpsertMemberTx(
        $orgId: UUID!
        $uid: String!
        $role: String!
        $status: String!
        $invitedByUid: String!
        $memberPerms: [OrganizationMemberPermission_Data!]!
      ) @transaction {
        organizationMember_upsert(data: {
          organizationId: $orgId
          userUid: $uid
          role: $role
          status: $status
          invitedByUid: $invitedByUid
          updatedAt_expr: "request.time"
        })
        organizationMemberPermission_deleteMany(
          where: { organizationId: { eq: $orgId }, userUid: { eq: $uid } }
        )
        organizationMemberPermission_insertMany(data: $memberPerms)
      }`,
      {
        orgId: organizationId,
        uid: targetUid,
        role,
        status,
        invitedByUid: actor.uid,
        memberPerms: activePerms,
      },
    );
  } else {
    await gqlWrite(
      `mutation ServerSuperadminUpsertMemberInactiveTx(
        $orgId: UUID!
        $uid: String!
        $role: String!
        $status: String!
        $invitedByUid: String!
      ) @transaction {
        organizationMember_upsert(data: {
          organizationId: $orgId
          userUid: $uid
          role: $role
          status: $status
          invitedByUid: $invitedByUid
          updatedAt_expr: "request.time"
        })
        organizationMemberPermission_deleteMany(
          where: { organizationId: { eq: $orgId }, userUid: { eq: $uid } }
        )
      }`,
      {
        orgId: organizationId,
        uid: targetUid,
        role,
        status,
        invitedByUid: actor.uid,
      },
    );
  }
}

export async function superadminCreateUser(
  ctx: AuthContext,
  input: z.infer<typeof superadminCreateUserSchema>,
) {
  await requireSuperadmin(ctx);
  const userRecord = await adminAuth.createUser({
    email: input.email.trim().toLowerCase(),
    password: input.password,
    displayName: input.name.trim(),
    emailVerified: true,
  });

  await ensureUserProfileRow(userRecord.uid, {
    email: userRecord.email,
    name: input.name.trim(),
  });

  if (input.organizationId) {
    const role = isOrgRole(input.role) && input.role !== 'owner' ? input.role : 'sales';
    await assignUserToOrganizationInternal(ctx, userRecord.uid, input.organizationId, role, 'active');
  }

  return { uid: userRecord.uid, email: userRecord.email || input.email };
}

export async function superadminManageUser(
  ctx: AuthContext,
  targetUid: string,
  input: z.infer<typeof superadminManageUserSchema>,
) {
  await requireSuperadmin(ctx);
  if (
    targetUid === ctx.uid &&
    (input.action === 'revoke_superadmin' || input.action === 'disable')
  ) {
    throw new ApiError(400, 'BAD_REQUEST', 'You cannot disable or demote your own superadmin account.');
  }

  const target = await adminAuth.getUser(targetUid).catch(() => null);
  if (!target) throw new ApiError(404, 'NOT_FOUND', 'User not found.');
  const existingClaims = (target.customClaims ?? {}) as Record<string, unknown>;

  if (input.action === 'grant_superadmin' || input.action === 'revoke_superadmin') {
    const grant = input.action === 'grant_superadmin';
    const nextClaims = { ...existingClaims };
    if (grant) nextClaims.superadmin = true;
    else delete nextClaims.superadmin;
    await adminAuth.setCustomUserClaims(targetUid, nextClaims);
    await adminAuth.revokeRefreshTokens(targetUid);
    await ensureUserProfileRow(targetUid, {
      email: (target.email || '').toLowerCase(),
      name: target.displayName || (target.email || '').split('@')[0] || 'User',
    });
    await gqlWrite(
      `mutation ServerSetPlatformAdminFlag($uid: String!, $isPlatformAdmin: Boolean!) {
        userProfile_update(
          key: { uid: $uid }
          data: { isPlatformAdmin: $isPlatformAdmin, updatedAt_expr: "request.time" }
        )
      }`,
      { uid: targetUid, isPlatformAdmin: grant },
    );
    return { uid: targetUid, isSuperadmin: grant };
  }

  if (input.action === 'disable' || input.action === 'enable') {
    const disabled = input.action === 'disable';
    await adminAuth.updateUser(targetUid, { disabled });
    if (disabled) await adminAuth.revokeRefreshTokens(targetUid);
    return { uid: targetUid, disabled };
  }

  if (input.action === 'verify_email') {
    await adminAuth.updateUser(targetUid, { emailVerified: true });
    return { uid: targetUid, emailVerified: true };
  }

  if (input.action === 'assign_to_org' || input.action === 'update_org_role') {
    await assignUserToOrganizationInternal(ctx, targetUid, input.organizationId, input.role, 'active');
    return { uid: targetUid, organizationId: input.organizationId, role: input.role };
  }

  if (input.action === 'set_org_status') {
    const memberRes = await gqlRead<{
      organization: {
        organizationRolePermissions_on_organization: RawRolePermRow[];
      } | null;
      organizationMember: { role: string } | null;
    }>(
      `query ServerLoadMemberForStatus($orgId: UUID!, $uid: String!) {
        organization(id: $orgId) {
          organizationRolePermissions_on_organization { role permission allowed }
        }
        organizationMember(key: { organizationId: $orgId, userUid: $uid }) { role }
      }`,
      { orgId: input.organizationId, uid: targetUid },
    );
    if (!memberRes.organizationMember) {
      throw new ApiError(404, 'NOT_FOUND', 'Member not found.');
    }
    const restoredPerms =
      input.status === 'active'
        ? resolveEffectivePermissions({
            role: memberRes.organizationMember.role,
            status: 'active',
            orgRoleOverrides: roleRowsToOverrideMap(
              memberRes.organization?.organizationRolePermissions_on_organization ?? [],
            ),
          }).map((permission) => ({
            organizationId: input.organizationId,
            userUid: targetUid,
            permission,
            allowed: true,
          }))
        : [];

    if (restoredPerms.length > 0) {
      await gqlWrite(
        `mutation ServerSuperadminMemberActiveTx(
          $orgId: UUID!
          $uid: String!
          $status: String!
          $memberPerms: [OrganizationMemberPermission_Data!]!
        ) @transaction {
          organizationMember_update(
            key: { organizationId: $orgId, userUid: $uid }
            data: { status: $status, updatedAt_expr: "request.time" }
          )
          organizationMemberPermission_deleteMany(
            where: { organizationId: { eq: $orgId }, userUid: { eq: $uid } }
          )
          organizationMemberPermission_insertMany(data: $memberPerms)
        }`,
        {
          orgId: input.organizationId,
          uid: targetUid,
          status: input.status,
          memberPerms: restoredPerms,
        },
      );
    } else {
      await gqlWrite(
        `mutation ServerSuperadminMemberInactiveTx($orgId: UUID!, $uid: String!, $status: String!) @transaction {
          organizationMember_update(
            key: { organizationId: $orgId, userUid: $uid }
            data: { status: $status, updatedAt_expr: "request.time" }
          )
          organizationMemberPermission_deleteMany(
            where: { organizationId: { eq: $orgId }, userUid: { eq: $uid } }
          )
        }`,
        { orgId: input.organizationId, uid: targetUid, status: input.status },
      );
    }
    return { uid: targetUid, organizationId: input.organizationId, status: input.status };
  }

  // remove_from_org
  await gqlWrite(
    `mutation ServerSuperadminRemoveMemberTx($orgId: UUID!, $uid: String!, $actorUid: String!) @transaction {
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
      orgId: input.organizationId,
      uid: targetUid,
      actorUid: ctx.uid,
    },
  );
  return { uid: targetUid, organizationId: input.organizationId, removed: true };
}

export async function listSuperadminMeetings(
  ctx: AuthContext,
  opts: { limit?: number; offset?: number; organizationId?: string; status?: string } = {},
) {
  await requireSuperadmin(ctx);
  const limit = Math.min(Math.max(opts.limit ?? 50, 1), 200);
  const offset = Math.max(opts.offset ?? 0, 0);

  const res = await gqlRead<{
    meetings: Array<RawMeetingRow & { organization: { name: string } | null }>;
  }>(
    `query ServerSuperadminMeetingsPage($limit: Int!, $offset: Int!) {
      meetings(orderBy: [{ createdAt: DESC }], limit: $limit, offset: $offset) {
        id
        organizationId
        organization { name }
        leadId
        lead { name }
        projectId
        project { name }
        title
        status
        source
        language
        durationSeconds
        summary
        errorMessage
        audioStoragePath
        audioFileName
        audioMimeType
        audioBytes
        createdByUid
        createdBy { name }
        createdAt
        meetingTranscripts_on_meeting {
          language
          isPrimary
          transcript
          provider
          model
        }
        aiAnalyses_on_meeting(orderBy: [{ createdAt: DESC }], limit: 1) {
          id
          analysis
          provider
          transcriptionModel
          analysisModel
        }
      }
    }`,
    { limit: limit + 1, offset },
  );

  let rows = res.meetings ?? [];
  const hasMore = rows.length > limit;
  if (hasMore) rows = rows.slice(0, limit);
  if (opts.organizationId) rows = rows.filter((m) => m.organizationId === opts.organizationId);
  if (opts.status) rows = rows.filter((m) => m.status === opts.status);

  return {
    items: rows.map((m) => ({
      ...hydrateMeetingDto(m),
      organizationName: m.organization?.name ?? 'Organization',
    })),
    nextCursor: hasMore ? String(offset + limit) : null,
  };
}
