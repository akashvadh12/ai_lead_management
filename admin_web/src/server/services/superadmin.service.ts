import 'server-only';
import { randomBytes, randomUUID } from 'node:crypto';
import { z } from 'zod';
import { ALL_PERMISSIONS } from '../../lib/permissions.ts';
import { requireSuperadmin, type AuthContext } from '../auth/context.ts';
import {
  defaultRolePermissionsMap,
  isOrgRole,
  memberRowsToPermissions,
  resolveEffectivePermissions,
  roleRowsToOverrideMap,
  sanitizePermissions,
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
  transferOwnerUid: z.string().trim().min(1).max(128).optional(),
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
  z.object({ action: z.literal('revoke_sessions') }),
  z.object({ action: z.literal('send_password_reset') }),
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
    action: z.literal('set_member_permissions'),
    organizationId: dcUuidSchema,
    permissions: z.array(z.string()).max(64),
  }),
  z.object({
    action: z.literal('remove_from_org'),
    organizationId: dcUuidSchema,
  }),
]);

export const superadminUpdateOrgAccessSchema = z.discriminatedUnion('target', [
  z.object({
    target: z.literal('role'),
    role: z.enum(['admin', 'manager', 'sales', 'developer', 'tester', 'designer', 'viewer']),
    permissions: z.array(z.string()).max(64),
    resetCustomOverrides: z.boolean().optional().default(false),
  }),
  z.object({
    target: z.literal('member'),
    userUid: z.string().trim().min(1).max(128),
    permissions: z.array(z.string()).max(64),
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
    failedMeetings: Array<{ _count: number }>;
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
      failedMeetings: meetings(where: { status: { eq: "failed" } }) { _count }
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
      failedMeetings: counts.failedMeetings?.[0]?._count ?? 0,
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

  const whereParts: string[] = [];
  const vars: Record<string, unknown> = { limit: limit + 1, offset };
  const varDecls = ['$limit: Int!', '$offset: Int!'];
  if (opts.status) {
    whereParts.push('status: { eq: $status }');
    vars.status = opts.status;
    varDecls.push('$status: String!');
  }
  if (opts.plan) {
    whereParts.push('plan: { eq: $plan }');
    vars.plan = opts.plan;
    varDecls.push('$plan: String!');
  }
  const whereClause = whereParts.length > 0 ? `where: { ${whereParts.join(', ')} }, ` : '';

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
    `query ServerSuperadminOrgsPage(${varDecls.join(', ')}) {
      organizations(${whereClause}orderBy: [{ createdAt: DESC }], limit: $limit, offset: $offset) {
        id name slug ownerUid plan status industry website maxMembers maxLeads createdAt updatedAt
        organizationMembers_on_organization { userUid }
        leads_on_organization { _count }
        meetings_on_organization { _count }
      }
    }`,
    vars,
  );

  let rows = res.organizations ?? [];
  const hasMore = rows.length > limit;
  if (hasMore) rows = rows.slice(0, limit);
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
    const cleanEmail = input.ownerEmail.trim().toLowerCase();
    const ownerRecord = await adminAuth.getUserByEmail(cleanEmail).catch(() => null);
    if (ownerRecord) {
      ownerUid = ownerRecord.uid;
      ownerEmail = (ownerRecord.email || cleanEmail).toLowerCase();
      ownerName = ownerRecord.displayName || ownerEmail.split('@')[0] || 'Owner';
    } else {
      const sqlOwner = await gqlRead<{
        userProfiles: Array<{ uid: string; email: string; name: string }>;
      }>(
        `query FindOwnerByEmail($email: String!) {
          userProfiles(where: { email: { eq: $email } }, limit: 1) { uid email name }
        }`,
        { email: cleanEmail },
      );
      const found = sqlOwner.userProfiles?.[0];
      if (!found) {
        throw new ApiError(404, 'NOT_FOUND', `Owner account ${input.ownerEmail} not found.`);
      }
      ownerUid = found.uid;
      ownerEmail = found.email.toLowerCase();
      ownerName = found.name || ownerEmail.split('@')[0] || 'Owner';
    }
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
  const prevRes = await gqlRead<{
    organization: {
      id: string;
      name: string;
      ownerUid: string;
      plan: string;
      status: string;
      industry: string;
      website: string;
      maxMembers: number;
      maxLeads: number;
    } | null;
  }>(
    `query ServerLoadOrgBeforeUpdate($id: UUID!) {
      organization(id: $id) {
        id name ownerUid plan status industry website maxMembers maxLeads
      }
    }`,
    { id: organizationId },
  );
  const prev = prevRes.organization;
  if (!prev) {
    throw new ApiError(404, 'NOT_FOUND', 'Organization not found.');
  }

  const vars: Record<string, unknown> = { id: organizationId, updatedByUid: ctx.uid };
  const diffs: string[] = [];
  if (input.name !== undefined && input.name !== prev.name) {
    vars.name = input.name;
    diffs.push(`name: "${prev.name}" -> "${input.name}"`);
  }
  if (input.plan !== undefined && input.plan !== prev.plan) {
    vars.plan = input.plan;
    diffs.push(`plan: ${prev.plan} -> ${input.plan}`);
  }
  if (input.status !== undefined && input.status !== prev.status) {
    vars.status = input.status;
    diffs.push(`status: ${prev.status} -> ${input.status}`);
  }
  if (input.industry !== undefined && input.industry !== prev.industry) {
    vars.industry = input.industry;
    diffs.push(`industry: "${prev.industry}" -> "${input.industry}"`);
  }
  if (input.website !== undefined && input.website !== prev.website) {
    vars.website = input.website;
    diffs.push(`website updated`);
  }
  if (input.maxMembers !== undefined && input.maxMembers !== prev.maxMembers) {
    vars.maxMembers = input.maxMembers;
    diffs.push(`maxMembers: ${prev.maxMembers} -> ${input.maxMembers}`);
  }
  if (input.maxLeads !== undefined && input.maxLeads !== prev.maxLeads) {
    vars.maxLeads = input.maxLeads;
    diffs.push(`maxLeads: ${prev.maxLeads} -> ${input.maxLeads}`);
  }

  if (input.transferOwnerUid && input.transferOwnerUid !== prev.ownerUid) {
    const newOwner = await resolveTargetUserProfile(input.transferOwnerUid);
    await ensureUserProfileRow(input.transferOwnerUid, {
      email: newOwner.email,
      name: newOwner.name,
    });
    vars.ownerUid = input.transferOwnerUid;
    diffs.push(`owner transferred to ${newOwner.email || input.transferOwnerUid}`);
    const ownerPerms = ALL_PERMISSIONS.map((permission) => ({
      organizationId,
      userUid: input.transferOwnerUid!,
      permission,
      allowed: true,
    }));
    await gqlWrite(
      `mutation ServerSuperadminTransferOwnerTx(
        $orgId: UUID!
        $prevOwnerUid: String!
        $newOwnerUid: String!
        $ownerPerms: [OrganizationMemberPermission_Data!]!
      ) @transaction {
        organizationMember_update(
          key: { organizationId: $orgId, userUid: $prevOwnerUid }
          data: { role: "admin", updatedAt_expr: "request.time" }
        )
        organizationMember_upsert(
          data: { organizationId: $orgId, userUid: $newOwnerUid, role: "owner", status: "active" }
        )
        organizationMemberPermission_deleteMany(
          where: { organizationId: $orgId, userUid: $newOwnerUid }
        )
        organizationMemberPermission_insertMany(data: $ownerPerms)
      }`,
      {
        orgId: organizationId,
        prevOwnerUid: prev.ownerUid,
        newOwnerUid: input.transferOwnerUid,
        ownerPerms,
      },
    );
  }

  await gqlWrite(
    `mutation ServerSuperadminUpdateOrg(
      $id: UUID! $name: String $ownerUid: String $plan: String $status: String $industry: String
      $website: String $maxMembers: Int $maxLeads: Int $updatedByUid: String!
    ) {
      organization_update(id: $id, data: {
        name: $name ownerUid: $ownerUid plan: $plan status: $status industry: $industry
        website: $website maxMembers: $maxMembers maxLeads: $maxLeads
        updatedByUid: $updatedByUid updatedAt_expr: "request.time"
      })
    }`,
    vars,
  );

  const action =
    input.status && input.status !== prev.status
      ? input.status === 'suspended'
        ? 'organization.suspended'
        : 'organization.reactivated'
      : input.transferOwnerUid && input.transferOwnerUid !== prev.ownerUid
        ? 'organization.ownership_transferred'
        : 'organization.updated';

  await recordActivity(organizationId, {
    action,
    entityType: 'organization',
    entityId: organizationId,
    actorUid: ctx.uid,
    summary:
      diffs.length > 0
        ? `Superadmin updated "${prev.name}": ${diffs.join(', ')}`
        : `Superadmin saved settings for "${prev.name}"`,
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
  const authPage = await adminAuth.listUsers(pageSize, opts.pageToken).catch(() => null);

  const sql = await gqlRead<{
    userProfiles: Array<{
      uid: string;
      email: string;
      name: string;
      phone: string;
      status: string;
      isPlatformAdmin: boolean;
      createdAt: string;
      updatedAt: string;
    }>;
    organizationMembers: Array<{
      userUid: string;
      organizationId: string;
      role: string;
      status: string;
      organization: { name: string };
    }>;
    organizationMemberPermissions: Array<{
      userUid: string;
      organizationId: string;
      permission: string;
      allowed: boolean;
    }>;
  }>(
    `query ServerSuperadminUsersMeta {
      userProfiles(orderBy: [{ createdAt: DESC }], limit: 500) {
        uid email name phone status isPlatformAdmin createdAt updatedAt
      }
      organizationMembers {
        userUid organizationId role status
        organization { name }
      }
      organizationMemberPermissions {
        userUid organizationId permission allowed
      }
    }`,
  );

  const profileByUid = new Map((sql.userProfiles ?? []).map((u) => [u.uid, u]));
  const permsByMemberKey = new Map<string, Array<{ permission: string; allowed: boolean }>>();
  for (const p of sql.organizationMemberPermissions ?? []) {
    const key = `${p.organizationId}:${p.userUid}`;
    const list = permsByMemberKey.get(key) ?? [];
    list.push({ permission: p.permission, allowed: p.allowed });
    permsByMemberKey.set(key, list);
  }

  const membershipByUid = new Map<
    string,
    Array<{ orgId: string; organizationName: string; role: string; status: string; permissions: string[] }>
  >();

  for (const m of sql.organizationMembers ?? []) {
    const arr = membershipByUid.get(m.userUid) ?? [];
    const customRows = permsByMemberKey.get(`${m.organizationId}:${m.userUid}`) ?? [];
    const permissions =
      m.role === 'owner'
        ? [...ALL_PERMISSIONS]
        : customRows.length > 0
          ? memberRowsToPermissions(customRows)
          : resolveEffectivePermissions({ role: m.role, status: m.status });
    arr.push({
      orgId: m.organizationId,
      organizationName: m.organization.name,
      role: m.role,
      status: m.status,
      permissions,
    });
    membershipByUid.set(m.userUid, arr);
  }

  if (authPage) {
    const users = authPage.users.map((u) => {
      const claims = (u.customClaims ?? {}) as Record<string, unknown>;
      const prof = profileByUid.get(u.uid);
      return {
        uid: u.uid,
        email: (u.email || prof?.email || '').toLowerCase(),
        name: u.displayName || prof?.name || (u.email || '').split('@')[0] || 'User',
        phone: u.phoneNumber || prof?.phone || '',
        emailVerified: u.emailVerified,
        disabled: u.disabled || prof?.status === 'disabled',
        isSuperadmin: prof ? prof.isPlatformAdmin && prof.status === 'active' : claims.superadmin === true,
        createdAt: u.metadata.creationTime || prof?.createdAt || null,
        lastSignInTime: u.metadata.lastSignInTime || null,
        memberships: membershipByUid.get(u.uid) ?? [],
      };
    });
    return {
      items: users,
      nextCursor: authPage.pageToken ?? null,
    };
  }

  // Fallback when Firebase Admin Identity Toolkit is unavailable (e.g. local user ADC)
  const users = (sql.userProfiles ?? []).map((prof) => ({
    uid: prof.uid,
    email: (prof.email || '').toLowerCase(),
    name: prof.name || (prof.email || '').split('@')[0] || 'User',
    phone: prof.phone || '',
    emailVerified: true,
    disabled: prof.status !== 'active',
    isSuperadmin: prof.isPlatformAdmin && prof.status === 'active',
    createdAt: prof.createdAt || null,
    lastSignInTime: prof.updatedAt || null,
    memberships: membershipByUid.get(prof.uid) ?? [],
  }));

  return {
    items: users,
    nextCursor: null,
  };
}

async function resolveTargetUserProfile(targetUid: string): Promise<{
  uid: string;
  email: string;
  name: string;
  customClaims: Record<string, unknown>;
  fromAuth: boolean;
}> {
  const target = await adminAuth.getUser(targetUid).catch(() => null);
  if (target) {
    const email = (target.email || '').toLowerCase();
    return {
      uid: target.uid,
      email,
      name: target.displayName || email.split('@')[0] || 'User',
      customClaims: (target.customClaims ?? {}) as Record<string, unknown>,
      fromAuth: true,
    };
  }
  const sql = await gqlRead<{
    userProfile: { uid: string; email: string; name: string } | null;
  }>(
    `query ServerGetProfileFallback($uid: String!) {
      userProfile(key: { uid: $uid }) { uid email name }
    }`,
    { uid: targetUid },
  );
  if (!sql.userProfile) throw new ApiError(404, 'NOT_FOUND', 'User not found.');
  const email = (sql.userProfile.email || '').toLowerCase();
  return {
    uid: sql.userProfile.uid,
    email,
    name: sql.userProfile.name || email.split('@')[0] || 'User',
    customClaims: {},
    fromAuth: false,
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
  const target = await resolveTargetUserProfile(targetUid);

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

  await ensureUserProfileRow(targetUid, { email: target.email, name: target.name });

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

async function resolveAuditOrgIdForUser(targetUid: string, actorUid: string): Promise<string | null> {
  const res = await gqlRead<{
    targetMemberships: Array<{ organizationId: string }>;
    actorMemberships: Array<{ organizationId: string }>;
    fallbackOrg: Array<{ id: string }>;
  }>(
    `query ServerResolveAuditOrg($targetUid: String!, $actorUid: String!) {
      targetMemberships: organizationMembers(where: { userUid: { eq: $targetUid } }, limit: 1) {
        organizationId
      }
      actorMemberships: organizationMembers(where: { userUid: { eq: $actorUid } }, limit: 1) {
        organizationId
      }
      fallbackOrg: organizations(orderBy: [{ createdAt: DESC }], limit: 1) {
        id
      }
    }`,
    { targetUid, actorUid },
  ).catch(() => null);
  return (
    res?.targetMemberships?.[0]?.organizationId ??
    res?.actorMemberships?.[0]?.organizationId ??
    res?.fallbackOrg?.[0]?.id ??
    null
  );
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

  const auditOrgId = input.organizationId ?? (await resolveAuditOrgIdForUser(userRecord.uid, ctx.uid));
  if (auditOrgId) {
    await recordActivity(auditOrgId, {
      action: 'user.created',
      entityType: 'member',
      entityId: userRecord.uid,
      actorUid: ctx.uid,
      summary: `Superadmin created platform user ${userRecord.email || input.email}${input.organizationId ? ` (${input.role})` : ''}`,
    }).catch(() => undefined);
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

  const target = await resolveTargetUserProfile(targetUid);

  if (input.action === 'grant_superadmin' || input.action === 'revoke_superadmin') {
    const grant = input.action === 'grant_superadmin';
    if (target.fromAuth) {
      const nextClaims = { ...target.customClaims };
      if (grant) nextClaims.superadmin = true;
      else delete nextClaims.superadmin;
      await adminAuth.setCustomUserClaims(targetUid, nextClaims).catch(() => undefined);
      await adminAuth.revokeRefreshTokens(targetUid).catch(() => undefined);
    }
    await ensureUserProfileRow(targetUid, { email: target.email, name: target.name });
    await gqlWrite(
      `mutation ServerSetPlatformAdminFlag($uid: String!, $isPlatformAdmin: Boolean!) {
        userProfile_update(
          key: { uid: $uid }
          data: { isPlatformAdmin: $isPlatformAdmin, updatedAt_expr: "request.time" }
        )
      }`,
      { uid: targetUid, isPlatformAdmin: grant },
    );
    const auditOrgId = await resolveAuditOrgIdForUser(targetUid, ctx.uid);
    if (auditOrgId) {
      await recordActivity(auditOrgId, {
        action: grant ? 'superadmin.granted' : 'superadmin.revoked',
        entityType: 'member',
        entityId: targetUid,
        actorUid: ctx.uid,
        summary: `Superadmin ${grant ? 'granted' : 'revoked'} platform superadmin privileges for ${target.email || target.name}`,
      }).catch(() => undefined);
    }
    return { uid: targetUid, isSuperadmin: grant };
  }

  if (input.action === 'disable' || input.action === 'enable') {
    const disabled = input.action === 'disable';
    if (target.fromAuth) {
      await adminAuth.updateUser(targetUid, { disabled }).catch(() => undefined);
      if (disabled) await adminAuth.revokeRefreshTokens(targetUid).catch(() => undefined);
    }
    await gqlWrite(
      `mutation ServerSetUserProfileStatus($uid: String!, $status: String!) {
        userProfile_update(
          key: { uid: $uid }
          data: { status: $status, updatedAt_expr: "request.time" }
        )
      }`,
      { uid: targetUid, status: disabled ? 'disabled' : 'active' },
    );
    const auditOrgId = await resolveAuditOrgIdForUser(targetUid, ctx.uid);
    if (auditOrgId) {
      await recordActivity(auditOrgId, {
        action: disabled ? 'user.disabled' : 'user.enabled',
        entityType: 'member',
        entityId: targetUid,
        actorUid: ctx.uid,
        summary: `Superadmin ${disabled ? 'disabled' : 're-enabled'} account ${target.email || target.name}`,
      }).catch(() => undefined);
    }
    return { uid: targetUid, disabled };
  }

  if (input.action === 'verify_email') {
    if (!target.fromAuth) {
      throw new ApiError(503, 'SERVICE_UNAVAILABLE', 'Email verification requires Firebase Admin service account credentials.');
    }
    await adminAuth.updateUser(targetUid, { emailVerified: true });
    const auditOrgId = await resolveAuditOrgIdForUser(targetUid, ctx.uid);
    if (auditOrgId) {
      await recordActivity(auditOrgId, {
        action: 'user.email_verified',
        entityType: 'member',
        entityId: targetUid,
        actorUid: ctx.uid,
        summary: `Superadmin marked email verified for ${target.email || target.name}`,
      }).catch(() => undefined);
    }
    return { uid: targetUid, emailVerified: true };
  }

  if (input.action === 'revoke_sessions') {
    if (!target.fromAuth) {
      throw new ApiError(503, 'SERVICE_UNAVAILABLE', 'Session revocation requires Firebase Admin service account credentials.');
    }
    await adminAuth.revokeRefreshTokens(targetUid);
    const auditOrgId = await resolveAuditOrgIdForUser(targetUid, ctx.uid);
    if (auditOrgId) {
      await recordActivity(auditOrgId, {
        action: 'user.sessions_revoked',
        entityType: 'member',
        entityId: targetUid,
        actorUid: ctx.uid,
        summary: `Superadmin revoked all active sessions for ${target.email || target.name}`,
      }).catch(() => undefined);
    }
    return { uid: targetUid, sessionsRevoked: true };
  }

  if (input.action === 'send_password_reset') {
    if (!target.fromAuth || !target.email) {
      throw new ApiError(503, 'SERVICE_UNAVAILABLE', 'Password reset link requires Firebase Admin service account credentials and a valid email.');
    }
    const resetLink = await adminAuth.generatePasswordResetLink(target.email);
    const auditOrgId = await resolveAuditOrgIdForUser(targetUid, ctx.uid);
    if (auditOrgId) {
      await recordActivity(auditOrgId, {
        action: 'user.password_reset_generated',
        entityType: 'member',
        entityId: targetUid,
        actorUid: ctx.uid,
        summary: `Superadmin generated password reset link for ${target.email}`,
      }).catch(() => undefined);
    }
    return { uid: targetUid, resetLink };
  }

  if (input.action === 'set_member_permissions') {
    const clean = sanitizePermissions(input.permissions);
    const rows = clean.map((permission) => ({
      organizationId: input.organizationId,
      userUid: targetUid,
      permission,
      allowed: true,
    }));
    if (rows.length > 0) {
      await gqlWrite(
        `mutation ServerSuperadminSetMemberPermsTx(
          $orgId: UUID!
          $uid: String!
          $rows: [OrganizationMemberPermission_Data!]!
        ) @transaction {
          organizationMemberPermission_deleteMany(
            where: { organizationId: { eq: $orgId }, userUid: { eq: $uid } }
          )
          organizationMemberPermission_insertMany(data: $rows)
        }`,
        { orgId: input.organizationId, uid: targetUid, rows },
      );
    } else {
      await gqlWrite(
        `mutation ServerSuperadminClearMemberPermsTx($orgId: UUID!, $uid: String!) {
          organizationMemberPermission_deleteMany(
            where: { organizationId: { eq: $orgId }, userUid: { eq: $uid } }
          )
        }`,
        { orgId: input.organizationId, uid: targetUid },
      );
    }
    await recordActivity(input.organizationId, {
      action: 'member.permissions_updated',
      entityType: 'member',
      entityId: targetUid,
      actorUid: ctx.uid,
      summary: `Superadmin updated custom access permissions for ${target.name}`,
    }).catch(() => undefined);
    return { uid: targetUid, organizationId: input.organizationId, permissions: clean };
  }

  if (input.action === 'assign_to_org' || input.action === 'update_org_role') {
    await assignUserToOrganizationInternal(ctx, targetUid, input.organizationId, input.role, 'active');
    await recordActivity(input.organizationId, {
      action: input.action === 'assign_to_org' ? 'member.assigned' : 'member.role_updated',
      entityType: 'member',
      entityId: targetUid,
      actorUid: ctx.uid,
      summary:
        input.action === 'assign_to_org'
          ? `Superadmin assigned ${target.email || target.name} as ${input.role}`
          : `Superadmin changed ${target.email || target.name}'s role to ${input.role}`,
    }).catch(() => undefined);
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
    await recordActivity(input.organizationId, {
      action: 'member.status_updated',
      entityType: 'member',
      entityId: targetUid,
      actorUid: ctx.uid,
      summary: `Superadmin set ${target.email || target.name}'s membership status to ${input.status}`,
    }).catch(() => undefined);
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
  await recordActivity(input.organizationId, {
    action: 'member.removed',
    entityType: 'member',
    entityId: targetUid,
    actorUid: ctx.uid,
    summary: `Superadmin removed ${target.email || target.name} from organization`,
  }).catch(() => undefined);
  return { uid: targetUid, organizationId: input.organizationId, removed: true };
}

export async function listSuperadminMeetings(
  ctx: AuthContext,
  opts: { limit?: number; offset?: number; organizationId?: string; status?: string } = {},
) {
  await requireSuperadmin(ctx);
  const limit = Math.min(Math.max(opts.limit ?? 50, 1), 200);
  const offset = Math.max(opts.offset ?? 0, 0);

  const whereParts: string[] = [];
  const vars: Record<string, unknown> = { limit: limit + 1, offset };
  const varDecls = ['$limit: Int!', '$offset: Int!'];
  if (opts.organizationId) {
    whereParts.push('organizationId: { eq: $organizationId }');
    vars.organizationId = opts.organizationId;
    varDecls.push('$organizationId: UUID!');
  }
  if (opts.status) {
    whereParts.push('status: { eq: $status }');
    vars.status = opts.status;
    varDecls.push('$status: String!');
  }
  const whereClause = whereParts.length > 0 ? `where: { ${whereParts.join(', ')} }, ` : '';

  const res = await gqlRead<{
    meetings: Array<RawMeetingRow & { organization: { name: string } | null }>;
  }>(
    `query ServerSuperadminMeetingsPage(${varDecls.join(', ')}) {
      meetings(${whereClause}orderBy: [{ createdAt: DESC }], limit: $limit, offset: $offset) {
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
    vars,
  );

  let rows = res.meetings ?? [];
  const hasMore = rows.length > limit;
  if (hasMore) rows = rows.slice(0, limit);

  return {
    items: rows.map((m) => ({
      ...hydrateMeetingDto(m),
      organizationName: m.organization?.name ?? 'Organization',
    })),
    nextCursor: hasMore ? String(offset + limit) : null,
  };
}

export async function getSuperadminOrgAccess(ctx: AuthContext, organizationId: string) {
  await requireSuperadmin(ctx);
  const res = await gqlRead<{
    organization: {
      id: string;
      name: string;
      plan: string;
      status: string;
      ownerUid: string;
      organizationRolePermissions_on_organization: RawRolePermRow[];
    } | null;
    organizationMembers: Array<{
      userUid: string;
      role: string;
      status: string;
      user: { name: string; email: string; isPlatformAdmin: boolean } | null;
    }>;
    organizationMemberPermissions: Array<{
      userUid: string;
      permission: string;
      allowed: boolean;
    }>;
  }>(
    `query ServerSuperadminOrgAccess($orgId: UUID!) {
      organization(id: $orgId) {
        id name plan status ownerUid
        organizationRolePermissions_on_organization { role permission allowed }
      }
      organizationMembers(where: { organizationId: { eq: $orgId } }) {
        userUid role status
        user { name email isPlatformAdmin }
      }
      organizationMemberPermissions(where: { organizationId: { eq: $orgId } }) {
        userUid permission allowed
      }
    }`,
    { orgId: organizationId },
  );

  if (!res.organization) {
    throw new ApiError(404, 'NOT_FOUND', 'Organization not found.');
  }

  const overrides = roleRowsToOverrideMap(
    res.organization.organizationRolePermissions_on_organization ?? [],
  );
  const defaults = defaultRolePermissionsMap();
  const rolePermissions = {
    admin: overrides.admin ?? defaults.admin,
    manager: overrides.manager ?? defaults.manager,
    sales: overrides.sales ?? defaults.sales,
    developer: overrides.developer ?? defaults.developer,
    tester: overrides.tester ?? defaults.tester,
    designer: overrides.designer ?? defaults.designer,
    viewer: overrides.viewer ?? defaults.viewer,
  };

  const permsByUid = new Map<string, Array<{ permission: string; allowed: boolean }>>();
  for (const row of res.organizationMemberPermissions ?? []) {
    const list = permsByUid.get(row.userUid) ?? [];
    list.push({ permission: row.permission, allowed: row.allowed });
    permsByUid.set(row.userUid, list);
  }

  const samePermSet = (a: string[], b: string[]) => {
    if (a.length !== b.length) return false;
    const sa = [...a].sort();
    const sb = [...b].sort();
    return sa.every((v, idx) => v === sb[idx]);
  };

  const members = (res.organizationMembers ?? []).map((m) => {
    const customRows = permsByUid.get(m.userUid) ?? [];
    const roleTemplate =
      m.role === 'owner'
        ? [...ALL_PERMISSIONS]
        : resolveEffectivePermissions({
            role: m.role,
            status: 'active',
            orgRoleOverrides: overrides,
          });
    const effective =
      m.role === 'owner'
        ? [...ALL_PERMISSIONS]
        : customRows.length > 0
          ? memberRowsToPermissions(customRows)
          : resolveEffectivePermissions({
              role: m.role,
              status: m.status,
              orgRoleOverrides: overrides,
            });
    const hasCustomOverride =
      m.role !== 'owner' && m.status === 'active' && customRows.length > 0 && !samePermSet(effective, roleTemplate);
    return {
      uid: m.userUid,
      name: m.user?.name || m.user?.email?.split('@')[0] || 'User',
      email: m.user?.email || '',
      isPlatformAdmin: m.user?.isPlatformAdmin ?? false,
      role: m.role,
      status: m.status,
      permissions: effective,
      hasCustomOverride,
    };
  });

  return {
    organization: {
      id: res.organization.id,
      name: res.organization.name,
      plan: res.organization.plan,
      status: res.organization.status,
      ownerUid: res.organization.ownerUid,
    },
    rolePermissions,
    members,
  };
}

export async function updateSuperadminOrgAccess(
  ctx: AuthContext,
  organizationId: string,
  input: z.infer<typeof superadminUpdateOrgAccessSchema>,
) {
  await requireSuperadmin(ctx);
  if (input.target === 'member') {
    return superadminManageUser(ctx, input.userUid, {
      action: 'set_member_permissions',
      organizationId,
      permissions: input.permissions,
    });
  }

  const clean = sanitizePermissions(input.permissions);
  const roleRows = clean.map((permission) => ({
    organizationId,
    role: input.role,
    permission,
    allowed: true,
  }));

  const membersRes = await gqlRead<{
    organization: {
      organizationRolePermissions_on_organization: RawRolePermRow[];
    } | null;
    organizationMembers: Array<{ userUid: string; status: string }>;
    organizationMemberPermissions: Array<{ userUid: string; permission: string; allowed: boolean }>;
  }>(
    `query ServerSuperadminRoleMembers($orgId: UUID!, $role: String!) {
      organization(id: $orgId) {
        organizationRolePermissions_on_organization { role permission allowed }
      }
      organizationMembers(where: { organizationId: { eq: $orgId }, role: { eq: $role } }) {
        userUid status
      }
      organizationMemberPermissions(where: { organizationId: { eq: $orgId } }) {
        userUid permission allowed
      }
    }`,
    { orgId: organizationId, role: input.role },
  );

  const prevOverrides = roleRowsToOverrideMap(
    membersRes.organization?.organizationRolePermissions_on_organization ?? [],
  );
  const prevRolePerms = resolveEffectivePermissions({
    role: input.role,
    status: 'active',
    orgRoleOverrides: prevOverrides,
  });
  const permsByUid = new Map<string, Array<{ permission: string; allowed: boolean }>>();
  for (const row of membersRes.organizationMemberPermissions ?? []) {
    const list = permsByUid.get(row.userUid) ?? [];
    list.push({ permission: row.permission, allowed: row.allowed });
    permsByUid.set(row.userUid, list);
  }
  const samePermSet = (a: string[], b: string[]) => {
    if (a.length !== b.length) return false;
    const sa = [...a].sort();
    const sb = [...b].sort();
    return sa.every((v, idx) => v === sb[idx]);
  };

  const activeUids = (membersRes.organizationMembers ?? [])
    .filter((m) => m.status === 'active')
    .map((m) => m.userUid);

  const uidsToUpdate: string[] = [];
  let preservedCustomOverrides = 0;
  for (const uid of activeUids) {
    const rows = permsByUid.get(uid) ?? [];
    const hasCustomOverride =
      rows.length > 0 && !samePermSet(memberRowsToPermissions(rows), prevRolePerms);
    if (hasCustomOverride && !input.resetCustomOverrides) {
      preservedCustomOverrides += 1;
    } else {
      uidsToUpdate.push(uid);
    }
  }

  if (roleRows.length > 0) {
    await gqlWrite(
      `mutation ServerSuperadminUpdateRolePermsTx(
        $orgId: UUID!
        $role: String!
        $rows: [OrganizationRolePermission_Data!]!
      ) @transaction {
        organizationRolePermission_deleteMany(
          where: { organizationId: { eq: $orgId }, role: { eq: $role } }
        )
        organizationRolePermission_insertMany(data: $rows)
      }`,
      { orgId: organizationId, role: input.role, rows: roleRows },
    );
  } else {
    await gqlWrite(
      `mutation ServerSuperadminClearRolePermsTx($orgId: UUID!, $role: String!) {
        organizationRolePermission_deleteMany(
          where: { organizationId: { eq: $orgId }, role: { eq: $role } }
        )
      }`,
      { orgId: organizationId, role: input.role },
    );
  }

  // Propagate updated role template to active members (preserving custom overrides unless resetCustomOverrides is true)
  for (const uid of uidsToUpdate) {
    const memberRows = clean.map((permission) => ({
      organizationId,
      userUid: uid,
      permission,
      allowed: true,
    }));
    if (memberRows.length > 0) {
      await gqlWrite(
        `mutation ServerSuperadminPropagateRolePermsTx(
          $orgId: UUID!
          $uid: String!
          $rows: [OrganizationMemberPermission_Data!]!
        ) @transaction {
          organizationMemberPermission_deleteMany(
            where: { organizationId: { eq: $orgId }, userUid: { eq: $uid } }
          )
          organizationMemberPermission_insertMany(data: $rows)
        }`,
        { orgId: organizationId, uid, rows: memberRows },
      );
    } else {
      await gqlWrite(
        `mutation ServerSuperadminClearPropagatedPermsTx($orgId: UUID!, $uid: String!) {
          organizationMemberPermission_deleteMany(
            where: { organizationId: { eq: $orgId }, userUid: { eq: $uid } }
          )
        }`,
        { orgId: organizationId, uid },
      );
    }
  }

  await recordActivity(organizationId, {
    action: 'role.permissions_updated',
    entityType: 'role',
    entityId: input.role,
    actorUid: ctx.uid,
    summary: `Superadmin updated "${input.role}" role permissions (${clean.length} enabled, ${uidsToUpdate.length} members synced${preservedCustomOverrides > 0 ? `, ${preservedCustomOverrides} custom overrides preserved` : ''})`,
  }).catch(() => undefined);

  return {
    organizationId,
    role: input.role,
    permissions: clean,
    updatedMembers: uidsToUpdate.length,
    preservedCustomOverrides,
  };
}

export async function listSuperadminActivity(
  ctx: AuthContext,
  opts: { limit?: number; offset?: number; organizationId?: string; action?: string; search?: string } = {},
) {
  await requireSuperadmin(ctx);
  const limit = Math.min(Math.max(opts.limit ?? 100, 1), 300);
  const offset = Math.max(opts.offset ?? 0, 0);

  const whereParts: string[] = [];
  const vars: Record<string, unknown> = { limit: limit + 1, offset };
  const varDecls = ['$limit: Int!', '$offset: Int!'];
  if (opts.organizationId) {
    whereParts.push('organizationId: { eq: $organizationId }');
    vars.organizationId = opts.organizationId;
    varDecls.push('$organizationId: UUID!');
  }
  const whereClause = whereParts.length > 0 ? `where: { ${whereParts.join(', ')} }, ` : '';

  const res = await gqlRead<{
    activityLogs: Array<{
      id: string;
      organizationId: string;
      organization: { name: string } | null;
      action: string;
      entityType: string;
      entityId: string;
      summary: string;
      actorUid: string | null;
      actor: { name: string; email: string } | null;
      createdAt: string;
    }>;
  }>(
    `query ServerSuperadminActivity(${varDecls.join(', ')}) {
      activityLogs(${whereClause}orderBy: [{ createdAt: DESC }], limit: $limit, offset: $offset) {
        id organizationId
        organization { name }
        action entityType entityId summary actorUid
        actor { name email }
        createdAt
      }
    }`,
    vars,
  );

  let rows = res.activityLogs ?? [];
  const hasMore = rows.length > limit;
  if (hasMore) rows = rows.slice(0, limit);

  let items = rows.map((row) => ({
    id: row.id,
    organizationId: row.organizationId,
    organizationName: row.organization?.name ?? 'Organization',
    action: row.action,
    entityType: row.entityType,
    entityId: row.entityId,
    summary: row.summary,
    actorUid: row.actorUid ?? '',
    actorName: row.actor?.name || row.actor?.email || 'System',
    createdAt: row.createdAt,
  }));

  if (opts.action?.trim()) {
    const prefix = opts.action.trim().toLowerCase();
    items = items.filter((i) => i.action.toLowerCase().startsWith(prefix));
  }
  if (opts.search?.trim()) {
    const q = opts.search.trim().toLowerCase();
    items = items.filter(
      (i) =>
        i.summary.toLowerCase().includes(q) ||
        i.action.toLowerCase().includes(q) ||
        i.actorName.toLowerCase().includes(q) ||
        i.organizationName.toLowerCase().includes(q),
    );
  }

  return { items, nextCursor: hasMore ? String(offset + limit) : null };
}

export async function superadminLogInspection(ctx: AuthContext, organizationId: string) {
  await requireSuperadmin(ctx);
  await recordActivity(organizationId, {
    action: 'inspection.started',
    entityType: 'organization',
    entityId: organizationId,
    actorUid: ctx.uid,
    summary: `Superadmin ${ctx.email || ctx.name} entered workspace inspection mode`,
  }).catch(() => undefined);
  return { logged: true, organizationId };
}
