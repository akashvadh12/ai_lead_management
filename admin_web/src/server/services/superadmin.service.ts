import 'server-only';
import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import { ALL_PERMISSIONS } from '../../lib/permissions.ts';
import { requireSuperadmin, type AuthContext } from '../auth/context.ts';
import {
  defaultRolePermissionsMap,
  isOrgRole,
  resolveEffectivePermissions,
} from '../authorization/rbac.ts';
import { adminAuth, ensureUserProfileRow, gqlRead, gqlWrite } from '../firebase/admin.ts';
import { ApiError } from '../http/errors.ts';
import { recordActivity } from './activity.service.ts';
import { propagateOrganizationName } from './organization.service.ts';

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
  organizationId: z.string().uuid().optional(),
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
    organizationId: z.string().uuid(),
    role: z.string().trim().min(1).max(20),
  }),
  z.object({
    action: z.literal('update_org_role'),
    organizationId: z.string().uuid(),
    role: z.string().trim().min(1).max(20),
  }),
  z.object({
    action: z.literal('set_org_status'),
    organizationId: z.string().uuid(),
    status: z.enum(['active', 'inactive']),
  }),
  z.object({
    action: z.literal('remove_from_org'),
    organizationId: z.string().uuid(),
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

function parseNullableJson<T>(raw: string | null | undefined): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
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
      memberCount: number;
      maxMembers: number;
      maxLeads: number;
      createdAt: string;
    }>;
    recentMeetings: Array<{
      id: string;
      organizationId: string;
      title: string;
      status: string;
      source: string;
      durationSeconds: number;
      provider: string;
      createdAt: string;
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
        id name slug plan status industry memberCount maxMembers maxLeads createdAt
      }
      recentMeetings: meetings(orderBy: [{ createdAt: DESC }], limit: 15) {
        id organizationId title status source durationSeconds provider createdAt
      }
    }`,
  );

  const orgNameMap = new Map((counts.recentOrgs ?? []).map((o) => [o.id, o.name]));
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
    recentOrganizations: counts.recentOrgs ?? [],
    recentMeetings: (counts.recentMeetings ?? []).map((m) => ({
      ...m,
      organizationName: orgNameMap.get(m.organizationId) ?? 'Organization',
    })),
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
      ownerId: string;
      plan: string;
      status: string;
      industry: string;
      website: string;
      maxMembers: number;
      maxLeads: number;
      memberCount: number;
      createdAt: string;
      updatedAt: string;
      leads_on_organization: Array<{ _count: number }>;
      meetings_on_organization: Array<{ _count: number }>;
    }>;
  }>(
    `query ServerSuperadminOrgsPage($limit: Int!, $offset: Int!) {
      organizations(orderBy: [{ createdAt: DESC }], limit: $limit, offset: $offset) {
        id name slug ownerId plan status industry website maxMembers maxLeads memberCount createdAt updatedAt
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
      ownerId: o.ownerId,
      plan: o.plan,
      status: o.status,
      industry: o.industry,
      website: o.website,
      memberCount: o.memberCount,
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
  const slug = `${slugify(input.name)}-${randomBytes(3).toString('hex')}`;

  const created = await gqlWrite<{ organization_insert: { id: string } }>(
    `mutation ServerSuperadminCreateOrg(
      $name: String! $slug: String! $ownerId: String! $plan: String! $status: String!
      $industry: String! $website: String! $maxMembers: Int! $maxLeads: Int!
      $rolePermsJson: String! $updatedBy: String!
    ) {
      organization_insert(data: {
        name: $name slug: $slug ownerId: $ownerId plan: $plan status: $status
        industry: $industry website: $website phone: "" address: "" description: ""
        maxMembers: $maxMembers maxLeads: $maxLeads memberCount: 1
        rolePermissionsJson: $rolePermsJson updatedBy: $updatedBy
      })
    }`,
    {
      name: input.name,
      slug,
      ownerId: ownerUid,
      plan: input.plan,
      status: input.status,
      industry: input.industry,
      website: input.website,
      maxMembers: input.maxMembers,
      maxLeads: input.maxLeads,
      rolePermsJson: JSON.stringify(defaultRolePermissionsMap()),
      updatedBy: ctx.uid,
    },
  );

  const orgId = created.organization_insert.id;
  await gqlWrite(
    `mutation ServerSuperadminSeedOwner(
      $orgId: UUID! $uid: String! $name: String! $email: String! $permsJson: String!
    ) {
      organizationMember_upsert(data: {
        organizationId: $orgId userUid: $uid name: $name email: $email
        role: "owner" permissionsJson: $permsJson status: "active"
      })
    }`,
    {
      orgId,
      uid: ownerUid,
      name: ownerName,
      email: ownerEmail,
      permsJson: JSON.stringify([...ALL_PERMISSIONS]),
    },
  );

  await recordActivity(orgId, {
    action: 'organization.created',
    entityType: 'organization',
    entityId: orgId,
    actorId: ctx.uid,
    actorName: ctx.name,
    summary: `Superadmin provisioned organization "${input.name}" (${input.plan})`,
  });

  return { organizationId: orgId, name: input.name, slug, plan: input.plan, status: input.status };
}

export async function superadminUpdateOrganization(
  ctx: AuthContext,
  organizationId: string,
  input: z.infer<typeof superadminUpdateOrgSchema>,
) {
  await requireSuperadmin(ctx);
  const vars: Record<string, unknown> = { id: organizationId, updatedBy: ctx.uid };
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
      $website: String $maxMembers: Int $maxLeads: Int $updatedBy: String!
    ) {
      organization_update(id: $id, data: {
        name: $name plan: $plan status: $status industry: $industry
        website: $website maxMembers: $maxMembers maxLeads: $maxLeads
        updatedBy: $updatedBy updatedAt_expr: "request.time"
      })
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
    summary: `Superadmin updated organization settings`,
  });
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
    platformAdmins: Array<{ uid: string; active: boolean }>;
    organizationMembers: Array<{
      userUid: string;
      organizationId: string;
      role: string;
      status: string;
      organization: { name: string };
    }>;
  }>(
    `query ServerSuperadminUsersMeta {
      platformAdmins { uid active }
      organizationMembers {
        userUid organizationId role status
        organization { name }
      }
    }`,
  );

  const adminMap = new Map((sql.platformAdmins ?? []).map((a) => [a.uid, a.active]));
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
      isSuperadmin: claims.superadmin === true || adminMap.get(u.uid) === true,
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
    organization: { id: string; memberCount: number; rolePermissionsJson: string } | null;
    organizationMember: { userUid: string } | null;
  }>(
    `query LoadOrgForAssign($orgId: UUID!, $uid: String!) {
      organization(id: $orgId) { id memberCount rolePermissionsJson }
      organizationMember(key: { organizationId: $orgId, userUid: $uid }) { userUid }
    }`,
    { orgId: organizationId, uid: targetUid },
  );
  if (!orgRes.organization) throw new ApiError(404, 'NOT_FOUND', 'Organization not found.');

  const email = (target.email || '').toLowerCase();
  const name = target.displayName || email.split('@')[0] || 'User';
  await ensureUserProfileRow(targetUid, { email, name });

  const perms = resolveEffectivePermissions({
    role,
    status: 'active',
    orgRoleOverrides: parseNullableJson<Record<string, unknown>>(orgRes.organization.rolePermissionsJson) ?? {},
  });

  const isNewMember = !orgRes.organizationMember;
  await gqlWrite(
    `mutation ServerSuperadminUpsertMember(
      $orgId: UUID! $uid: String! $name: String! $email: String!
      $role: String! $permsJson: String! $status: String! $invitedBy: String!
    ) {
      organizationMember_upsert(data: {
        organizationId: $orgId userUid: $uid name: $name email: $email
        role: $role permissionsJson: $permsJson status: $status invitedBy: $invitedBy updatedAt_expr: "request.time"
      })
    }`,
    {
      orgId: organizationId,
      uid: targetUid,
      name,
      email,
      role,
      permsJson: JSON.stringify(perms),
      status,
      invitedBy: actor.uid,
    },
  );

  if (isNewMember) {
    await gqlWrite(
      `mutation IncOrgMemberCount($orgId: UUID!, $nextCount: Int!, $actor: String!) {
        organization_update(id: $orgId, data: { memberCount: $nextCount, updatedBy: $actor, updatedAt_expr: "request.time" })
      }`,
      { orgId: organizationId, nextCount: (orgRes.organization.memberCount ?? 0) + 1, actor: actor.uid },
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
    await gqlWrite(
      `mutation ServerUpsertPlatformAdmin(
        $uid: String! $email: String! $name: String! $active: Boolean! $updatedBy: String!
      ) {
        platformAdmin_upsert(data: {
          uid: $uid email: $email name: $name active: $active updatedBy: $updatedBy updatedAt_expr: "request.time"
        })
      }`,
      {
        uid: targetUid,
        email: (target.email || '').toLowerCase(),
        name: target.displayName || (target.email || '').split('@')[0] || 'User',
        active: grant,
        updatedBy: ctx.uid,
      },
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
    await gqlWrite(
      `mutation ServerSuperadminMemberStatus($orgId: UUID!, $uid: String!, $status: String!) {
        organizationMember_update(
          key: { organizationId: $orgId, userUid: $uid }
          data: { status: $status, updatedAt_expr: "request.time" }
        )
      }`,
      { orgId: input.organizationId, uid: targetUid, status: input.status },
    );
    return { uid: targetUid, organizationId: input.organizationId, status: input.status };
  }

  // remove_from_org
  const orgRes = await gqlRead<{ organization: { memberCount: number } | null }>(
    `query LoadOrgDec($orgId: UUID!) { organization(id: $orgId) { memberCount } }`,
    { orgId: input.organizationId },
  );
  await gqlWrite(
    `mutation ServerSuperadminRemoveMember($orgId: UUID!, $uid: String!, $nextCount: Int!, $actor: String!) {
      organizationMemberPermission_deleteMany(where: { organizationId: { eq: $orgId }, userUid: { eq: $uid } })
      organizationMember_delete(key: { organizationId: $orgId, userUid: $uid })
      organization_update(id: $orgId, data: { memberCount: $nextCount, updatedBy: $actor, updatedAt_expr: "request.time" })
    }`,
    {
      orgId: input.organizationId,
      uid: targetUid,
      nextCount: Math.max(1, (orgRes.organization?.memberCount ?? 1) - 1),
      actor: ctx.uid,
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
    organizations: Array<{ id: string; name: string }>;
    meetings: Array<{
      id: string;
      organizationId: string;
      leadId: string | null;
      leadName: string;
      projectId: string | null;
      projectName: string;
      title: string;
      status: string;
      source: string;
      language: string;
      durationSeconds: number;
      analysisId: string | null;
      summary: string;
      errorMessage: string;
      provider: string;
      transcriptionModel: string | null;
      analysisModel: string | null;
      audioStoragePath: string | null;
      audioFileName: string | null;
      audioMimeType: string | null;
      audioBytes: number | null;
      transcriptJson: string | null;
      transcriptsJson: string | null;
      analysisJson: string | null;
      createdBy: string;
      createdByName: string;
      createdAt: string;
    }>;
  }>(
    `query ServerSuperadminMeetingsPage($limit: Int!, $offset: Int!) {
      organizations { id name }
      meetings(orderBy: [{ createdAt: DESC }], limit: $limit, offset: $offset) {
        id organizationId leadId leadName projectId projectName title status source
        language durationSeconds analysisId summary errorMessage provider transcriptionModel
        analysisModel audioStoragePath audioFileName audioMimeType audioBytes
        transcriptJson transcriptsJson analysisJson createdBy createdByName createdAt
      }
    }`,
    { limit: limit + 1, offset },
  );

  const orgMap = new Map((res.organizations ?? []).map((o) => [o.id, o.name]));
  let rows = res.meetings ?? [];
  const hasMore = rows.length > limit;
  if (hasMore) rows = rows.slice(0, limit);
  if (opts.organizationId) rows = rows.filter((m) => m.organizationId === opts.organizationId);
  if (opts.status) rows = rows.filter((m) => m.status === opts.status);

  return {
    items: rows.map((m) => ({
      id: m.id,
      organizationId: m.organizationId,
      organizationName: orgMap.get(m.organizationId) ?? 'Organization',
      leadId: m.leadId,
      leadName: m.leadName,
      projectId: m.projectId,
      projectName: m.projectName,
      title: m.title,
      status: m.status,
      source: m.source,
      language: m.language,
      durationSeconds: m.durationSeconds,
      analysisId: m.analysisId,
      summary: m.summary,
      errorMessage: m.errorMessage,
      provider: m.provider,
      transcriptionModel: m.transcriptionModel,
      analysisModel: m.analysisModel,
      audioStoragePath: m.audioStoragePath,
      audioFileName: m.audioFileName,
      audioMimeType: m.audioMimeType,
      audioBytes: m.audioBytes,
      transcript: parseNullableJson(m.transcriptJson),
      transcripts: parseNullableJson(m.transcriptsJson),
      analysis: parseNullableJson(m.analysisJson),
      createdBy: m.createdBy,
      createdByName: m.createdByName,
      createdAt: m.createdAt,
    })),
    nextCursor: hasMore ? String(offset + limit) : null,
  };
}
