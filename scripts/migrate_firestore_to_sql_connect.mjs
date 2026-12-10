import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';

const require = createRequire(new URL('../admin_web/package.json', import.meta.url));
const { applicationDefault, initializeApp } = require('firebase-admin/app');
const { getFirestore, Timestamp } = require('firebase-admin/firestore');
const { getDataConnect } = require('firebase-admin/data-connect');

const sourceProjectId = 'ai-lead-management-14396';
const targetProjectId = 'resiliencesoft-briefly-ai';
const serviceId = 'resiliencesoft-briefly-ai-service';
const location = 'us-central1';
const namespace = Buffer.from('8d5e3ca9e4905e6d9c516db6a77b0f12', 'hex');

const sourceApp = initializeApp(
  { credential: applicationDefault(), projectId: sourceProjectId },
  'legacy-firestore',
);
const targetApp = initializeApp(
  { credential: applicationDefault(), projectId: targetProjectId },
  'sql-connect-target',
);
const sourceDb = getFirestore(sourceApp);
const dataConnect = getDataConnect(
  { serviceId, location, connector: 'default' },
  targetApp,
);

const gqlWrite = async (query, variables) => {
  await dataConnect.executeGraphql(query, { variables });
};

function stableUuid(path) {
  const digest = createHash('sha1')
    .update(namespace)
    .update(`${sourceProjectId}/${path}`)
    .digest();
  digest[6] = (digest[6] & 0x0f) | 0x50;
  digest[8] = (digest[8] & 0x3f) | 0x80;
  const hex = digest.subarray(0, 16).toString('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function plain(value) {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map(plain);
  if (value && typeof value === 'object') {
    if (typeof value.toDate === 'function') return value.toDate().toISOString();
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, plain(item)]));
  }
  return value;
}

function timestamp(value) {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'string' && value) return new Date(value).toISOString();
  return new Date(0).toISOString();
}

function string(value, fallback = '') {
  return typeof value === 'string' ? value : fallback;
}

function optionalString(value) {
  return typeof value === 'string' && value.length ? value : null;
}

function integer(value, fallback) {
  return Number.isFinite(value) ? Math.floor(value) : fallback;
}

function json(value, fallback) {
  return JSON.stringify(plain(value ?? fallback));
}

function orgIdFor(oldId) {
  return stableUuid(`organizations/${oldId}`);
}

function leadIdFor(orgId, oldId) {
  return stableUuid(`organizations/${orgId}/leads/${oldId}`);
}

function projectIdFor(orgId, leadId, oldId) {
  return stableUuid(`organizations/${orgId}/leads/${leadId}/projects/${oldId}`);
}

function meetingIdFor(orgId, oldId) {
  return stableUuid(`organizations/${orgId}/meetings/${oldId}`);
}

function activityIdFor(orgId, oldId) {
  return stableUuid(`organizations/${orgId}/activityLogs/${oldId}`);
}

async function main() {
  const [sourceUsersSnap, sourceOrgsSnap, targetState] = await Promise.all([
    sourceDb.collection('users').get(),
    sourceDb.collection('organizations').get(),
    dataConnect.executeGraphqlRead(`query ExistingTargetRows {
      userProfiles { uid name email phone photoUrl status themeMode activeOrganizationId createdAt updatedAt }
      organizations { id name slug ownerId }
    }`),
  ]);

  const existingProfiles = targetState.data.userProfiles ?? [];
  const existingByEmail = new Map(
    existingProfiles
      .filter((profile) => profile.email)
      .map((profile) => [profile.email.trim().toLowerCase(), profile]),
  );
  const userIdMap = new Map();
  const userRows = [];
  for (const doc of sourceUsersSnap.docs) {
    const data = doc.data();
    const email = string(data.email).trim().toLowerCase();
    const existing = email ? existingByEmail.get(email) : null;
    const uid = existing?.uid || doc.id;
    userIdMap.set(doc.id, uid);
    const activeOrganizationId = data.lastOrganizationId
      ? orgIdFor(data.lastOrganizationId)
      : null;
    userRows.push({
      uid,
      name: existing?.name || string(data.name, email.split('@')[0] || 'User'),
      email: email || string(existing?.email),
      phone: existing?.phone || string(data.phone),
      photoUrl: existing?.photoUrl || optionalString(data.photoUrl),
      status: existing?.status || string(data.status, 'active'),
      themeMode: existing?.themeMode || 'system',
      activeOrganizationId: existing?.activeOrganizationId || activeOrganizationId,
      createdAt: existing?.createdAt || timestamp(data.createdAt),
      updatedAt: existing?.updatedAt || timestamp(data.updatedAt),
    });
  }

  const orgRows = [];
  const memberRows = [];
  const leadRows = [];
  const projectRows = [];
  const meetingRows = [];
  const activityRows = [];
  const leadIds = new Map();
  const projectIds = new Map();
  const sourceOrgIds = new Set(sourceOrgsSnap.docs.map((doc) => doc.id));

  for (const orgDoc of sourceOrgsSnap.docs) {
    const oldOrgId = orgDoc.id;
    const orgId = orgIdFor(oldOrgId);
    const org = orgDoc.data();
    const limits = org.usageLimits ?? {};
    orgRows.push({
      id: orgId,
      name: string(org.name, 'Organization'),
      slug: string(org.slug, orgId),
      ownerId: userIdMap.get(string(org.ownerId)) || string(org.ownerId),
      logoUrl: optionalString(org.logoUrl),
      plan: string(org.plan, 'free'),
      status: string(org.status, 'active'),
      industry: string(org.industry),
      website: string(org.website),
      phone: string(org.phone),
      address: string(org.address),
      description: string(org.description),
      maxMembers: integer(limits.maxMembers, 25),
      maxLeads: integer(limits.maxLeads, 5000),
      memberCount: integer(org.memberCount, 1),
      rolePermissionsJson: json(org.rolePermissions, {}),
      createdAt: timestamp(org.createdAt),
      updatedBy: userIdMap.get(string(org.updatedBy)) || string(org.updatedBy),
      updatedAt: timestamp(org.updatedAt),
    });

    const members = await orgDoc.ref.collection('members').get();
    for (const memberDoc of members.docs) {
      const member = memberDoc.data();
      const oldUid = string(member.userId, memberDoc.id);
      memberRows.push({
        organizationId: orgId,
        userUid: userIdMap.get(oldUid) || oldUid,
        name: string(member.name, 'User'),
        email: string(member.email).trim().toLowerCase(),
        role: string(member.role, 'viewer'),
        permissionsJson: json(member.permissions, []),
        status: string(member.status, 'active'),
        invitedBy: userIdMap.get(string(member.invitedBy)) || optionalString(member.invitedBy),
        joinedAt: timestamp(member.joinedAt),
        updatedAt: timestamp(member.updatedAt || member.joinedAt),
      });
    }

    const leads = await orgDoc.ref.collection('leads').get();
    for (const leadDoc of leads.docs) {
      const oldLeadId = leadDoc.id;
      const leadId = leadIdFor(oldOrgId, oldLeadId);
      const lead = leadDoc.data();
      leadIds.set(`${oldOrgId}/${oldLeadId}`, leadId);
      leadRows.push({
        id: leadId,
        organizationId: orgId,
        name: string(lead.name, 'Lead'),
        companyName: string(lead.companyName),
        contactPerson: string(lead.contactPerson),
        email: string(lead.email),
        phone: string(lead.phone),
        whatsapp: string(lead.whatsapp),
        source: string(lead.source, 'other'),
        status: string(lead.status, 'new'),
        priority: string(lead.priority, 'medium'),
        assignedToUid: userIdMap.get(string(lead.assignedToUid || lead.assignedTo))
          || optionalString(lead.assignedToUid || lead.assignedTo),
        assignedToName: optionalString(lead.assignedToName),
        description: string(lead.description),
        tagsJson: json(lead.tags, []),
        archived: lead.archived === true,
        lastContactedAt: lead.lastContactedAt ? timestamp(lead.lastContactedAt) : null,
        createdBy: userIdMap.get(string(lead.createdBy)) || string(lead.createdBy),
        createdAt: timestamp(lead.createdAt),
        updatedBy: userIdMap.get(string(lead.updatedBy)) || string(lead.updatedBy),
        updatedAt: timestamp(lead.updatedAt),
      });

      const projects = await leadDoc.ref.collection('projects').get();
      for (const projectDoc of projects.docs) {
        const oldProjectId = projectDoc.id;
        const projectId = projectIdFor(oldOrgId, oldLeadId, oldProjectId);
        const project = projectDoc.data();
        projectIds.set(`${oldOrgId}/${oldProjectId}`, projectId);
        projectRows.push({
          id: projectId,
          organizationId: orgId,
          leadId,
          leadName: string(project.leadName, string(lead.name, 'Lead')),
          name: string(project.name, 'Project'),
          description: string(project.description),
          category: string(project.category, 'other'),
          status: string(project.status, 'discovery'),
          objectives: string(project.objectives),
          scope: string(project.scope),
          deliverables: string(project.deliverables),
          budget: Number.isFinite(project.budget) ? project.budget : null,
          currency: string(project.currency, 'INR'),
          timeline: string(project.timeline),
          technologiesJson: json(project.technologies, []),
          assignedTeamJson: json(project.assignedTeam, []),
          overview: string(project.overview),
          overviewVersion: integer(project.overviewVersion, 0),
          createdBy: userIdMap.get(string(project.createdBy)) || string(project.createdBy),
          createdAt: timestamp(project.createdAt),
          updatedBy: userIdMap.get(string(project.updatedBy)) || string(project.updatedBy),
          updatedAt: timestamp(project.updatedAt),
        });
      }
    }

    const meetings = await orgDoc.ref.collection('meetings').get();
    for (const meetingDoc of meetings.docs) {
      const meeting = meetingDoc.data();
      const oldLeadId = optionalString(meeting.leadId);
      const oldProjectId = optionalString(meeting.projectId);
      meetingRows.push({
        id: meetingIdFor(oldOrgId, meetingDoc.id),
        organizationId: orgId,
        leadId: oldLeadId ? leadIds.get(`${oldOrgId}/${oldLeadId}`) || null : null,
        leadName: string(meeting.leadName),
        projectId: oldProjectId ? projectIds.get(`${oldOrgId}/${oldProjectId}`) || null : null,
        projectName: string(meeting.projectName),
        title: string(meeting.title, 'Meeting'),
        status: string(meeting.status, 'recorded'),
        source: string(meeting.source, 'recording'),
        language: string(meeting.language, 'auto'),
        durationSeconds: integer(meeting.durationSeconds, 0),
        summary: string(meeting.summary),
        errorMessage: string(meeting.errorMessage),
        provider: string(meeting.provider, 'gemini'),
        transcriptionModel: optionalString(meeting.transcriptionModel),
        analysisModel: optionalString(meeting.analysisModel),
        transcriptJson: meeting.transcript ? json(meeting.transcript, {}) : null,
        transcriptsJson: meeting.transcripts ? json(meeting.transcripts, {}) : null,
        analysisJson: meeting.analysis ? json(meeting.analysis, {}) : null,
        createdBy: userIdMap.get(string(meeting.createdBy)) || string(meeting.createdBy),
        createdByName: string(meeting.createdByName),
        createdAt: timestamp(meeting.createdAt),
        updatedBy: userIdMap.get(string(meeting.updatedBy)) || string(meeting.updatedBy),
        updatedAt: timestamp(meeting.updatedAt),
      });
    }

    const activities = await orgDoc.ref.collection('activityLogs').get();
    for (const activityDoc of activities.docs) {
      const activity = activityDoc.data();
      activityRows.push({
        id: activityIdFor(oldOrgId, activityDoc.id),
        organizationId: orgId,
        action: string(activity.action, 'legacy.import'),
        entityType: string(activity.entityType, 'organization'),
        entityId: optionalString(activity.entityId),
        leadId: optionalString(activity.leadId),
        projectId: optionalString(activity.projectId),
        actorId: userIdMap.get(string(activity.actorId)) || optionalString(activity.actorId),
        actorName: string(activity.actorName),
        summary: string(activity.summary),
        createdAt: timestamp(activity.createdAt),
      });
    }
  }

  const dryRun = process.argv.includes('--dry-run');
  // Import parents before rows with foreign keys. Stable UUIDs and upserts make
  // the script safe to rerun; source Firestore documents are left untouched.
  if (!dryRun) {
  for (const row of userRows) {
    await gqlWrite(`mutation ImportUser($uid: String!, $name: String!, $email: String!, $phone: String!, $photoUrl: String, $status: String!, $themeMode: String!, $activeOrganizationId: String, $createdAt: Timestamp!, $updatedAt: Timestamp!) {
      userProfile_upsert(data: { uid: $uid, name: $name, email: $email, phone: $phone, photoUrl: $photoUrl, status: $status, themeMode: $themeMode, activeOrganizationId: $activeOrganizationId, createdAt: $createdAt, updatedAt: $updatedAt })
    }`, row);
  }
  for (const row of orgRows) {
    await gqlWrite(`mutation ImportOrganization($id: UUID!, $name: String!, $slug: String!, $ownerId: String!, $logoUrl: String, $plan: String!, $status: String!, $industry: String!, $website: String!, $phone: String!, $address: String!, $description: String!, $maxMembers: Int!, $maxLeads: Int!, $memberCount: Int!, $rolePermissionsJson: String!, $createdAt: Timestamp!, $updatedBy: String!, $updatedAt: Timestamp!) {
      organization_upsert(data: { id: $id, name: $name, slug: $slug, ownerId: $ownerId, logoUrl: $logoUrl, plan: $plan, status: $status, industry: $industry, website: $website, phone: $phone, address: $address, description: $description, maxMembers: $maxMembers, maxLeads: $maxLeads, memberCount: $memberCount, rolePermissionsJson: $rolePermissionsJson, createdAt: $createdAt, updatedBy: $updatedBy, updatedAt: $updatedAt })
    }`, row);
  }
  for (const row of memberRows) {
    await gqlWrite(`mutation ImportMember($organizationId: UUID!, $userUid: String!, $name: String!, $email: String!, $role: String!, $permissionsJson: String!, $status: String!, $invitedBy: String, $joinedAt: Timestamp!, $updatedAt: Timestamp!) {
      organizationMember_upsert(data: { organizationId: $organizationId, userUid: $userUid, name: $name, email: $email, role: $role, permissionsJson: $permissionsJson, status: $status, invitedBy: $invitedBy, joinedAt: $joinedAt, updatedAt: $updatedAt })
    }`, row);
  }
  for (const row of leadRows) {
    await gqlWrite(`mutation ImportLead($id: UUID!, $organizationId: UUID!, $name: String!, $companyName: String!, $contactPerson: String!, $email: String!, $phone: String!, $whatsapp: String!, $source: String!, $status: String!, $priority: String!, $assignedToUid: String, $assignedToName: String, $description: String!, $tagsJson: String!, $archived: Boolean!, $lastContactedAt: Timestamp, $createdBy: String!, $createdAt: Timestamp!, $updatedBy: String!, $updatedAt: Timestamp!) {
      lead_upsert(data: { id: $id, organizationId: $organizationId, name: $name, companyName: $companyName, contactPerson: $contactPerson, email: $email, phone: $phone, whatsapp: $whatsapp, source: $source, status: $status, priority: $priority, assignedToUid: $assignedToUid, assignedToName: $assignedToName, description: $description, tagsJson: $tagsJson, archived: $archived, lastContactedAt: $lastContactedAt, createdBy: $createdBy, createdAt: $createdAt, updatedBy: $updatedBy, updatedAt: $updatedAt })
    }`, row);
  }
  for (const row of projectRows) {
    await gqlWrite(`mutation ImportProject($id: UUID!, $organizationId: UUID!, $leadId: UUID!, $leadName: String!, $name: String!, $description: String!, $category: String!, $status: String!, $objectives: String!, $scope: String!, $deliverables: String!, $budget: Float, $currency: String!, $timeline: String!, $technologiesJson: String!, $assignedTeamJson: String!, $overview: String!, $overviewVersion: Int!, $createdBy: String!, $createdAt: Timestamp!, $updatedBy: String!, $updatedAt: Timestamp!) {
      project_upsert(data: { id: $id, organizationId: $organizationId, leadId: $leadId, leadName: $leadName, name: $name, description: $description, category: $category, status: $status, objectives: $objectives, scope: $scope, deliverables: $deliverables, budget: $budget, currency: $currency, timeline: $timeline, technologiesJson: $technologiesJson, assignedTeamJson: $assignedTeamJson, overview: $overview, overviewVersion: $overviewVersion, createdBy: $createdBy, createdAt: $createdAt, updatedBy: $updatedBy, updatedAt: $updatedAt })
    }`, row);
  }
  for (const row of meetingRows) {
    await gqlWrite(`mutation ImportMeeting($id: UUID!, $organizationId: UUID!, $leadId: UUID, $leadName: String!, $projectId: UUID, $projectName: String!, $title: String!, $status: String!, $source: String!, $language: String!, $durationSeconds: Int!, $summary: String!, $errorMessage: String!, $provider: String!, $transcriptionModel: String, $analysisModel: String, $transcriptJson: String, $transcriptsJson: String, $analysisJson: String, $createdBy: String!, $createdByName: String!, $createdAt: Timestamp!, $updatedBy: String!, $updatedAt: Timestamp!) {
      meeting_upsert(data: { id: $id, organizationId: $organizationId, leadId: $leadId, leadName: $leadName, projectId: $projectId, projectName: $projectName, title: $title, status: $status, source: $source, language: $language, durationSeconds: $durationSeconds, summary: $summary, errorMessage: $errorMessage, provider: $provider, transcriptionModel: $transcriptionModel, analysisModel: $analysisModel, transcriptJson: $transcriptJson, transcriptsJson: $transcriptsJson, analysisJson: $analysisJson, createdBy: $createdBy, createdByName: $createdByName, createdAt: $createdAt, updatedBy: $updatedBy, updatedAt: $updatedAt })
    }`, row);
  }
  for (const row of activityRows) {
    await gqlWrite(`mutation ImportActivity($id: UUID!, $organizationId: UUID!, $action: String!, $entityType: String!, $entityId: String, $leadId: String, $projectId: String, $actorId: String, $actorName: String!, $summary: String!, $createdAt: Timestamp!) {
      activityLog_upsert(data: { id: $id, organizationId: $organizationId, action: $action, entityType: $entityType, entityId: $entityId, leadId: $leadId, projectId: $projectId, actorId: $actorId, actorName: $actorName, summary: $summary, createdAt: $createdAt })
    }`, row);
  }
  }

  console.log(JSON.stringify({
    sourceProjectId,
    targetProjectId,
    serviceId,
    imported: {
      userProfiles: userRows.length,
      organizations: orgRows.length,
      organizationMembers: memberRows.length,
      leads: leadRows.length,
      projects: projectRows.length,
      meetings: meetingRows.length,
      activityLogs: activityRows.length,
    },
    targetMatchedUserProfiles: userRows.filter((row) => existingByEmail.has(row.email.toLowerCase())).length,
    targetOrganizationsBeforeImport: targetState.data.organizations?.length ?? 0,
    dryRun,
    sourceOrganizationIdsFound: sourceOrgIds.size,
    sourceFirestorePreserved: true,
  }));
}

main().catch((error) => {
  console.error(error.code || error.name, error.message);
  process.exitCode = 1;
});
