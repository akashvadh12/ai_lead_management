import { onCall, HttpsError } from "firebase-functions/v2/https";
import { randomBytes, randomUUID } from "node:crypto";
import { logActivity } from "./lib/activity";
import { requireSuperadmin } from "./lib/auth";
import { DEFAULT_USAGE_LIMITS } from "./lib/config";
import { ensureUserProfile, gqlRead, gqlWrite } from "./lib/dataconnect";
import { auth } from "./lib/firebase";
import { ALL_PERMISSIONS, effectivePermissions, isRole, roleRowsToOverrideMap } from "./lib/permissions";
import { normalizeEmail, requireId, requireString, slugify } from "./lib/util";

function args(request: { data: unknown }): Record<string, unknown> {
  return (request.data ?? {}) as Record<string, unknown>;
}

interface SqlOrg {
  id: string;
  name: string;
  slug: string;
  ownerUid: string;
  plan: string;
  status: string;
  industry: string;
  website: string;
  phone: string;
  address: string;
  description: string;
  maxMembers: number;
  maxLeads: number;
  createdAt: string;
  updatedAt: string;
  organizationMembers_on_organization?: Array<{ userUid: string }>;
}

interface SqlMeeting {
  id: string;
  organizationId: string;
  organization?: { name: string } | null;
  leadId: string | null;
  lead?: { name: string } | null;
  projectId: string | null;
  project?: { name: string } | null;
  title: string;
  status: string;
  source: string;
  language: string;
  durationSeconds: number;
  summary: string;
  errorMessage: string;
  audioStoragePath: string | null;
  audioFileName: string | null;
  audioMimeType: string | null;
  audioBytes: number | null;
  createdByUid: string | null;
  createdBy?: { name: string } | null;
  createdAt: string;
  updatedAt: string;
  meetingTranscripts_on_meeting?: Array<{
    language: string;
    isPrimary: boolean;
    transcript: unknown;
    provider: string;
    model: string;
  }>;
  aiAnalyses_on_meeting?: Array<{
    id: string;
    provider: string;
    transcriptionModel: string | null;
    analysisModel: string;
    analysis: unknown;
    createdAt: string;
  }>;
}

function serializeMeeting(m: SqlMeeting, fallbackOrgName: string) {
  const transcriptRows = m.meetingTranscripts_on_meeting ?? [];
  const primaryRow = transcriptRows.find((r) => r.isPrimary) ?? transcriptRows[0] ?? null;
  const transcriptsMap: Record<string, unknown> = {};
  for (const row of transcriptRows) {
    transcriptsMap[row.language] = row.transcript;
  }

  const latestAnalysis = [...(m.aiAnalyses_on_meeting ?? [])].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  )[0] ?? null;

  return {
    id: m.id,
    organizationId: m.organizationId,
    organizationName: m.organization?.name ?? fallbackOrgName,
    title: m.title,
    status: m.status,
    source: m.source,
    language: m.language,
    durationSeconds: m.durationSeconds,
    leadId: m.leadId,
    leadName: m.lead?.name ?? "",
    projectId: m.projectId,
    projectName: m.project?.name ?? "",
    analysisId: latestAnalysis?.id ?? null,
    summary: m.summary,
    errorMessage: m.errorMessage,
    provider: latestAnalysis?.provider ?? primaryRow?.provider ?? "gemini",
    transcriptionModel: latestAnalysis?.transcriptionModel ?? primaryRow?.model ?? null,
    analysisModel: latestAnalysis?.analysisModel ?? null,
    audioStoragePath: m.audioStoragePath,
    audioFileName: m.audioFileName,
    audioMimeType: m.audioMimeType,
    audioBytes: m.audioBytes,
    transcript: primaryRow?.transcript ?? null,
    transcripts: Object.keys(transcriptsMap).length > 0 ? transcriptsMap : null,
    analysis: latestAnalysis?.analysis ?? null,
    createdBy: m.createdByUid ?? "",
    createdByName: m.createdBy?.name ?? "",
    createdAt: m.createdAt,
    updatedAt: m.updatedAt,
  };
}

async function syncMemberPermissions(orgId: string, userUid: string, permissions: readonly string[]) {
  if (permissions.length === 0) {
    await gqlWrite(
      `mutation SuperClearMemberPerms($orgId: UUID!, $userUid: String!) {
        organizationMemberPermission_deleteMany(
          where: { organizationId: { eq: $orgId }, userUid: { eq: $userUid } }
        )
      }`,
      { orgId, userUid },
    );
    return;
  }
  const rows = permissions.map((permission) => ({
    organizationId: orgId,
    userUid,
    permission,
    allowed: true,
  }));
  await gqlWrite(
    `mutation SuperReplaceMemberPerms(
      $orgId: UUID!
      $userUid: String!
      $rows: [OrganizationMemberPermission_Data!]!
    ) @transaction {
      organizationMemberPermission_deleteMany(
        where: { organizationId: { eq: $orgId }, userUid: { eq: $userUid } }
      )
      organizationMemberPermission_insertMany(data: $rows)
    }`,
    { orgId, userUid, rows },
  );
}

export const superadminOverview = onCall(async (request) => {
  await requireSuperadmin(request);
  const [snap, authUsers] = await Promise.all([
    gqlRead<{
      organizations: SqlOrg[];
      userProfiles: Array<{ uid: string }>;
      leads: Array<{ id: string }>;
      projects: Array<{ id: string }>;
      aiAnalyses: Array<{ id: string }>;
      meetings: SqlMeeting[];
    }>(`query Overview {
      organizations(orderBy: [{ createdAt: DESC }]) {
        id name slug ownerUid plan status industry website phone address description
        maxMembers maxLeads createdAt updatedAt
        organizationMembers_on_organization { userUid }
      }
      userProfiles { uid }
      leads { id }
      projects { id }
      aiAnalyses { id }
      meetings(orderBy: [{ createdAt: DESC }]) {
        id organizationId
        organization { name }
        leadId lead { name }
        projectId project { name }
        title status source language durationSeconds summary errorMessage
        audioStoragePath audioFileName audioMimeType audioBytes
        createdByUid createdBy { name }
        createdAt updatedAt
        meetingTranscripts_on_meeting { language isPrimary transcript provider model }
        aiAnalyses_on_meeting { id provider transcriptionModel analysisModel analysis createdAt }
      }
    }`),
    auth.listUsers(1000),
  ]);

  const orgs = snap.organizations ?? [];
  const meetings = snap.meetings ?? [];
  const orgNames = new Map(orgs.map((o) => [o.id, o.name]));
  const planCounts: Record<string, number> = {};
  let activeOrgs = 0;
  let suspendedOrgs = 0;
  for (const o of orgs) {
    planCounts[o.plan] = (planCounts[o.plan] ?? 0) + 1;
    if (o.status === "suspended") suspendedOrgs += 1;
    else activeOrgs += 1;
  }

  return {
    counts: {
      organizations: orgs.length,
      activeOrganizations: activeOrgs,
      suspendedOrganizations: suspendedOrgs,
      users: Math.max(snap.userProfiles?.length ?? 0, authUsers.users.length),
      leads: snap.leads?.length ?? 0,
      projects: snap.projects?.length ?? 0,
      meetings: meetings.length,
      completedMeetings: meetings.filter((m) => m.status === "completed").length,
      aiAnalyses: snap.aiAnalyses?.length ?? 0,
    },
    planCounts,
    recentOrganizations: orgs.slice(0, 8).map((o) => ({
      id: o.id,
      name: o.name,
      plan: o.plan,
      status: o.status,
      memberCount: o.organizationMembers_on_organization?.length ?? 0,
      industry: o.industry,
      createdAt: o.createdAt,
    })),
    recentMeetings: meetings.slice(0, 12).map((m) => serializeMeeting(m, orgNames.get(m.organizationId) ?? m.organizationId)),
  };
});

export const superadminListOrganizations = onCall(async (request) => {
  await requireSuperadmin(request);
  const snap = await gqlRead<{
    organizations: SqlOrg[];
    leads: Array<{ id: string; organizationId: string }>;
    meetings: Array<{ id: string; organizationId: string }>;
  }>(`query ListOrgs {
    organizations(orderBy: [{ createdAt: DESC }]) {
      id name slug ownerUid plan status industry website phone address description
      maxMembers maxLeads createdAt updatedAt
      organizationMembers_on_organization { userUid }
    }
    leads { id organizationId }
    meetings { id organizationId }
  }`);

  const leadCounts = new Map<string, number>();
  for (const l of snap.leads ?? []) leadCounts.set(l.organizationId, (leadCounts.get(l.organizationId) ?? 0) + 1);
  const meetingCounts = new Map<string, number>();
  for (const m of snap.meetings ?? []) meetingCounts.set(m.organizationId, (meetingCounts.get(m.organizationId) ?? 0) + 1);

  return {
    organizations: (snap.organizations ?? []).map((o) => ({
      id: o.id,
      name: o.name,
      slug: o.slug,
      ownerId: o.ownerUid,
      plan: o.plan,
      status: o.status,
      industry: o.industry,
      website: o.website,
      phone: o.phone,
      address: o.address,
      description: o.description,
      memberCount: o.organizationMembers_on_organization?.length ?? 0,
      leadCount: leadCounts.get(o.id) ?? 0,
      meetingCount: meetingCounts.get(o.id) ?? 0,
      usageLimits: { maxMembers: o.maxMembers, maxLeads: o.maxLeads },
      createdAt: o.createdAt,
      updatedAt: o.updatedAt,
    })),
  };
});

export const superadminManageOrganization = onCall(async (request) => {
  const caller = await requireSuperadmin(request);
  const data = args(request);
  const action = requireString(data, "action", { max: 30 });

  if (action === "create") {
    const name = requireString(data, "name", { max: 100 });
    const ownerEmailRaw = requireString(data, "ownerEmail", { max: 254, optional: true });
    let ownerUid = requireString(data, "ownerUid", { max: 128, optional: true });

    let ownerRecord;
    if (ownerUid) {
      ownerRecord = await auth.getUser(ownerUid);
    } else if (ownerEmailRaw) {
      ownerRecord = await auth.getUserByEmail(normalizeEmail(ownerEmailRaw));
      ownerUid = ownerRecord.uid;
    } else {
      ownerRecord = await auth.getUser(caller.uid);
      ownerUid = caller.uid;
    }

    const ownerName = ownerRecord.displayName || (ownerRecord.email ?? "").split("@")[0] || "Owner";
    const ownerEmail = (ownerRecord.email ?? "").toLowerCase();
    await ensureUserProfile(ownerUid, { email: ownerEmail, name: ownerName });

    const plan = requireString(data, "plan", { max: 30, optional: true }) || "free";
    const status = requireString(data, "status", { max: 20, optional: true }) || "active";
    const rawLimits = (data.usageLimits as Record<string, unknown> | undefined) ?? {};
    const maxMembers = Number(rawLimits.maxMembers ?? DEFAULT_USAGE_LIMITS.maxMembers);
    const maxLeads = Number(rawLimits.maxLeads ?? DEFAULT_USAGE_LIMITS.maxLeads);
    const organizationId = randomUUID();
    const slug = `${slugify(name)}-${randomBytes(3).toString("hex")}`;
    const ownerPerms = ALL_PERMISSIONS.map((permission) => ({
      organizationId,
      userUid: ownerUid,
      permission,
      allowed: true,
    }));

    await gqlWrite(
      `mutation SuperCreateOrgTx(
        $orgId: UUID!
        $name: String!
        $slug: String!
        $ownerUid: String!
        $plan: String!
        $status: String!
        $industry: String!
        $website: String!
        $phone: String!
        $address: String!
        $description: String!
        $maxMembers: Int!
        $maxLeads: Int!
        $updatedByUid: String!
        $ownerPerms: [OrganizationMemberPermission_Data!]!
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
          phone: $phone
          address: $address
          description: $description
          maxMembers: $maxMembers
          maxLeads: $maxLeads
          updatedByUid: $updatedByUid
        })
        organizationMember_upsert(data: {
          organizationId: $orgId
          userUid: $ownerUid
          role: "owner"
          status: "active"
          invitedByUid: $updatedByUid
        })
        organizationMemberPermission_insertMany(data: $ownerPerms)
      }`,
      {
        orgId: organizationId,
        name,
        slug,
        ownerUid,
        plan,
        status,
        industry: requireString(data, "industry", { max: 100, optional: true }),
        website: requireString(data, "website", { max: 200, optional: true }),
        phone: requireString(data, "phone", { max: 30, optional: true }),
        address: requireString(data, "address", { max: 300, optional: true }),
        description: requireString(data, "description", { max: 1000, optional: true }),
        maxMembers: Number.isFinite(maxMembers) && maxMembers > 0 ? Math.floor(maxMembers) : DEFAULT_USAGE_LIMITS.maxMembers,
        maxLeads: Number.isFinite(maxLeads) && maxLeads > 0 ? Math.floor(maxLeads) : DEFAULT_USAGE_LIMITS.maxLeads,
        updatedByUid: caller.uid,
        ownerPerms,
      },
    );

    await logActivity(organizationId, {
      action: "organization.created",
      entityType: "organization",
      entityId: organizationId,
      actorUid: caller.uid,
      summary: `Superadmin ${caller.name} created organization for ${ownerName}`,
    });
    return { organizationId };
  }

  if (action === "update") {
    const orgId = requireId(data, "organizationId");
    const curRes = await gqlRead<{ organization?: { id: string; name: string; maxMembers: number; maxLeads: number } | null }>(
      `query GetOrg($id: UUID!) { organization(id: $id) { id name maxMembers maxLeads } }`,
      { id: orgId },
    );
    const cur = curRes.organization;
    if (!cur) throw new HttpsError("not-found", "Organization not found.");

    const nextName = requireString(data, "name", { max: 100, optional: true });
    const plan = "plan" in data ? requireString(data, "plan", { max: 30 }) : undefined;
    const status = "status" in data ? requireString(data, "status", { max: 20 }) : undefined;
    if (plan && !["free", "pro", "enterprise"].includes(plan)) throw new HttpsError("invalid-argument", "Invalid plan.");
    if (status && !["active", "suspended"].includes(status)) throw new HttpsError("invalid-argument", "Invalid status.");

    const limits = (data.usageLimits as Record<string, unknown> | undefined) ?? {};
    const maxMembers = Number(limits.maxMembers ?? cur.maxMembers);
    const maxLeads = Number(limits.maxLeads ?? cur.maxLeads);

    await gqlWrite(
      `mutation SuperUpdateOrg(
        $id: UUID!, $name: String, $plan: String, $status: String,
        $industry: String, $website: String, $phone: String, $address: String, $description: String,
        $maxMembers: Int, $maxLeads: Int, $updatedByUid: String!
      ) {
        organization_update(id: $id, data: {
          name: $name, plan: $plan, status: $status,
          industry: $industry, website: $website, phone: $phone, address: $address, description: $description,
          maxMembers: $maxMembers, maxLeads: $maxLeads, updatedByUid: $updatedByUid, updatedAt_expr: "request.time"
        })
      }`,
      {
        id: orgId,
        name: nextName || null,
        plan: plan ?? null,
        status: status ?? null,
        industry: "industry" in data ? requireString(data, "industry", { max: 100, optional: true }) : null,
        website: "website" in data ? requireString(data, "website", { max: 200, optional: true }) : null,
        phone: "phone" in data ? requireString(data, "phone", { max: 30, optional: true }) : null,
        address: "address" in data ? requireString(data, "address", { max: 300, optional: true }) : null,
        description: "description" in data ? requireString(data, "description", { max: 1000, optional: true }) : null,
        maxMembers: Number.isFinite(maxMembers) && maxMembers > 0 ? Math.floor(maxMembers) : cur.maxMembers,
        maxLeads: Number.isFinite(maxLeads) && maxLeads > 0 ? Math.floor(maxLeads) : cur.maxLeads,
        updatedByUid: caller.uid,
      },
    );

    await logActivity(orgId, {
      action: "organization.superadmin_updated",
      entityType: "organization",
      entityId: orgId,
      actorUid: caller.uid,
      summary: `Superadmin ${caller.name} updated organization settings/plan`,
    });
    return { ok: true };
  }

  throw new HttpsError("invalid-argument", `Unsupported action: ${action}`);
});

export const superadminListUsers = onCall(async (request) => {
  await requireSuperadmin(request);
  const [authList, sql] = await Promise.all([
    auth.listUsers(1000),
    gqlRead<{
      userProfiles: Array<{ uid: string; name: string; email: string; phone: string; isPlatformAdmin: boolean }>;
      organizationMembers: Array<{
        organizationId: string;
        userUid: string;
        role: string;
        status: string;
        organization: { name: string };
      }>;
    }>(`query ListUsers {
      userProfiles { uid name email phone isPlatformAdmin }
      organizationMembers {
        organizationId userUid role status
        organization { name }
      }
    }`),
  ]);

  const profiles = new Map((sql.userProfiles ?? []).map((p) => [p.uid, p]));
  const memMap = new Map<string, Array<{ orgId: string; organizationName: string; role: string; status: string }>>();
  for (const m of sql.organizationMembers ?? []) {
    const list = memMap.get(m.userUid) ?? [];
    list.push({
      orgId: m.organizationId,
      organizationName: m.organization?.name ?? m.organizationId,
      role: m.role,
      status: m.status,
    });
    memMap.set(m.userUid, list);
  }

  return {
    users: authList.users.map((u) => {
      const profile = profiles.get(u.uid);
      return {
        uid: u.uid,
        email: (u.email ?? profile?.email ?? "").toLowerCase(),
        name: profile?.name || u.displayName || "",
        phone: profile?.phone || "",
        emailVerified: u.emailVerified,
        disabled: u.disabled,
        isSuperadmin: u.customClaims?.superadmin === true || profile?.isPlatformAdmin === true,
        createdAt: u.metadata.creationTime ?? null,
        lastSignInTime: u.metadata.lastSignInTime ?? null,
        memberships: memMap.get(u.uid) ?? [],
      };
    }),
  };
});

export const superadminManageUser = onCall(async (request) => {
  const caller = await requireSuperadmin(request);
  const data = args(request);
  const action = requireString(data, "action", { max: 40 });

  if (action === "createUser") {
    const email = normalizeEmail(requireString(data, "email", { max: 254 }));
    const password = requireString(data, "password", { max: 128 });
    const name = requireString(data, "name", { max: 100 });
    const phone = requireString(data, "phone", { max: 30, optional: true });
    const created = await auth.createUser({ email, password, displayName: name, emailVerified: true });
    await gqlWrite(
      `mutation CreateProfile($uid: String!, $name: String!, $email: String!, $phone: String!) {
        userProfile_upsert(data: { uid: $uid, name: $name, email: $email, phone: $phone, status: "active" })
      }`,
      { uid: created.uid, name, email, phone },
    );

    const orgId = requireString(data, "organizationId", { max: 128, optional: true });
    const role = requireString(data, "role", { max: 20, optional: true }) || "viewer";
    if (orgId && isRole(role) && role !== "owner") {
      const orgRes = await gqlRead<{
        organization?: {
          id: string;
          organizationRolePermissions_on_organization: Array<{ role: string; permission: string; allowed: boolean }>;
        } | null;
      }>(
        `query OrgForNewUser($id: UUID!) {
          organization(id: $id) {
            id
            organizationRolePermissions_on_organization { role permission allowed }
          }
        }`,
        { id: orgId },
      );
      const org = orgRes.organization;
      if (org) {
        const permissions = effectivePermissions(
          role,
          roleRowsToOverrideMap(org.organizationRolePermissions_on_organization ?? []),
        );
        await gqlWrite(
          `mutation AssignCreatedUserTx($orgId: UUID!, $uid: String!, $role: String!, $by: String!) @transaction {
            organizationMember_upsert(data: {
              organizationId: $orgId
              userUid: $uid
              role: $role
              status: "active"
              invitedByUid: $by
            })
            userProfile_update(
              key: { uid: $uid }
              data: { activeOrganizationId: $orgId, updatedAt_expr: "request.time" }
            )
          }`,
          { orgId, uid: created.uid, role, by: caller.uid },
        );
        await syncMemberPermissions(orgId, created.uid, permissions);
      }
    }
    return { uid: created.uid };
  }

  const targetUid = requireId(data, "uid");

  if (action === "setSuperadmin") {
    const enabled = data.enabled === true;
    if (targetUid === caller.uid && !enabled) {
      throw new HttpsError("failed-precondition", "You cannot revoke your own Superadmin claim.");
    }
    const user = await auth.getUser(targetUid);
    const claims: Record<string, unknown> = { ...(user.customClaims ?? {}), superadmin: enabled };
    if (!enabled) delete claims.superadmin;
    await auth.setCustomUserClaims(targetUid, claims);
    await ensureUserProfile(targetUid, { email: user.email, name: user.displayName });
    await gqlWrite(
      `mutation SetPlatformAdminFlag($uid: String!, $isPlatformAdmin: Boolean!) {
        userProfile_update(
          key: { uid: $uid }
          data: { isPlatformAdmin: $isPlatformAdmin, updatedAt_expr: "request.time" }
        )
      }`,
      { uid: targetUid, isPlatformAdmin: enabled },
    );
    return { ok: true };
  }

  if (action === "setDisabled") {
    const disabled = data.disabled === true;
    if (targetUid === caller.uid && disabled) {
      throw new HttpsError("failed-precondition", "You cannot disable your own account.");
    }
    await auth.updateUser(targetUid, { disabled });
    await gqlWrite(
      `mutation SetProfileStatus($uid: String!, $status: String!) {
        userProfile_update(key: { uid: $uid }, data: { status: $status, updatedAt_expr: "request.time" })
      }`,
      { uid: targetUid, status: disabled ? "inactive" : "active" },
    );
    return { ok: true };
  }

  const orgId = requireId(data, "organizationId");
  const orgRes = await gqlRead<{
    organization?: {
      id: string;
      organizationRolePermissions_on_organization: Array<{ role: string; permission: string; allowed: boolean }>;
    } | null;
    organizationMember?: {
      userUid: string;
      role: string;
      user?: { name: string; email: string } | null;
    } | null;
  }>(
    `query LoadOrgAndMember($orgId: UUID!, $uid: String!) {
      organization(id: $orgId) {
        id
        organizationRolePermissions_on_organization { role permission allowed }
      }
      organizationMember(key: { organizationId: $orgId, userUid: $uid }) {
        userUid
        role
        user { name email }
      }
    }`,
    { orgId, uid: targetUid },
  );
  const org = orgRes.organization;
  if (!org) throw new HttpsError("not-found", "Organization not found.");

  const roleOverrides = roleRowsToOverrideMap(org.organizationRolePermissions_on_organization ?? []);

  if (action === "assignToOrg") {
    const role = requireString(data, "role", { max: 20 });
    if (!isRole(role) || role === "owner") throw new HttpsError("invalid-argument", "Choose a valid non-owner role.");
    const user = await auth.getUser(targetUid);
    const name = user.displayName || (user.email ?? "").split("@")[0] || "Member";
    const email = (user.email ?? "").toLowerCase();
    await ensureUserProfile(targetUid, { email, name });
    const permissions = effectivePermissions(role, roleOverrides);

    await gqlWrite(
      `mutation AssignMember($orgId: UUID!, $uid: String!, $role: String!, $by: String!) {
        organizationMember_upsert(data: {
          organizationId: $orgId
          userUid: $uid
          role: $role
          status: "active"
          invitedByUid: $by
          updatedAt_expr: "request.time"
        })
      }`,
      { orgId, uid: targetUid, role, by: caller.uid },
    );
    await syncMemberPermissions(orgId, targetUid, permissions);

    await logActivity(orgId, {
      action: "member.superadmin_assigned",
      entityType: "member",
      entityId: targetUid,
      actorUid: caller.uid,
      summary: `Superadmin ${caller.name} assigned ${name} as ${role}`,
    });
    return { ok: true };
  }

  const existing = orgRes.organizationMember;
  if (!existing) throw new HttpsError("not-found", "Member not found.");
  if (existing.role === "owner") throw new HttpsError("failed-precondition", "Cannot modify the organization owner.");

  if (action === "updateOrgRole") {
    const role = requireString(data, "role", { max: 20 });
    if (!isRole(role) || role === "owner") throw new HttpsError("invalid-argument", "Choose a valid non-owner role.");
    const permissions = effectivePermissions(role, roleOverrides);
    await gqlWrite(
      `mutation SuperUpdateRole($orgId: UUID!, $uid: String!, $role: String!) {
        organizationMember_update(
          key: { organizationId: $orgId, userUid: $uid }
          data: { role: $role, updatedAt_expr: "request.time" }
        )
      }`,
      { orgId, uid: targetUid, role },
    );
    await syncMemberPermissions(orgId, targetUid, permissions);

    await logActivity(orgId, {
      action: "member.role_updated",
      entityType: "member",
      entityId: targetUid,
      actorUid: caller.uid,
      summary: `Superadmin ${caller.name} changed ${existing.user?.name || existing.user?.email || targetUid}'s role to ${role}`,
    });
    return { ok: true };
  }

  if (action === "setOrgMemberStatus") {
    const status = requireString(data, "status", { max: 20 });
    if (status !== "active" && status !== "inactive") throw new HttpsError("invalid-argument", "Invalid member status.");
    await gqlWrite(
      `mutation SuperSetStatus($orgId: UUID!, $uid: String!, $status: String!) {
        organizationMember_update(
          key: { organizationId: $orgId, userUid: $uid }
          data: { status: $status, updatedAt_expr: "request.time" }
        )
      }`,
      { orgId, uid: targetUid, status },
    );
    return { ok: true };
  }

  if (action === "removeFromOrg") {
    await gqlWrite(
      `mutation SuperRemoveMemberTx($orgId: UUID!, $uid: String!, $callerUid: String!) @transaction {
        projectMember_deleteMany(where: { organizationId: { eq: $orgId }, userUid: { eq: $uid } })
        lead_updateMany(
          where: { organizationId: { eq: $orgId }, assignedToUid: { eq: $uid } }
          data: { assignedToUid: null, updatedByUid: $callerUid, updatedAt_expr: "request.time" }
        )
        organizationMemberPermission_deleteMany(
          where: { organizationId: { eq: $orgId }, userUid: { eq: $uid } }
        )
        organizationMember_delete(key: { organizationId: $orgId, userUid: $uid })
      }`,
      { orgId, uid: targetUid, callerUid: caller.uid },
    );
    return { ok: true };
  }

  throw new HttpsError("invalid-argument", `Unsupported action: ${action}`);
});

export const superadminListMeetings = onCall(async (request) => {
  await requireSuperadmin(request);
  const data = args(request);
  const orgIdFilter = requireString(data, "organizationId", { max: 128, optional: true });
  const statusFilter = requireString(data, "status", { max: 30, optional: true });

  const snap = await gqlRead<{
    organizations: Array<{ id: string; name: string }>;
    meetings: SqlMeeting[];
  }>(`query AllMeetings {
    organizations { id name }
    meetings(orderBy: [{ createdAt: DESC }], limit: 250) {
      id organizationId
      organization { name }
      leadId lead { name }
      projectId project { name }
      title status source language durationSeconds summary errorMessage
      audioStoragePath audioFileName audioMimeType audioBytes
      createdByUid createdBy { name }
      createdAt updatedAt
      meetingTranscripts_on_meeting { language isPrimary transcript provider model }
      aiAnalyses_on_meeting { id provider transcriptionModel analysisModel analysis createdAt }
    }
  }`);

  const orgNames = new Map((snap.organizations ?? []).map((o) => [o.id, o.name]));
  const filtered = (snap.meetings ?? [])
    .filter((m) => (!orgIdFilter || m.organizationId === orgIdFilter) && (!statusFilter || m.status === statusFilter))
    .slice(0, 200)
    .map((m) => serializeMeeting(m, orgNames.get(m.organizationId) ?? m.organizationId));

  return { meetings: filtered };
});
