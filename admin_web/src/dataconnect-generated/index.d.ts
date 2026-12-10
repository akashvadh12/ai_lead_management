import { ConnectorConfig, DataConnect, QueryRef, QueryPromise, ExecuteQueryOptions, MutationRef, MutationPromise } from 'firebase/data-connect';

export const connectorConfig: ConnectorConfig;

export type TimestampString = string;
export type UUIDString = string;
export type Int64String = string;
export type DateString = string;




export interface ActivityLog_Key {
  id: UUIDString;
  __typename?: 'ActivityLog_Key';
}

export interface AddLeadNoteData {
  leadNote_insert: LeadNote_Key;
}

export interface AddLeadNoteVariables {
  organizationId: UUIDString;
  leadId: UUIDString;
  content: string;
  authorName: string;
}

export interface AdminCreateOrganizationData {
  organization_insert: Organization_Key;
}

export interface AdminCreateOrganizationVariables {
  name: string;
  slug: string;
  ownerId: string;
  plan: string;
  status: string;
  industry: string;
  website: string;
  phone: string;
  address: string;
  description: string;
  maxMembers: number;
  maxLeads: number;
  rolePermissionsJson: string;
  updatedBy: string;
}

export interface AdminDeleteLeadCascadeData {
  aiAnalysis_deleteMany: number;
  project_deleteMany: number;
  leadNote_deleteMany: number;
  lead_delete?: Lead_Key | null;
}

export interface AdminDeleteLeadCascadeVariables {
  leadId: UUIDString;
}

export interface AdminDeleteMemberData {
  organizationMember_delete?: OrganizationMember_Key | null;
}

export interface AdminDeleteMemberVariables {
  organizationId: UUIDString;
  userUid: string;
}

export interface AdminDeleteProjectCascadeData {
  aiAnalysis_deleteMany: number;
  project_delete?: Project_Key | null;
}

export interface AdminDeleteProjectCascadeVariables {
  projectId: UUIDString;
}

export interface AdminDeleteUserSecretKeyData {
  userSecretKey_delete?: UserSecretKey_Key | null;
}

export interface AdminDeleteUserSecretKeyVariables {
  userUid: string;
  provider: string;
}

export interface AdminFindMeetingJobByKeyData {
  meetingProcessingJobs: ({
    id: UUIDString;
    organizationId: UUIDString;
    meetingId: UUIDString;
    idempotencyKey: string;
    status: string;
    attempts: number;
    errorMessage: string;
    triggeredBy: string;
    startedAt?: TimestampString | null;
    completedAt?: TimestampString | null;
    createdAt: TimestampString;
    updatedAt: TimestampString;
  } & MeetingProcessingJob_Key)[];
}

export interface AdminFindMeetingJobByKeyVariables {
  meetingId: UUIDString;
  idempotencyKey: string;
}

export interface AdminGetMeetingJobData {
  meetingProcessingJob?: {
    id: UUIDString;
    organizationId: UUIDString;
    meetingId: UUIDString;
    idempotencyKey: string;
    status: string;
    attempts: number;
    errorMessage: string;
    triggeredBy: string;
    startedAt?: TimestampString | null;
    completedAt?: TimestampString | null;
    createdAt: TimestampString;
    updatedAt: TimestampString;
  } & MeetingProcessingJob_Key;
}

export interface AdminGetMeetingJobVariables {
  id: UUIDString;
}

export interface AdminInsertActivityLogData {
  activityLog_insert: ActivityLog_Key;
}

export interface AdminInsertActivityLogVariables {
  organizationId: UUIDString;
  action: string;
  entityType: string;
  entityId?: string | null;
  leadId?: string | null;
  projectId?: string | null;
  actorId?: string | null;
  actorName: string;
  summary: string;
}

export interface AdminInsertMeetingJobData {
  meetingProcessingJob_insert: MeetingProcessingJob_Key;
}

export interface AdminInsertMeetingJobVariables {
  organizationId: UUIDString;
  meetingId: UUIDString;
  idempotencyKey: string;
  triggeredBy: string;
}

export interface AdminListMeetingsPageData {
  meetings: ({
    id: UUIDString;
    organizationId: UUIDString;
    leadId?: UUIDString | null;
    leadName: string;
    projectId?: UUIDString | null;
    projectName: string;
    title: string;
    status: string;
    source: string;
    language: string;
    durationSeconds: number;
    analysisId?: UUIDString | null;
    summary: string;
    errorMessage: string;
    provider: string;
    transcriptionModel?: string | null;
    analysisModel?: string | null;
    audioStoragePath?: string | null;
    audioFileName?: string | null;
    audioMimeType?: string | null;
    audioBytes?: number | null;
    createdBy: string;
    createdByName: string;
    createdAt: TimestampString;
    updatedAt: TimestampString;
  } & Meeting_Key)[];
}

export interface AdminListMeetingsPageVariables {
  organizationId?: UUIDString | null;
  limit: number;
  offset: number;
}

export interface AdminListOrganizationsPageData {
  organizations: ({
    id: UUIDString;
    name: string;
    slug: string;
    ownerId: string;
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
    createdAt: TimestampString;
    updatedAt: TimestampString;
  } & Organization_Key)[];
}

export interface AdminListOrganizationsPageVariables {
  limit: number;
  offset: number;
}

export interface AdminListUserSecretKeysData {
  userSecretKeys: ({
    provider: string;
    encryptedKey: string;
    iv: string;
    salt: string;
    authTag: string;
    keyVersion: number;
  })[];
}

export interface AdminListUserSecretKeysVariables {
  userUid: string;
}

export interface AdminPlatformCountsData {
  organizations: ({
    _count: number;
  })[];
  activeOrganizations: ({
    _count: number;
  })[];
  suspendedOrganizations: ({
    _count: number;
  })[];
  userProfiles: ({
    _count: number;
  })[];
  leads: ({
    _count: number;
  })[];
  projects: ({
    _count: number;
  })[];
  aiAnalyses: ({
    _count: number;
  })[];
  meetings: ({
    _count: number;
  })[];
  completedMeetings: ({
    _count: number;
  })[];
}

export interface AdminPlatformSnapshotData {
  organizations: ({
    id: UUIDString;
    name: string;
    slug: string;
    ownerId: string;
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
    createdAt: TimestampString;
    updatedAt: TimestampString;
  } & Organization_Key)[];
  userProfiles: ({
    uid: string;
    name: string;
    email: string;
    phone: string;
    status: string;
    createdAt: TimestampString;
  } & UserProfile_Key)[];
  platformAdmins: ({
    uid: string;
    email: string;
    name: string;
    active: boolean;
  } & PlatformAdmin_Key)[];
  organizationMembers: ({
    organizationId: UUIDString;
    userUid: string;
    name: string;
    email: string;
    role: string;
    status: string;
  } & OrganizationMember_Key)[];
  leads: ({
    id: UUIDString;
    organizationId: UUIDString;
  } & Lead_Key)[];
  projects: ({
    id: UUIDString;
    organizationId: UUIDString;
  } & Project_Key)[];
  aiAnalyses: ({
    id: UUIDString;
    organizationId: UUIDString;
  } & AiAnalysis_Key)[];
  meetings: ({
    id: UUIDString;
    organizationId: UUIDString;
    leadId?: UUIDString | null;
    leadName: string;
    projectId?: UUIDString | null;
    projectName: string;
    title: string;
    status: string;
    source: string;
    language: string;
    durationSeconds: number;
    analysisId?: UUIDString | null;
    summary: string;
    errorMessage: string;
    provider: string;
    transcriptionModel?: string | null;
    analysisModel?: string | null;
    audioStoragePath?: string | null;
    audioFileName?: string | null;
    audioMimeType?: string | null;
    audioBytes?: number | null;
    transcriptJson?: string | null;
    transcriptsJson?: string | null;
    analysisJson?: string | null;
    createdBy: string;
    createdByName: string;
    createdAt: TimestampString;
    updatedAt: TimestampString;
  } & Meeting_Key)[];
}

export interface AdminUpdateInvitationStatusData {
  invitation_update?: Invitation_Key | null;
}

export interface AdminUpdateInvitationStatusVariables {
  id: string;
  status: string;
}

export interface AdminUpdateMeetingJobData {
  meetingProcessingJob_update?: MeetingProcessingJob_Key | null;
}

export interface AdminUpdateMeetingJobVariables {
  id: UUIDString;
  status?: string | null;
  attempts?: number | null;
  errorMessage?: string | null;
  startedAt?: TimestampString | null;
  completedAt?: TimestampString | null;
}

export interface AdminUpdateOrganizationData {
  organization_update?: Organization_Key | null;
}

export interface AdminUpdateOrganizationVariables {
  id: UUIDString;
  name?: string | null;
  plan?: string | null;
  status?: string | null;
  industry?: string | null;
  website?: string | null;
  phone?: string | null;
  address?: string | null;
  description?: string | null;
  maxMembers?: number | null;
  maxLeads?: number | null;
  memberCount?: number | null;
  rolePermissionsJson?: string | null;
  updatedBy: string;
}

export interface AdminUpsertInvitationData {
  invitation_upsert: Invitation_Key;
}

export interface AdminUpsertInvitationVariables {
  id: string;
  organizationId: UUIDString;
  organizationName: string;
  email: string;
  role: string;
  status: string;
  invitedBy: string;
  invitedByName: string;
  expiresAt: TimestampString;
}

export interface AdminUpsertMemberData {
  organizationMember_upsert: OrganizationMember_Key;
}

export interface AdminUpsertMemberPermissionData {
  organizationMemberPermission_upsert: OrganizationMemberPermission_Key;
}

export interface AdminUpsertMemberPermissionVariables {
  organizationId: UUIDString;
  userUid: string;
  permission: string;
  allowed: boolean;
}

export interface AdminUpsertMemberVariables {
  organizationId: UUIDString;
  userUid: string;
  name: string;
  email: string;
  role: string;
  permissionsJson: string;
  status: string;
  invitedBy?: string | null;
}

export interface AdminUpsertPlatformAdminData {
  platformAdmin_upsert: PlatformAdmin_Key;
}

export interface AdminUpsertPlatformAdminVariables {
  uid: string;
  email: string;
  name: string;
  active: boolean;
  updatedBy: string;
}

export interface AdminUpsertProjectMemberData {
  projectMember_upsert: ProjectMember_Key;
}

export interface AdminUpsertProjectMemberVariables {
  projectId: UUIDString;
  organizationId: UUIDString;
  userUid: string;
  roleTag: string;
}

export interface AdminUpsertRolePermissionData {
  organizationRolePermission_upsert: OrganizationRolePermission_Key;
}

export interface AdminUpsertRolePermissionVariables {
  organizationId: UUIDString;
  role: string;
  permission: string;
  allowed: boolean;
  updatedBy: string;
}

export interface AdminUpsertUserProfileData {
  userProfile_upsert: UserProfile_Key;
}

export interface AdminUpsertUserProfileVariables {
  uid: string;
  name: string;
  email: string;
  phone: string;
  status: string;
}

export interface AdminUpsertUserSecretKeyData {
  userSecretKey_upsert: UserSecretKey_Key;
}

export interface AdminUpsertUserSecretKeyVariables {
  userUid: string;
  provider: string;
  encryptedKey: string;
  iv: string;
  salt: string;
  authTag: string;
  keyVersion: number;
}

export interface AiAnalysis_Key {
  id: UUIDString;
  __typename?: 'AiAnalysis_Key';
}

export interface CreateAiAnalysisData {
  aiAnalysis_insert: AiAnalysis_Key;
}

export interface CreateAiAnalysisVariables {
  organizationId: UUIDString;
  leadId: UUIDString;
  projectId: UUIDString;
  title: string;
  sourceType: string;
  sourceFileName: string;
  language: string;
  provider: string;
  transcriptionModel?: string | null;
  analysisModel: string;
  transcriptJson: string;
  analysisJson: string;
  createdByName: string;
}

export interface CreateLeadData {
  lead_insert: Lead_Key;
}

export interface CreateLeadVariables {
  organizationId: UUIDString;
  name: string;
  companyName: string;
  contactPerson: string;
  email: string;
  phone: string;
  whatsapp: string;
  source: string;
  status: string;
  priority: string;
  assignedToUid?: string | null;
  assignedToName?: string | null;
  description: string;
  tagsJson: string;
}

export interface CreateMeetingData {
  meeting_insert: Meeting_Key;
}

export interface CreateMeetingVariables {
  organizationId: UUIDString;
  leadId?: UUIDString | null;
  leadName: string;
  projectId?: UUIDString | null;
  projectName: string;
  title: string;
  status: string;
  source: string;
  language: string;
  durationSeconds: number;
  provider: string;
  transcriptionModel?: string | null;
  analysisModel?: string | null;
  transcriptJson?: string | null;
  createdByName: string;
}

export interface CreateNotificationMessageData {
  notificationMessage_insert: NotificationMessage_Key;
}

export interface CreateNotificationMessageVariables {
  organizationId: UUIDString;
  recipientUid: string;
  recipientEmail: string;
  projectId?: UUIDString | null;
  entityType: string;
  entityId: string;
  subject: string;
  body: string;
  channel: string;
  deliveryStatus: string;
  errorMessage: string;
  senderUid: string;
  senderName: string;
}

export interface CreateProjectData {
  project_insert: Project_Key;
}

export interface CreateProjectPlanData {
  projectPlan_insert: ProjectPlan_Key;
}

export interface CreateProjectPlanVariables {
  organizationId: UUIDString;
  projectId: UUIDString;
  version: number;
  title: string;
  summary: string;
  planJson: string;
  sourceMeetingIdsJson: string;
  sourceAnalysisIdsJson: string;
  instructions: string;
  provider: string;
  model: string;
  generatedBy: string;
  parentPlanId?: UUIDString | null;
  createdBy: string;
  createdByName: string;
}

export interface CreateProjectVariables {
  organizationId: UUIDString;
  leadId: UUIDString;
  leadName: string;
  name: string;
  description: string;
  category: string;
  status: string;
  objectives: string;
  scope: string;
  deliverables: string;
  budget?: number | null;
  currency: string;
  timeline: string;
  technologiesJson: string;
}

export interface DeleteAiAnalysisData {
  aiAnalysis_delete?: AiAnalysis_Key | null;
}

export interface DeleteAiAnalysisVariables {
  id: UUIDString;
}

export interface DeleteLeadNoteData {
  leadNote_delete?: LeadNote_Key | null;
}

export interface DeleteLeadNoteVariables {
  id: UUIDString;
}

export interface DeleteMeetingData {
  meeting_delete?: Meeting_Key | null;
}

export interface DeleteMeetingVariables {
  id: UUIDString;
}

export interface GetLeadData {
  lead?: {
    id: UUIDString;
    organizationId: UUIDString;
    name: string;
    companyName: string;
    contactPerson: string;
    email: string;
    phone: string;
    whatsapp: string;
    source: string;
    status: string;
    priority: string;
    assignedToUid?: string | null;
    assignedToName?: string | null;
    description: string;
    tagsJson: string;
    archived: boolean;
    lastContactedAt?: TimestampString | null;
    createdBy: string;
    createdAt: TimestampString;
    updatedBy: string;
    updatedAt: TimestampString;
  } & Lead_Key;
}

export interface GetLeadVariables {
  id: UUIDString;
}

export interface GetMeetingData {
  meeting?: {
    id: UUIDString;
    organizationId: UUIDString;
    leadId?: UUIDString | null;
    leadName: string;
    projectId?: UUIDString | null;
    projectName: string;
    title: string;
    status: string;
    source: string;
    language: string;
    durationSeconds: number;
    analysisId?: UUIDString | null;
    summary: string;
    errorMessage: string;
    provider: string;
    transcriptionModel?: string | null;
    analysisModel?: string | null;
    audioStoragePath?: string | null;
    audioFileName?: string | null;
    audioMimeType?: string | null;
    audioBytes?: number | null;
    transcriptJson?: string | null;
    transcriptsJson?: string | null;
    analysisJson?: string | null;
    createdBy: string;
    createdByName: string;
    createdAt: TimestampString;
    updatedBy: string;
    updatedAt: TimestampString;
  } & Meeting_Key;
}

export interface GetMeetingVariables {
  id: UUIDString;
}

export interface GetMyOrgMemberData {
  organizationMember?: {
    organizationId: UUIDString;
    userUid: string;
    name: string;
    email: string;
    role: string;
    permissionsJson: string;
    status: string;
    invitedBy?: string | null;
    joinedAt: TimestampString;
    updatedAt: TimestampString;
  } & OrganizationMember_Key;
}

export interface GetMyOrgMemberVariables {
  organizationId: UUIDString;
}

export interface GetMyProfileData {
  userProfile?: {
    uid: string;
    name: string;
    email: string;
    phone: string;
    photoUrl?: string | null;
    status: string;
    themeMode: string;
    activeOrganizationId?: string | null;
    aiProvider: string;
    aiBaseUrl: string;
    aiTranscriptionModel: string;
    aiAnalysisModel: string;
    aiSpeechModel: string;
    createdAt: TimestampString;
    updatedAt: TimestampString;
  } & UserProfile_Key;
}

export interface GetOrganizationData {
  organization?: {
    id: UUIDString;
    name: string;
    slug: string;
    ownerId: string;
    logoUrl?: string | null;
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
    createdAt: TimestampString;
    updatedBy: string;
    updatedAt: TimestampString;
  } & Organization_Key;
}

export interface GetOrganizationVariables {
  id: UUIDString;
}

export interface GetProjectData {
  project?: {
    id: UUIDString;
    organizationId: UUIDString;
    leadId: UUIDString;
    leadName: string;
    name: string;
    description: string;
    category: string;
    status: string;
    objectives: string;
    scope: string;
    deliverables: string;
    budget?: number | null;
    currency: string;
    timeline: string;
    technologiesJson: string;
    assignedTeamJson: string;
    overview: string;
    overviewVersion: number;
    createdBy: string;
    createdAt: TimestampString;
    updatedBy: string;
    updatedAt: TimestampString;
  } & Project_Key;
}

export interface GetProjectPlanData {
  projectPlan?: {
    id: UUIDString;
    organizationId: UUIDString;
    projectId: UUIDString;
    version: number;
    title: string;
    summary: string;
    status: string;
    planJson: string;
    sourceMeetingIdsJson: string;
    sourceAnalysisIdsJson: string;
    instructions: string;
    provider: string;
    model: string;
    generatedBy: string;
    parentPlanId?: UUIDString | null;
    lastSentAt?: TimestampString | null;
    createdBy: string;
    createdByName: string;
    createdAt: TimestampString;
    updatedBy: string;
    updatedAt: TimestampString;
  } & ProjectPlan_Key;
}

export interface GetProjectPlanVariables {
  id: UUIDString;
}

export interface GetProjectVariables {
  id: UUIDString;
}

export interface Invitation_Key {
  id: string;
  __typename?: 'Invitation_Key';
}

export interface LeadNote_Key {
  id: UUIDString;
  __typename?: 'LeadNote_Key';
}

export interface Lead_Key {
  id: UUIDString;
  __typename?: 'Lead_Key';
}

export interface ListActivityLogsData {
  activityLogs: ({
    id: UUIDString;
    organizationId: UUIDString;
    action: string;
    entityType: string;
    entityId?: string | null;
    leadId?: string | null;
    projectId?: string | null;
    actorId?: string | null;
    actorName: string;
    summary: string;
    createdAt: TimestampString;
  } & ActivityLog_Key)[];
}

export interface ListActivityLogsVariables {
  organizationId: UUIDString;
}

export interface ListLeadNotesData {
  leadNotes: ({
    id: UUIDString;
    organizationId: UUIDString;
    leadId: UUIDString;
    content: string;
    authorId: string;
    authorName: string;
    createdAt: TimestampString;
  } & LeadNote_Key)[];
}

export interface ListLeadNotesVariables {
  leadId: UUIDString;
}

export interface ListLeadProjectsData {
  projects: ({
    id: UUIDString;
    organizationId: UUIDString;
    leadId: UUIDString;
    leadName: string;
    name: string;
    description: string;
    category: string;
    status: string;
    objectives: string;
    scope: string;
    deliverables: string;
    budget?: number | null;
    currency: string;
    timeline: string;
    technologiesJson: string;
    assignedTeamJson: string;
    overview: string;
    overviewVersion: number;
    createdBy: string;
    createdAt: TimestampString;
    updatedBy: string;
    updatedAt: TimestampString;
  } & Project_Key)[];
}

export interface ListLeadProjectsVariables {
  leadId: UUIDString;
}

export interface ListLeadsData {
  leads: ({
    id: UUIDString;
    organizationId: UUIDString;
    name: string;
    companyName: string;
    contactPerson: string;
    email: string;
    phone: string;
    whatsapp: string;
    source: string;
    status: string;
    priority: string;
    assignedToUid?: string | null;
    assignedToName?: string | null;
    description: string;
    tagsJson: string;
    archived: boolean;
    lastContactedAt?: TimestampString | null;
    createdBy: string;
    createdAt: TimestampString;
    updatedBy: string;
    updatedAt: TimestampString;
  } & Lead_Key)[];
}

export interface ListLeadsVariables {
  organizationId: UUIDString;
  archived: boolean;
}

export interface ListMyMembershipsData {
  organizationMembers: ({
    organization: {
      id: UUIDString;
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
    } & Organization_Key;
    role: string;
    permissionsJson: string;
    status: string;
    joinedAt: TimestampString;
  })[];
}

export interface ListMyNotificationsData {
  notificationMessages: ({
    id: UUIDString;
    projectId?: UUIDString | null;
    entityType: string;
    entityId: string;
    subject: string;
    body: string;
    channel: string;
    deliveryStatus: string;
    senderName: string;
    readAt?: TimestampString | null;
    createdAt: TimestampString;
  } & NotificationMessage_Key)[];
}

export interface ListMyNotificationsVariables {
  organizationId: UUIDString;
  recipientUid: string;
}

export interface ListMyPendingInvitationsData {
  invitations: ({
    id: string;
    organizationId: UUIDString;
    organizationName: string;
    email: string;
    role: string;
    status: string;
    invitedByName: string;
    createdAt: TimestampString;
    expiresAt: TimestampString;
  } & Invitation_Key)[];
}

export interface ListOrgInvitationsData {
  invitations: ({
    id: string;
    organizationId: UUIDString;
    organizationName: string;
    email: string;
    role: string;
    status: string;
    invitedBy: string;
    invitedByName: string;
    createdAt: TimestampString;
    expiresAt: TimestampString;
  } & Invitation_Key)[];
}

export interface ListOrgInvitationsVariables {
  organizationId: UUIDString;
}

export interface ListOrgMeetingsData {
  meetings: ({
    id: UUIDString;
    organizationId: UUIDString;
    leadId?: UUIDString | null;
    leadName: string;
    projectId?: UUIDString | null;
    projectName: string;
    title: string;
    status: string;
    source: string;
    language: string;
    durationSeconds: number;
    analysisId?: UUIDString | null;
    summary: string;
    errorMessage: string;
    provider: string;
    transcriptionModel?: string | null;
    analysisModel?: string | null;
    audioStoragePath?: string | null;
    audioFileName?: string | null;
    audioMimeType?: string | null;
    audioBytes?: number | null;
    transcriptJson?: string | null;
    transcriptsJson?: string | null;
    analysisJson?: string | null;
    createdBy: string;
    createdByName: string;
    createdAt: TimestampString;
    updatedBy: string;
    updatedAt: TimestampString;
  } & Meeting_Key)[];
}

export interface ListOrgMeetingsVariables {
  organizationId: UUIDString;
}

export interface ListOrgMembersData {
  organizationMembers: ({
    organizationId: UUIDString;
    userUid: string;
    name: string;
    email: string;
    role: string;
    permissionsJson: string;
    status: string;
    invitedBy?: string | null;
    joinedAt: TimestampString;
    updatedAt: TimestampString;
  } & OrganizationMember_Key)[];
}

export interface ListOrgMembersVariables {
  organizationId: UUIDString;
}

export interface ListOrgProjectsData {
  projects: ({
    id: UUIDString;
    organizationId: UUIDString;
    leadId: UUIDString;
    leadName: string;
    name: string;
    description: string;
    category: string;
    status: string;
    objectives: string;
    scope: string;
    deliverables: string;
    budget?: number | null;
    currency: string;
    timeline: string;
    technologiesJson: string;
    assignedTeamJson: string;
    overview: string;
    overviewVersion: number;
    createdBy: string;
    createdAt: TimestampString;
    updatedBy: string;
    updatedAt: TimestampString;
  } & Project_Key)[];
}

export interface ListOrgProjectsVariables {
  organizationId: UUIDString;
}

export interface ListProjectAnalysesData {
  aiAnalyses: ({
    id: UUIDString;
    organizationId: UUIDString;
    leadId?: UUIDString | null;
    projectId?: UUIDString | null;
    title: string;
    sourceType: string;
    sourceFileName: string;
    language: string;
    provider: string;
    transcriptionModel?: string | null;
    analysisModel: string;
    transcriptJson: string;
    analysisJson: string;
    createdBy: string;
    createdByName: string;
    createdAt: TimestampString;
  } & AiAnalysis_Key)[];
}

export interface ListProjectAnalysesVariables {
  projectId: UUIDString;
}

export interface ListProjectPlansData {
  projectPlans: ({
    id: UUIDString;
    organizationId: UUIDString;
    projectId: UUIDString;
    version: number;
    title: string;
    summary: string;
    status: string;
    provider: string;
    model: string;
    generatedBy: string;
    parentPlanId?: UUIDString | null;
    lastSentAt?: TimestampString | null;
    createdBy: string;
    createdByName: string;
    createdAt: TimestampString;
    updatedAt: TimestampString;
  } & ProjectPlan_Key)[];
}

export interface ListProjectPlansVariables {
  projectId: UUIDString;
}

export interface MeetingProcessingJob_Key {
  id: UUIDString;
  __typename?: 'MeetingProcessingJob_Key';
}

export interface Meeting_Key {
  id: UUIDString;
  __typename?: 'Meeting_Key';
}

export interface NotificationMessage_Key {
  id: UUIDString;
  __typename?: 'NotificationMessage_Key';
}

export interface OrganizationMemberPermission_Key {
  organizationId: UUIDString;
  userUid: string;
  permission: string;
  __typename?: 'OrganizationMemberPermission_Key';
}

export interface OrganizationMember_Key {
  organizationId: UUIDString;
  userUid: string;
  __typename?: 'OrganizationMember_Key';
}

export interface OrganizationRolePermission_Key {
  organizationId: UUIDString;
  role: string;
  permission: string;
  __typename?: 'OrganizationRolePermission_Key';
}

export interface Organization_Key {
  id: UUIDString;
  __typename?: 'Organization_Key';
}

export interface PlatformAdmin_Key {
  uid: string;
  __typename?: 'PlatformAdmin_Key';
}

export interface ProjectMember_Key {
  projectId: UUIDString;
  userUid: string;
  __typename?: 'ProjectMember_Key';
}

export interface ProjectPlan_Key {
  id: UUIDString;
  __typename?: 'ProjectPlan_Key';
}

export interface Project_Key {
  id: UUIDString;
  __typename?: 'Project_Key';
}

export interface UpdateLeadData {
  lead_update?: Lead_Key | null;
}

export interface UpdateLeadVariables {
  id: UUIDString;
  name?: string | null;
  companyName?: string | null;
  contactPerson?: string | null;
  email?: string | null;
  phone?: string | null;
  whatsapp?: string | null;
  source?: string | null;
  status?: string | null;
  priority?: string | null;
  assignedToUid?: string | null;
  assignedToName?: string | null;
  description?: string | null;
  tagsJson?: string | null;
  archived?: boolean | null;
}

export interface UpdateMeetingData {
  meeting_update?: Meeting_Key | null;
}

export interface UpdateMeetingVariables {
  id: UUIDString;
  title?: string | null;
  status?: string | null;
  leadId?: UUIDString | null;
  leadName?: string | null;
  projectId?: UUIDString | null;
  projectName?: string | null;
  analysisId?: UUIDString | null;
  summary?: string | null;
  errorMessage?: string | null;
  provider?: string | null;
  transcriptionModel?: string | null;
  analysisModel?: string | null;
  audioStoragePath?: string | null;
  audioFileName?: string | null;
  audioMimeType?: string | null;
  audioBytes?: number | null;
  transcriptJson?: string | null;
  transcriptsJson?: string | null;
  analysisJson?: string | null;
}

export interface UpdateMyPreferencesData {
  userProfile_update?: UserProfile_Key | null;
}

export interface UpdateMyPreferencesVariables {
  themeMode?: string | null;
  activeOrganizationId?: string | null;
  aiProvider?: string | null;
  aiBaseUrl?: string | null;
  aiTranscriptionModel?: string | null;
  aiAnalysisModel?: string | null;
  aiSpeechModel?: string | null;
}

export interface UpdateOrganizationProfileData {
  organization_update?: Organization_Key | null;
}

export interface UpdateOrganizationProfileVariables {
  id: UUIDString;
  name: string;
  industry: string;
  website: string;
  phone: string;
  address: string;
  description: string;
}

export interface UpdateProjectData {
  project_update?: Project_Key | null;
}

export interface UpdateProjectPlanStatusData {
  projectPlan_update?: ProjectPlan_Key | null;
}

export interface UpdateProjectPlanStatusVariables {
  id: UUIDString;
  status: string;
  title?: string | null;
  updatedBy: string;
}

export interface UpdateProjectVariables {
  id: UUIDString;
  name?: string | null;
  description?: string | null;
  category?: string | null;
  status?: string | null;
  objectives?: string | null;
  scope?: string | null;
  deliverables?: string | null;
  budget?: number | null;
  currency?: string | null;
  timeline?: string | null;
  technologiesJson?: string | null;
  assignedTeamJson?: string | null;
  overview?: string | null;
  overviewVersion?: number | null;
}

export interface UpsertMyProfileData {
  userProfile_upsert: UserProfile_Key;
}

export interface UpsertMyProfileVariables {
  name: string;
  email: string;
  phone: string;
  photoUrl?: string | null;
}

export interface UserProfile_Key {
  uid: string;
  __typename?: 'UserProfile_Key';
}

export interface UserSecretKey_Key {
  userUid: string;
  provider: string;
  __typename?: 'UserSecretKey_Key';
}

interface UpsertMyProfileRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: UpsertMyProfileVariables): MutationRef<UpsertMyProfileData, UpsertMyProfileVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: UpsertMyProfileVariables): MutationRef<UpsertMyProfileData, UpsertMyProfileVariables>;
  operationName: string;
}
export const upsertMyProfileRef: UpsertMyProfileRef;

export function upsertMyProfile(vars: UpsertMyProfileVariables): MutationPromise<UpsertMyProfileData, UpsertMyProfileVariables>;
export function upsertMyProfile(dc: DataConnect, vars: UpsertMyProfileVariables): MutationPromise<UpsertMyProfileData, UpsertMyProfileVariables>;

interface UpdateMyPreferencesRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars?: UpdateMyPreferencesVariables): MutationRef<UpdateMyPreferencesData, UpdateMyPreferencesVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars?: UpdateMyPreferencesVariables): MutationRef<UpdateMyPreferencesData, UpdateMyPreferencesVariables>;
  operationName: string;
}
export const updateMyPreferencesRef: UpdateMyPreferencesRef;

export function updateMyPreferences(vars?: UpdateMyPreferencesVariables): MutationPromise<UpdateMyPreferencesData, UpdateMyPreferencesVariables>;
export function updateMyPreferences(dc: DataConnect, vars?: UpdateMyPreferencesVariables): MutationPromise<UpdateMyPreferencesData, UpdateMyPreferencesVariables>;

interface UpdateOrganizationProfileRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: UpdateOrganizationProfileVariables): MutationRef<UpdateOrganizationProfileData, UpdateOrganizationProfileVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: UpdateOrganizationProfileVariables): MutationRef<UpdateOrganizationProfileData, UpdateOrganizationProfileVariables>;
  operationName: string;
}
export const updateOrganizationProfileRef: UpdateOrganizationProfileRef;

export function updateOrganizationProfile(vars: UpdateOrganizationProfileVariables): MutationPromise<UpdateOrganizationProfileData, UpdateOrganizationProfileVariables>;
export function updateOrganizationProfile(dc: DataConnect, vars: UpdateOrganizationProfileVariables): MutationPromise<UpdateOrganizationProfileData, UpdateOrganizationProfileVariables>;

interface CreateLeadRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: CreateLeadVariables): MutationRef<CreateLeadData, CreateLeadVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: CreateLeadVariables): MutationRef<CreateLeadData, CreateLeadVariables>;
  operationName: string;
}
export const createLeadRef: CreateLeadRef;

export function createLead(vars: CreateLeadVariables): MutationPromise<CreateLeadData, CreateLeadVariables>;
export function createLead(dc: DataConnect, vars: CreateLeadVariables): MutationPromise<CreateLeadData, CreateLeadVariables>;

interface UpdateLeadRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: UpdateLeadVariables): MutationRef<UpdateLeadData, UpdateLeadVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: UpdateLeadVariables): MutationRef<UpdateLeadData, UpdateLeadVariables>;
  operationName: string;
}
export const updateLeadRef: UpdateLeadRef;

export function updateLead(vars: UpdateLeadVariables): MutationPromise<UpdateLeadData, UpdateLeadVariables>;
export function updateLead(dc: DataConnect, vars: UpdateLeadVariables): MutationPromise<UpdateLeadData, UpdateLeadVariables>;

interface AddLeadNoteRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: AddLeadNoteVariables): MutationRef<AddLeadNoteData, AddLeadNoteVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: AddLeadNoteVariables): MutationRef<AddLeadNoteData, AddLeadNoteVariables>;
  operationName: string;
}
export const addLeadNoteRef: AddLeadNoteRef;

export function addLeadNote(vars: AddLeadNoteVariables): MutationPromise<AddLeadNoteData, AddLeadNoteVariables>;
export function addLeadNote(dc: DataConnect, vars: AddLeadNoteVariables): MutationPromise<AddLeadNoteData, AddLeadNoteVariables>;

interface DeleteLeadNoteRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: DeleteLeadNoteVariables): MutationRef<DeleteLeadNoteData, DeleteLeadNoteVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: DeleteLeadNoteVariables): MutationRef<DeleteLeadNoteData, DeleteLeadNoteVariables>;
  operationName: string;
}
export const deleteLeadNoteRef: DeleteLeadNoteRef;

export function deleteLeadNote(vars: DeleteLeadNoteVariables): MutationPromise<DeleteLeadNoteData, DeleteLeadNoteVariables>;
export function deleteLeadNote(dc: DataConnect, vars: DeleteLeadNoteVariables): MutationPromise<DeleteLeadNoteData, DeleteLeadNoteVariables>;

interface CreateProjectRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: CreateProjectVariables): MutationRef<CreateProjectData, CreateProjectVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: CreateProjectVariables): MutationRef<CreateProjectData, CreateProjectVariables>;
  operationName: string;
}
export const createProjectRef: CreateProjectRef;

export function createProject(vars: CreateProjectVariables): MutationPromise<CreateProjectData, CreateProjectVariables>;
export function createProject(dc: DataConnect, vars: CreateProjectVariables): MutationPromise<CreateProjectData, CreateProjectVariables>;

interface UpdateProjectRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: UpdateProjectVariables): MutationRef<UpdateProjectData, UpdateProjectVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: UpdateProjectVariables): MutationRef<UpdateProjectData, UpdateProjectVariables>;
  operationName: string;
}
export const updateProjectRef: UpdateProjectRef;

export function updateProject(vars: UpdateProjectVariables): MutationPromise<UpdateProjectData, UpdateProjectVariables>;
export function updateProject(dc: DataConnect, vars: UpdateProjectVariables): MutationPromise<UpdateProjectData, UpdateProjectVariables>;

interface CreateAiAnalysisRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: CreateAiAnalysisVariables): MutationRef<CreateAiAnalysisData, CreateAiAnalysisVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: CreateAiAnalysisVariables): MutationRef<CreateAiAnalysisData, CreateAiAnalysisVariables>;
  operationName: string;
}
export const createAiAnalysisRef: CreateAiAnalysisRef;

export function createAiAnalysis(vars: CreateAiAnalysisVariables): MutationPromise<CreateAiAnalysisData, CreateAiAnalysisVariables>;
export function createAiAnalysis(dc: DataConnect, vars: CreateAiAnalysisVariables): MutationPromise<CreateAiAnalysisData, CreateAiAnalysisVariables>;

interface DeleteAiAnalysisRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: DeleteAiAnalysisVariables): MutationRef<DeleteAiAnalysisData, DeleteAiAnalysisVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: DeleteAiAnalysisVariables): MutationRef<DeleteAiAnalysisData, DeleteAiAnalysisVariables>;
  operationName: string;
}
export const deleteAiAnalysisRef: DeleteAiAnalysisRef;

export function deleteAiAnalysis(vars: DeleteAiAnalysisVariables): MutationPromise<DeleteAiAnalysisData, DeleteAiAnalysisVariables>;
export function deleteAiAnalysis(dc: DataConnect, vars: DeleteAiAnalysisVariables): MutationPromise<DeleteAiAnalysisData, DeleteAiAnalysisVariables>;

interface CreateMeetingRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: CreateMeetingVariables): MutationRef<CreateMeetingData, CreateMeetingVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: CreateMeetingVariables): MutationRef<CreateMeetingData, CreateMeetingVariables>;
  operationName: string;
}
export const createMeetingRef: CreateMeetingRef;

export function createMeeting(vars: CreateMeetingVariables): MutationPromise<CreateMeetingData, CreateMeetingVariables>;
export function createMeeting(dc: DataConnect, vars: CreateMeetingVariables): MutationPromise<CreateMeetingData, CreateMeetingVariables>;

interface UpdateMeetingRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: UpdateMeetingVariables): MutationRef<UpdateMeetingData, UpdateMeetingVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: UpdateMeetingVariables): MutationRef<UpdateMeetingData, UpdateMeetingVariables>;
  operationName: string;
}
export const updateMeetingRef: UpdateMeetingRef;

export function updateMeeting(vars: UpdateMeetingVariables): MutationPromise<UpdateMeetingData, UpdateMeetingVariables>;
export function updateMeeting(dc: DataConnect, vars: UpdateMeetingVariables): MutationPromise<UpdateMeetingData, UpdateMeetingVariables>;

interface DeleteMeetingRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: DeleteMeetingVariables): MutationRef<DeleteMeetingData, DeleteMeetingVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: DeleteMeetingVariables): MutationRef<DeleteMeetingData, DeleteMeetingVariables>;
  operationName: string;
}
export const deleteMeetingRef: DeleteMeetingRef;

export function deleteMeeting(vars: DeleteMeetingVariables): MutationPromise<DeleteMeetingData, DeleteMeetingVariables>;
export function deleteMeeting(dc: DataConnect, vars: DeleteMeetingVariables): MutationPromise<DeleteMeetingData, DeleteMeetingVariables>;

interface AdminUpsertUserSecretKeyRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: AdminUpsertUserSecretKeyVariables): MutationRef<AdminUpsertUserSecretKeyData, AdminUpsertUserSecretKeyVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: AdminUpsertUserSecretKeyVariables): MutationRef<AdminUpsertUserSecretKeyData, AdminUpsertUserSecretKeyVariables>;
  operationName: string;
}
export const adminUpsertUserSecretKeyRef: AdminUpsertUserSecretKeyRef;

export function adminUpsertUserSecretKey(vars: AdminUpsertUserSecretKeyVariables): MutationPromise<AdminUpsertUserSecretKeyData, AdminUpsertUserSecretKeyVariables>;
export function adminUpsertUserSecretKey(dc: DataConnect, vars: AdminUpsertUserSecretKeyVariables): MutationPromise<AdminUpsertUserSecretKeyData, AdminUpsertUserSecretKeyVariables>;

interface AdminDeleteUserSecretKeyRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: AdminDeleteUserSecretKeyVariables): MutationRef<AdminDeleteUserSecretKeyData, AdminDeleteUserSecretKeyVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: AdminDeleteUserSecretKeyVariables): MutationRef<AdminDeleteUserSecretKeyData, AdminDeleteUserSecretKeyVariables>;
  operationName: string;
}
export const adminDeleteUserSecretKeyRef: AdminDeleteUserSecretKeyRef;

export function adminDeleteUserSecretKey(vars: AdminDeleteUserSecretKeyVariables): MutationPromise<AdminDeleteUserSecretKeyData, AdminDeleteUserSecretKeyVariables>;
export function adminDeleteUserSecretKey(dc: DataConnect, vars: AdminDeleteUserSecretKeyVariables): MutationPromise<AdminDeleteUserSecretKeyData, AdminDeleteUserSecretKeyVariables>;

interface AdminUpsertUserProfileRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: AdminUpsertUserProfileVariables): MutationRef<AdminUpsertUserProfileData, AdminUpsertUserProfileVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: AdminUpsertUserProfileVariables): MutationRef<AdminUpsertUserProfileData, AdminUpsertUserProfileVariables>;
  operationName: string;
}
export const adminUpsertUserProfileRef: AdminUpsertUserProfileRef;

export function adminUpsertUserProfile(vars: AdminUpsertUserProfileVariables): MutationPromise<AdminUpsertUserProfileData, AdminUpsertUserProfileVariables>;
export function adminUpsertUserProfile(dc: DataConnect, vars: AdminUpsertUserProfileVariables): MutationPromise<AdminUpsertUserProfileData, AdminUpsertUserProfileVariables>;

interface AdminUpsertPlatformAdminRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: AdminUpsertPlatformAdminVariables): MutationRef<AdminUpsertPlatformAdminData, AdminUpsertPlatformAdminVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: AdminUpsertPlatformAdminVariables): MutationRef<AdminUpsertPlatformAdminData, AdminUpsertPlatformAdminVariables>;
  operationName: string;
}
export const adminUpsertPlatformAdminRef: AdminUpsertPlatformAdminRef;

export function adminUpsertPlatformAdmin(vars: AdminUpsertPlatformAdminVariables): MutationPromise<AdminUpsertPlatformAdminData, AdminUpsertPlatformAdminVariables>;
export function adminUpsertPlatformAdmin(dc: DataConnect, vars: AdminUpsertPlatformAdminVariables): MutationPromise<AdminUpsertPlatformAdminData, AdminUpsertPlatformAdminVariables>;

interface AdminCreateOrganizationRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: AdminCreateOrganizationVariables): MutationRef<AdminCreateOrganizationData, AdminCreateOrganizationVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: AdminCreateOrganizationVariables): MutationRef<AdminCreateOrganizationData, AdminCreateOrganizationVariables>;
  operationName: string;
}
export const adminCreateOrganizationRef: AdminCreateOrganizationRef;

export function adminCreateOrganization(vars: AdminCreateOrganizationVariables): MutationPromise<AdminCreateOrganizationData, AdminCreateOrganizationVariables>;
export function adminCreateOrganization(dc: DataConnect, vars: AdminCreateOrganizationVariables): MutationPromise<AdminCreateOrganizationData, AdminCreateOrganizationVariables>;

interface AdminUpdateOrganizationRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: AdminUpdateOrganizationVariables): MutationRef<AdminUpdateOrganizationData, AdminUpdateOrganizationVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: AdminUpdateOrganizationVariables): MutationRef<AdminUpdateOrganizationData, AdminUpdateOrganizationVariables>;
  operationName: string;
}
export const adminUpdateOrganizationRef: AdminUpdateOrganizationRef;

export function adminUpdateOrganization(vars: AdminUpdateOrganizationVariables): MutationPromise<AdminUpdateOrganizationData, AdminUpdateOrganizationVariables>;
export function adminUpdateOrganization(dc: DataConnect, vars: AdminUpdateOrganizationVariables): MutationPromise<AdminUpdateOrganizationData, AdminUpdateOrganizationVariables>;

interface AdminUpsertMemberRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: AdminUpsertMemberVariables): MutationRef<AdminUpsertMemberData, AdminUpsertMemberVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: AdminUpsertMemberVariables): MutationRef<AdminUpsertMemberData, AdminUpsertMemberVariables>;
  operationName: string;
}
export const adminUpsertMemberRef: AdminUpsertMemberRef;

export function adminUpsertMember(vars: AdminUpsertMemberVariables): MutationPromise<AdminUpsertMemberData, AdminUpsertMemberVariables>;
export function adminUpsertMember(dc: DataConnect, vars: AdminUpsertMemberVariables): MutationPromise<AdminUpsertMemberData, AdminUpsertMemberVariables>;

interface AdminDeleteMemberRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: AdminDeleteMemberVariables): MutationRef<AdminDeleteMemberData, AdminDeleteMemberVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: AdminDeleteMemberVariables): MutationRef<AdminDeleteMemberData, AdminDeleteMemberVariables>;
  operationName: string;
}
export const adminDeleteMemberRef: AdminDeleteMemberRef;

export function adminDeleteMember(vars: AdminDeleteMemberVariables): MutationPromise<AdminDeleteMemberData, AdminDeleteMemberVariables>;
export function adminDeleteMember(dc: DataConnect, vars: AdminDeleteMemberVariables): MutationPromise<AdminDeleteMemberData, AdminDeleteMemberVariables>;

interface AdminUpsertInvitationRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: AdminUpsertInvitationVariables): MutationRef<AdminUpsertInvitationData, AdminUpsertInvitationVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: AdminUpsertInvitationVariables): MutationRef<AdminUpsertInvitationData, AdminUpsertInvitationVariables>;
  operationName: string;
}
export const adminUpsertInvitationRef: AdminUpsertInvitationRef;

export function adminUpsertInvitation(vars: AdminUpsertInvitationVariables): MutationPromise<AdminUpsertInvitationData, AdminUpsertInvitationVariables>;
export function adminUpsertInvitation(dc: DataConnect, vars: AdminUpsertInvitationVariables): MutationPromise<AdminUpsertInvitationData, AdminUpsertInvitationVariables>;

interface AdminUpdateInvitationStatusRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: AdminUpdateInvitationStatusVariables): MutationRef<AdminUpdateInvitationStatusData, AdminUpdateInvitationStatusVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: AdminUpdateInvitationStatusVariables): MutationRef<AdminUpdateInvitationStatusData, AdminUpdateInvitationStatusVariables>;
  operationName: string;
}
export const adminUpdateInvitationStatusRef: AdminUpdateInvitationStatusRef;

export function adminUpdateInvitationStatus(vars: AdminUpdateInvitationStatusVariables): MutationPromise<AdminUpdateInvitationStatusData, AdminUpdateInvitationStatusVariables>;
export function adminUpdateInvitationStatus(dc: DataConnect, vars: AdminUpdateInvitationStatusVariables): MutationPromise<AdminUpdateInvitationStatusData, AdminUpdateInvitationStatusVariables>;

interface AdminInsertActivityLogRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: AdminInsertActivityLogVariables): MutationRef<AdminInsertActivityLogData, AdminInsertActivityLogVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: AdminInsertActivityLogVariables): MutationRef<AdminInsertActivityLogData, AdminInsertActivityLogVariables>;
  operationName: string;
}
export const adminInsertActivityLogRef: AdminInsertActivityLogRef;

export function adminInsertActivityLog(vars: AdminInsertActivityLogVariables): MutationPromise<AdminInsertActivityLogData, AdminInsertActivityLogVariables>;
export function adminInsertActivityLog(dc: DataConnect, vars: AdminInsertActivityLogVariables): MutationPromise<AdminInsertActivityLogData, AdminInsertActivityLogVariables>;

interface AdminDeleteLeadCascadeRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: AdminDeleteLeadCascadeVariables): MutationRef<AdminDeleteLeadCascadeData, AdminDeleteLeadCascadeVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: AdminDeleteLeadCascadeVariables): MutationRef<AdminDeleteLeadCascadeData, AdminDeleteLeadCascadeVariables>;
  operationName: string;
}
export const adminDeleteLeadCascadeRef: AdminDeleteLeadCascadeRef;

export function adminDeleteLeadCascade(vars: AdminDeleteLeadCascadeVariables): MutationPromise<AdminDeleteLeadCascadeData, AdminDeleteLeadCascadeVariables>;
export function adminDeleteLeadCascade(dc: DataConnect, vars: AdminDeleteLeadCascadeVariables): MutationPromise<AdminDeleteLeadCascadeData, AdminDeleteLeadCascadeVariables>;

interface AdminDeleteProjectCascadeRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: AdminDeleteProjectCascadeVariables): MutationRef<AdminDeleteProjectCascadeData, AdminDeleteProjectCascadeVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: AdminDeleteProjectCascadeVariables): MutationRef<AdminDeleteProjectCascadeData, AdminDeleteProjectCascadeVariables>;
  operationName: string;
}
export const adminDeleteProjectCascadeRef: AdminDeleteProjectCascadeRef;

export function adminDeleteProjectCascade(vars: AdminDeleteProjectCascadeVariables): MutationPromise<AdminDeleteProjectCascadeData, AdminDeleteProjectCascadeVariables>;
export function adminDeleteProjectCascade(dc: DataConnect, vars: AdminDeleteProjectCascadeVariables): MutationPromise<AdminDeleteProjectCascadeData, AdminDeleteProjectCascadeVariables>;

interface AdminInsertMeetingJobRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: AdminInsertMeetingJobVariables): MutationRef<AdminInsertMeetingJobData, AdminInsertMeetingJobVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: AdminInsertMeetingJobVariables): MutationRef<AdminInsertMeetingJobData, AdminInsertMeetingJobVariables>;
  operationName: string;
}
export const adminInsertMeetingJobRef: AdminInsertMeetingJobRef;

export function adminInsertMeetingJob(vars: AdminInsertMeetingJobVariables): MutationPromise<AdminInsertMeetingJobData, AdminInsertMeetingJobVariables>;
export function adminInsertMeetingJob(dc: DataConnect, vars: AdminInsertMeetingJobVariables): MutationPromise<AdminInsertMeetingJobData, AdminInsertMeetingJobVariables>;

interface AdminUpdateMeetingJobRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: AdminUpdateMeetingJobVariables): MutationRef<AdminUpdateMeetingJobData, AdminUpdateMeetingJobVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: AdminUpdateMeetingJobVariables): MutationRef<AdminUpdateMeetingJobData, AdminUpdateMeetingJobVariables>;
  operationName: string;
}
export const adminUpdateMeetingJobRef: AdminUpdateMeetingJobRef;

export function adminUpdateMeetingJob(vars: AdminUpdateMeetingJobVariables): MutationPromise<AdminUpdateMeetingJobData, AdminUpdateMeetingJobVariables>;
export function adminUpdateMeetingJob(dc: DataConnect, vars: AdminUpdateMeetingJobVariables): MutationPromise<AdminUpdateMeetingJobData, AdminUpdateMeetingJobVariables>;

interface AdminUpsertRolePermissionRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: AdminUpsertRolePermissionVariables): MutationRef<AdminUpsertRolePermissionData, AdminUpsertRolePermissionVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: AdminUpsertRolePermissionVariables): MutationRef<AdminUpsertRolePermissionData, AdminUpsertRolePermissionVariables>;
  operationName: string;
}
export const adminUpsertRolePermissionRef: AdminUpsertRolePermissionRef;

export function adminUpsertRolePermission(vars: AdminUpsertRolePermissionVariables): MutationPromise<AdminUpsertRolePermissionData, AdminUpsertRolePermissionVariables>;
export function adminUpsertRolePermission(dc: DataConnect, vars: AdminUpsertRolePermissionVariables): MutationPromise<AdminUpsertRolePermissionData, AdminUpsertRolePermissionVariables>;

interface AdminUpsertMemberPermissionRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: AdminUpsertMemberPermissionVariables): MutationRef<AdminUpsertMemberPermissionData, AdminUpsertMemberPermissionVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: AdminUpsertMemberPermissionVariables): MutationRef<AdminUpsertMemberPermissionData, AdminUpsertMemberPermissionVariables>;
  operationName: string;
}
export const adminUpsertMemberPermissionRef: AdminUpsertMemberPermissionRef;

export function adminUpsertMemberPermission(vars: AdminUpsertMemberPermissionVariables): MutationPromise<AdminUpsertMemberPermissionData, AdminUpsertMemberPermissionVariables>;
export function adminUpsertMemberPermission(dc: DataConnect, vars: AdminUpsertMemberPermissionVariables): MutationPromise<AdminUpsertMemberPermissionData, AdminUpsertMemberPermissionVariables>;

interface AdminUpsertProjectMemberRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: AdminUpsertProjectMemberVariables): MutationRef<AdminUpsertProjectMemberData, AdminUpsertProjectMemberVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: AdminUpsertProjectMemberVariables): MutationRef<AdminUpsertProjectMemberData, AdminUpsertProjectMemberVariables>;
  operationName: string;
}
export const adminUpsertProjectMemberRef: AdminUpsertProjectMemberRef;

export function adminUpsertProjectMember(vars: AdminUpsertProjectMemberVariables): MutationPromise<AdminUpsertProjectMemberData, AdminUpsertProjectMemberVariables>;
export function adminUpsertProjectMember(dc: DataConnect, vars: AdminUpsertProjectMemberVariables): MutationPromise<AdminUpsertProjectMemberData, AdminUpsertProjectMemberVariables>;

interface CreateProjectPlanRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: CreateProjectPlanVariables): MutationRef<CreateProjectPlanData, CreateProjectPlanVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: CreateProjectPlanVariables): MutationRef<CreateProjectPlanData, CreateProjectPlanVariables>;
  operationName: string;
}
export const createProjectPlanRef: CreateProjectPlanRef;

export function createProjectPlan(vars: CreateProjectPlanVariables): MutationPromise<CreateProjectPlanData, CreateProjectPlanVariables>;
export function createProjectPlan(dc: DataConnect, vars: CreateProjectPlanVariables): MutationPromise<CreateProjectPlanData, CreateProjectPlanVariables>;

interface UpdateProjectPlanStatusRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: UpdateProjectPlanStatusVariables): MutationRef<UpdateProjectPlanStatusData, UpdateProjectPlanStatusVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: UpdateProjectPlanStatusVariables): MutationRef<UpdateProjectPlanStatusData, UpdateProjectPlanStatusVariables>;
  operationName: string;
}
export const updateProjectPlanStatusRef: UpdateProjectPlanStatusRef;

export function updateProjectPlanStatus(vars: UpdateProjectPlanStatusVariables): MutationPromise<UpdateProjectPlanStatusData, UpdateProjectPlanStatusVariables>;
export function updateProjectPlanStatus(dc: DataConnect, vars: UpdateProjectPlanStatusVariables): MutationPromise<UpdateProjectPlanStatusData, UpdateProjectPlanStatusVariables>;

interface CreateNotificationMessageRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: CreateNotificationMessageVariables): MutationRef<CreateNotificationMessageData, CreateNotificationMessageVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: CreateNotificationMessageVariables): MutationRef<CreateNotificationMessageData, CreateNotificationMessageVariables>;
  operationName: string;
}
export const createNotificationMessageRef: CreateNotificationMessageRef;

export function createNotificationMessage(vars: CreateNotificationMessageVariables): MutationPromise<CreateNotificationMessageData, CreateNotificationMessageVariables>;
export function createNotificationMessage(dc: DataConnect, vars: CreateNotificationMessageVariables): MutationPromise<CreateNotificationMessageData, CreateNotificationMessageVariables>;

interface GetMyProfileRef {
  /* Allow users to create refs without passing in DataConnect */
  (): QueryRef<GetMyProfileData, undefined>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect): QueryRef<GetMyProfileData, undefined>;
  operationName: string;
}
export const getMyProfileRef: GetMyProfileRef;

export function getMyProfile(options?: ExecuteQueryOptions): QueryPromise<GetMyProfileData, undefined>;
export function getMyProfile(dc: DataConnect, options?: ExecuteQueryOptions): QueryPromise<GetMyProfileData, undefined>;

interface ListMyMembershipsRef {
  /* Allow users to create refs without passing in DataConnect */
  (): QueryRef<ListMyMembershipsData, undefined>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect): QueryRef<ListMyMembershipsData, undefined>;
  operationName: string;
}
export const listMyMembershipsRef: ListMyMembershipsRef;

export function listMyMemberships(options?: ExecuteQueryOptions): QueryPromise<ListMyMembershipsData, undefined>;
export function listMyMemberships(dc: DataConnect, options?: ExecuteQueryOptions): QueryPromise<ListMyMembershipsData, undefined>;

interface ListMyPendingInvitationsRef {
  /* Allow users to create refs without passing in DataConnect */
  (): QueryRef<ListMyPendingInvitationsData, undefined>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect): QueryRef<ListMyPendingInvitationsData, undefined>;
  operationName: string;
}
export const listMyPendingInvitationsRef: ListMyPendingInvitationsRef;

export function listMyPendingInvitations(options?: ExecuteQueryOptions): QueryPromise<ListMyPendingInvitationsData, undefined>;
export function listMyPendingInvitations(dc: DataConnect, options?: ExecuteQueryOptions): QueryPromise<ListMyPendingInvitationsData, undefined>;

interface GetOrganizationRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetOrganizationVariables): QueryRef<GetOrganizationData, GetOrganizationVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: GetOrganizationVariables): QueryRef<GetOrganizationData, GetOrganizationVariables>;
  operationName: string;
}
export const getOrganizationRef: GetOrganizationRef;

export function getOrganization(vars: GetOrganizationVariables, options?: ExecuteQueryOptions): QueryPromise<GetOrganizationData, GetOrganizationVariables>;
export function getOrganization(dc: DataConnect, vars: GetOrganizationVariables, options?: ExecuteQueryOptions): QueryPromise<GetOrganizationData, GetOrganizationVariables>;

interface GetMyOrgMemberRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetMyOrgMemberVariables): QueryRef<GetMyOrgMemberData, GetMyOrgMemberVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: GetMyOrgMemberVariables): QueryRef<GetMyOrgMemberData, GetMyOrgMemberVariables>;
  operationName: string;
}
export const getMyOrgMemberRef: GetMyOrgMemberRef;

export function getMyOrgMember(vars: GetMyOrgMemberVariables, options?: ExecuteQueryOptions): QueryPromise<GetMyOrgMemberData, GetMyOrgMemberVariables>;
export function getMyOrgMember(dc: DataConnect, vars: GetMyOrgMemberVariables, options?: ExecuteQueryOptions): QueryPromise<GetMyOrgMemberData, GetMyOrgMemberVariables>;

interface ListOrgMembersRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: ListOrgMembersVariables): QueryRef<ListOrgMembersData, ListOrgMembersVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: ListOrgMembersVariables): QueryRef<ListOrgMembersData, ListOrgMembersVariables>;
  operationName: string;
}
export const listOrgMembersRef: ListOrgMembersRef;

export function listOrgMembers(vars: ListOrgMembersVariables, options?: ExecuteQueryOptions): QueryPromise<ListOrgMembersData, ListOrgMembersVariables>;
export function listOrgMembers(dc: DataConnect, vars: ListOrgMembersVariables, options?: ExecuteQueryOptions): QueryPromise<ListOrgMembersData, ListOrgMembersVariables>;

interface ListOrgInvitationsRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: ListOrgInvitationsVariables): QueryRef<ListOrgInvitationsData, ListOrgInvitationsVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: ListOrgInvitationsVariables): QueryRef<ListOrgInvitationsData, ListOrgInvitationsVariables>;
  operationName: string;
}
export const listOrgInvitationsRef: ListOrgInvitationsRef;

export function listOrgInvitations(vars: ListOrgInvitationsVariables, options?: ExecuteQueryOptions): QueryPromise<ListOrgInvitationsData, ListOrgInvitationsVariables>;
export function listOrgInvitations(dc: DataConnect, vars: ListOrgInvitationsVariables, options?: ExecuteQueryOptions): QueryPromise<ListOrgInvitationsData, ListOrgInvitationsVariables>;

interface ListLeadsRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: ListLeadsVariables): QueryRef<ListLeadsData, ListLeadsVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: ListLeadsVariables): QueryRef<ListLeadsData, ListLeadsVariables>;
  operationName: string;
}
export const listLeadsRef: ListLeadsRef;

export function listLeads(vars: ListLeadsVariables, options?: ExecuteQueryOptions): QueryPromise<ListLeadsData, ListLeadsVariables>;
export function listLeads(dc: DataConnect, vars: ListLeadsVariables, options?: ExecuteQueryOptions): QueryPromise<ListLeadsData, ListLeadsVariables>;

interface GetLeadRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetLeadVariables): QueryRef<GetLeadData, GetLeadVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: GetLeadVariables): QueryRef<GetLeadData, GetLeadVariables>;
  operationName: string;
}
export const getLeadRef: GetLeadRef;

export function getLead(vars: GetLeadVariables, options?: ExecuteQueryOptions): QueryPromise<GetLeadData, GetLeadVariables>;
export function getLead(dc: DataConnect, vars: GetLeadVariables, options?: ExecuteQueryOptions): QueryPromise<GetLeadData, GetLeadVariables>;

interface ListLeadNotesRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: ListLeadNotesVariables): QueryRef<ListLeadNotesData, ListLeadNotesVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: ListLeadNotesVariables): QueryRef<ListLeadNotesData, ListLeadNotesVariables>;
  operationName: string;
}
export const listLeadNotesRef: ListLeadNotesRef;

export function listLeadNotes(vars: ListLeadNotesVariables, options?: ExecuteQueryOptions): QueryPromise<ListLeadNotesData, ListLeadNotesVariables>;
export function listLeadNotes(dc: DataConnect, vars: ListLeadNotesVariables, options?: ExecuteQueryOptions): QueryPromise<ListLeadNotesData, ListLeadNotesVariables>;

interface ListOrgProjectsRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: ListOrgProjectsVariables): QueryRef<ListOrgProjectsData, ListOrgProjectsVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: ListOrgProjectsVariables): QueryRef<ListOrgProjectsData, ListOrgProjectsVariables>;
  operationName: string;
}
export const listOrgProjectsRef: ListOrgProjectsRef;

export function listOrgProjects(vars: ListOrgProjectsVariables, options?: ExecuteQueryOptions): QueryPromise<ListOrgProjectsData, ListOrgProjectsVariables>;
export function listOrgProjects(dc: DataConnect, vars: ListOrgProjectsVariables, options?: ExecuteQueryOptions): QueryPromise<ListOrgProjectsData, ListOrgProjectsVariables>;

interface ListLeadProjectsRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: ListLeadProjectsVariables): QueryRef<ListLeadProjectsData, ListLeadProjectsVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: ListLeadProjectsVariables): QueryRef<ListLeadProjectsData, ListLeadProjectsVariables>;
  operationName: string;
}
export const listLeadProjectsRef: ListLeadProjectsRef;

export function listLeadProjects(vars: ListLeadProjectsVariables, options?: ExecuteQueryOptions): QueryPromise<ListLeadProjectsData, ListLeadProjectsVariables>;
export function listLeadProjects(dc: DataConnect, vars: ListLeadProjectsVariables, options?: ExecuteQueryOptions): QueryPromise<ListLeadProjectsData, ListLeadProjectsVariables>;

interface GetProjectRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetProjectVariables): QueryRef<GetProjectData, GetProjectVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: GetProjectVariables): QueryRef<GetProjectData, GetProjectVariables>;
  operationName: string;
}
export const getProjectRef: GetProjectRef;

export function getProject(vars: GetProjectVariables, options?: ExecuteQueryOptions): QueryPromise<GetProjectData, GetProjectVariables>;
export function getProject(dc: DataConnect, vars: GetProjectVariables, options?: ExecuteQueryOptions): QueryPromise<GetProjectData, GetProjectVariables>;

interface ListProjectAnalysesRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: ListProjectAnalysesVariables): QueryRef<ListProjectAnalysesData, ListProjectAnalysesVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: ListProjectAnalysesVariables): QueryRef<ListProjectAnalysesData, ListProjectAnalysesVariables>;
  operationName: string;
}
export const listProjectAnalysesRef: ListProjectAnalysesRef;

export function listProjectAnalyses(vars: ListProjectAnalysesVariables, options?: ExecuteQueryOptions): QueryPromise<ListProjectAnalysesData, ListProjectAnalysesVariables>;
export function listProjectAnalyses(dc: DataConnect, vars: ListProjectAnalysesVariables, options?: ExecuteQueryOptions): QueryPromise<ListProjectAnalysesData, ListProjectAnalysesVariables>;

interface ListOrgMeetingsRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: ListOrgMeetingsVariables): QueryRef<ListOrgMeetingsData, ListOrgMeetingsVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: ListOrgMeetingsVariables): QueryRef<ListOrgMeetingsData, ListOrgMeetingsVariables>;
  operationName: string;
}
export const listOrgMeetingsRef: ListOrgMeetingsRef;

export function listOrgMeetings(vars: ListOrgMeetingsVariables, options?: ExecuteQueryOptions): QueryPromise<ListOrgMeetingsData, ListOrgMeetingsVariables>;
export function listOrgMeetings(dc: DataConnect, vars: ListOrgMeetingsVariables, options?: ExecuteQueryOptions): QueryPromise<ListOrgMeetingsData, ListOrgMeetingsVariables>;

interface GetMeetingRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetMeetingVariables): QueryRef<GetMeetingData, GetMeetingVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: GetMeetingVariables): QueryRef<GetMeetingData, GetMeetingVariables>;
  operationName: string;
}
export const getMeetingRef: GetMeetingRef;

export function getMeeting(vars: GetMeetingVariables, options?: ExecuteQueryOptions): QueryPromise<GetMeetingData, GetMeetingVariables>;
export function getMeeting(dc: DataConnect, vars: GetMeetingVariables, options?: ExecuteQueryOptions): QueryPromise<GetMeetingData, GetMeetingVariables>;

interface ListActivityLogsRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: ListActivityLogsVariables): QueryRef<ListActivityLogsData, ListActivityLogsVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: ListActivityLogsVariables): QueryRef<ListActivityLogsData, ListActivityLogsVariables>;
  operationName: string;
}
export const listActivityLogsRef: ListActivityLogsRef;

export function listActivityLogs(vars: ListActivityLogsVariables, options?: ExecuteQueryOptions): QueryPromise<ListActivityLogsData, ListActivityLogsVariables>;
export function listActivityLogs(dc: DataConnect, vars: ListActivityLogsVariables, options?: ExecuteQueryOptions): QueryPromise<ListActivityLogsData, ListActivityLogsVariables>;

interface AdminListUserSecretKeysRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: AdminListUserSecretKeysVariables): QueryRef<AdminListUserSecretKeysData, AdminListUserSecretKeysVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: AdminListUserSecretKeysVariables): QueryRef<AdminListUserSecretKeysData, AdminListUserSecretKeysVariables>;
  operationName: string;
}
export const adminListUserSecretKeysRef: AdminListUserSecretKeysRef;

export function adminListUserSecretKeys(vars: AdminListUserSecretKeysVariables, options?: ExecuteQueryOptions): QueryPromise<AdminListUserSecretKeysData, AdminListUserSecretKeysVariables>;
export function adminListUserSecretKeys(dc: DataConnect, vars: AdminListUserSecretKeysVariables, options?: ExecuteQueryOptions): QueryPromise<AdminListUserSecretKeysData, AdminListUserSecretKeysVariables>;

interface AdminPlatformSnapshotRef {
  /* Allow users to create refs without passing in DataConnect */
  (): QueryRef<AdminPlatformSnapshotData, undefined>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect): QueryRef<AdminPlatformSnapshotData, undefined>;
  operationName: string;
}
export const adminPlatformSnapshotRef: AdminPlatformSnapshotRef;

export function adminPlatformSnapshot(options?: ExecuteQueryOptions): QueryPromise<AdminPlatformSnapshotData, undefined>;
export function adminPlatformSnapshot(dc: DataConnect, options?: ExecuteQueryOptions): QueryPromise<AdminPlatformSnapshotData, undefined>;

interface AdminPlatformCountsRef {
  /* Allow users to create refs without passing in DataConnect */
  (): QueryRef<AdminPlatformCountsData, undefined>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect): QueryRef<AdminPlatformCountsData, undefined>;
  operationName: string;
}
export const adminPlatformCountsRef: AdminPlatformCountsRef;

export function adminPlatformCounts(options?: ExecuteQueryOptions): QueryPromise<AdminPlatformCountsData, undefined>;
export function adminPlatformCounts(dc: DataConnect, options?: ExecuteQueryOptions): QueryPromise<AdminPlatformCountsData, undefined>;

interface AdminListOrganizationsPageRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: AdminListOrganizationsPageVariables): QueryRef<AdminListOrganizationsPageData, AdminListOrganizationsPageVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: AdminListOrganizationsPageVariables): QueryRef<AdminListOrganizationsPageData, AdminListOrganizationsPageVariables>;
  operationName: string;
}
export const adminListOrganizationsPageRef: AdminListOrganizationsPageRef;

export function adminListOrganizationsPage(vars: AdminListOrganizationsPageVariables, options?: ExecuteQueryOptions): QueryPromise<AdminListOrganizationsPageData, AdminListOrganizationsPageVariables>;
export function adminListOrganizationsPage(dc: DataConnect, vars: AdminListOrganizationsPageVariables, options?: ExecuteQueryOptions): QueryPromise<AdminListOrganizationsPageData, AdminListOrganizationsPageVariables>;

interface AdminListMeetingsPageRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: AdminListMeetingsPageVariables): QueryRef<AdminListMeetingsPageData, AdminListMeetingsPageVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: AdminListMeetingsPageVariables): QueryRef<AdminListMeetingsPageData, AdminListMeetingsPageVariables>;
  operationName: string;
}
export const adminListMeetingsPageRef: AdminListMeetingsPageRef;

export function adminListMeetingsPage(vars: AdminListMeetingsPageVariables, options?: ExecuteQueryOptions): QueryPromise<AdminListMeetingsPageData, AdminListMeetingsPageVariables>;
export function adminListMeetingsPage(dc: DataConnect, vars: AdminListMeetingsPageVariables, options?: ExecuteQueryOptions): QueryPromise<AdminListMeetingsPageData, AdminListMeetingsPageVariables>;

interface AdminGetMeetingJobRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: AdminGetMeetingJobVariables): QueryRef<AdminGetMeetingJobData, AdminGetMeetingJobVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: AdminGetMeetingJobVariables): QueryRef<AdminGetMeetingJobData, AdminGetMeetingJobVariables>;
  operationName: string;
}
export const adminGetMeetingJobRef: AdminGetMeetingJobRef;

export function adminGetMeetingJob(vars: AdminGetMeetingJobVariables, options?: ExecuteQueryOptions): QueryPromise<AdminGetMeetingJobData, AdminGetMeetingJobVariables>;
export function adminGetMeetingJob(dc: DataConnect, vars: AdminGetMeetingJobVariables, options?: ExecuteQueryOptions): QueryPromise<AdminGetMeetingJobData, AdminGetMeetingJobVariables>;

interface AdminFindMeetingJobByKeyRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: AdminFindMeetingJobByKeyVariables): QueryRef<AdminFindMeetingJobByKeyData, AdminFindMeetingJobByKeyVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: AdminFindMeetingJobByKeyVariables): QueryRef<AdminFindMeetingJobByKeyData, AdminFindMeetingJobByKeyVariables>;
  operationName: string;
}
export const adminFindMeetingJobByKeyRef: AdminFindMeetingJobByKeyRef;

export function adminFindMeetingJobByKey(vars: AdminFindMeetingJobByKeyVariables, options?: ExecuteQueryOptions): QueryPromise<AdminFindMeetingJobByKeyData, AdminFindMeetingJobByKeyVariables>;
export function adminFindMeetingJobByKey(dc: DataConnect, vars: AdminFindMeetingJobByKeyVariables, options?: ExecuteQueryOptions): QueryPromise<AdminFindMeetingJobByKeyData, AdminFindMeetingJobByKeyVariables>;

interface ListProjectPlansRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: ListProjectPlansVariables): QueryRef<ListProjectPlansData, ListProjectPlansVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: ListProjectPlansVariables): QueryRef<ListProjectPlansData, ListProjectPlansVariables>;
  operationName: string;
}
export const listProjectPlansRef: ListProjectPlansRef;

export function listProjectPlans(vars: ListProjectPlansVariables, options?: ExecuteQueryOptions): QueryPromise<ListProjectPlansData, ListProjectPlansVariables>;
export function listProjectPlans(dc: DataConnect, vars: ListProjectPlansVariables, options?: ExecuteQueryOptions): QueryPromise<ListProjectPlansData, ListProjectPlansVariables>;

interface GetProjectPlanRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetProjectPlanVariables): QueryRef<GetProjectPlanData, GetProjectPlanVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: GetProjectPlanVariables): QueryRef<GetProjectPlanData, GetProjectPlanVariables>;
  operationName: string;
}
export const getProjectPlanRef: GetProjectPlanRef;

export function getProjectPlan(vars: GetProjectPlanVariables, options?: ExecuteQueryOptions): QueryPromise<GetProjectPlanData, GetProjectPlanVariables>;
export function getProjectPlan(dc: DataConnect, vars: GetProjectPlanVariables, options?: ExecuteQueryOptions): QueryPromise<GetProjectPlanData, GetProjectPlanVariables>;

interface ListMyNotificationsRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: ListMyNotificationsVariables): QueryRef<ListMyNotificationsData, ListMyNotificationsVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: ListMyNotificationsVariables): QueryRef<ListMyNotificationsData, ListMyNotificationsVariables>;
  operationName: string;
}
export const listMyNotificationsRef: ListMyNotificationsRef;

export function listMyNotifications(vars: ListMyNotificationsVariables, options?: ExecuteQueryOptions): QueryPromise<ListMyNotificationsData, ListMyNotificationsVariables>;
export function listMyNotifications(dc: DataConnect, vars: ListMyNotificationsVariables, options?: ExecuteQueryOptions): QueryPromise<ListMyNotificationsData, ListMyNotificationsVariables>;

