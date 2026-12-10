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

export interface AdminCreateOrganizationData {
  organization_insert: Organization_Key;
}

export interface AdminCreateOrganizationVariables {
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
  updatedByUid?: string | null;
}

export interface AdminDeleteMemberData {
  organizationMember_delete?: OrganizationMember_Key | null;
}

export interface AdminDeleteMemberVariables {
  organizationId: UUIDString;
  userUid: string;
}

export interface AdminDeleteUserSecretKeyData {
  userSecretKey_delete?: UserSecretKey_Key | null;
}

export interface AdminDeleteUserSecretKeyVariables {
  userUid: string;
  provider: string;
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
    triggeredByUid?: string | null;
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
  leadId?: UUIDString | null;
  projectId?: UUIDString | null;
  actorUid?: string | null;
  summary: string;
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

export interface AdminSetPlatformAdminData {
  userProfile_update?: UserProfile_Key | null;
}

export interface AdminSetPlatformAdminVariables {
  uid: string;
  isPlatformAdmin: boolean;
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
  role: string;
  status: string;
  invitedByUid?: string | null;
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
  updatedByUid?: string | null;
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
    assignedTo?: {
      name: string;
    };
    description: string;
    tags: string[];
    archived: boolean;
    lastContactedAt?: TimestampString | null;
    createdByUid?: string | null;
    createdAt: TimestampString;
    updatedByUid?: string | null;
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
    lead?: {
      name: string;
    };
    projectId?: UUIDString | null;
    project?: {
      name: string;
    };
    title: string;
    status: string;
    source: string;
    language: string;
    durationSeconds: number;
    summary: string;
    errorMessage: string;
    audioStoragePath?: string | null;
    audioFileName?: string | null;
    audioMimeType?: string | null;
    audioBytes?: number | null;
    createdByUid?: string | null;
    createdBy?: {
      name: string;
    };
    createdAt: TimestampString;
    updatedByUid?: string | null;
    updatedAt: TimestampString;
    meetingTranscripts_on_meeting: ({
      language: string;
      isPrimary: boolean;
      transcript: unknown;
      provider: string;
      model: string;
    })[];
    aiAnalyses_on_meeting: ({
      id: UUIDString;
      analysis: unknown;
      provider: string;
      transcriptionModel?: string | null;
      analysisModel: string;
    } & AiAnalysis_Key)[];
  } & Meeting_Key;
}

export interface GetMeetingVariables {
  id: UUIDString;
}

export interface GetMyProfileData {
  userProfile?: {
    uid: string;
    name: string;
    email: string;
    phone: string;
    photoUrl?: string | null;
    status: string;
    isPlatformAdmin: boolean;
    themeMode: string;
    activeOrganizationId?: UUIDString | null;
    aiProvider: string;
    aiTranscriptionModel: string;
    aiAnalysisModel: string;
    createdAt: TimestampString;
    updatedAt: TimestampString;
  } & UserProfile_Key;
}

export interface GetOrganizationData {
  organization?: {
    id: UUIDString;
    name: string;
    slug: string;
    ownerUid: string;
    owner: {
      uid: string;
      name: string;
      email: string;
    } & UserProfile_Key;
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
    createdAt: TimestampString;
    updatedByUid?: string | null;
    updatedAt: TimestampString;
    organizationMembers_on_organization: ({
      userUid: string;
    })[];
    organizationRolePermissions_on_organization: ({
      role: string;
      permission: string;
      allowed: boolean;
    })[];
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
    lead: {
      name: string;
    };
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
    technologies: string[];
    overview: string;
    overviewVersion: number;
    createdByUid?: string | null;
    createdAt: TimestampString;
    updatedByUid?: string | null;
    updatedAt: TimestampString;
    projectMembers_on_project: ({
      userUid: string;
      roleTag: string;
      user: {
        name: string;
        email: string;
      };
    })[];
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
    plan: unknown;
    instructions: string;
    provider: string;
    model: string;
    generatedBy: string;
    parentPlanId?: UUIDString | null;
    lastSentAt?: TimestampString | null;
    createdByUid?: string | null;
    createdBy?: {
      name: string;
    };
    createdAt: TimestampString;
    updatedByUid?: string | null;
    updatedAt: TimestampString;
    projectPlanMeetings_on_plan: ({
      meetingId: UUIDString;
    })[];
    projectPlanAnalyses_on_plan: ({
      analysisId: UUIDString;
    })[];
  } & ProjectPlan_Key;
}

export interface GetProjectPlanVariables {
  id: UUIDString;
}

export interface GetProjectVariables {
  id: UUIDString;
}

export interface Invitation_Key {
  id: UUIDString;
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
    leadId?: UUIDString | null;
    projectId?: UUIDString | null;
    actorUid?: string | null;
    actor?: {
      name: string;
    };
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
    authorUid?: string | null;
    author?: {
      name: string;
    };
    createdAt: TimestampString;
  } & LeadNote_Key)[];
}

export interface ListLeadNotesVariables {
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
    assignedTo?: {
      name: string;
    };
    description: string;
    tags: string[];
    archived: boolean;
    lastContactedAt?: TimestampString | null;
    createdByUid?: string | null;
    createdAt: TimestampString;
    updatedByUid?: string | null;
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
      ownerUid: string;
      maxMembers: number;
      maxLeads: number;
    } & Organization_Key;
    role: string;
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
    senderUid?: string | null;
    sender?: {
      name: string;
    };
    recipient: {
      email: string;
    };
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
    id: UUIDString;
    organizationId: UUIDString;
    organization: {
      name: string;
    };
    email: string;
    role: string;
    status: string;
    invitedBy?: {
      uid: string;
      name: string;
    } & UserProfile_Key;
    createdAt: TimestampString;
    expiresAt: TimestampString;
  } & Invitation_Key)[];
}

export interface ListOrgInvitationsData {
  invitations: ({
    id: UUIDString;
    organizationId: UUIDString;
    organization: {
      name: string;
    };
    email: string;
    role: string;
    status: string;
    invitedByUid?: string | null;
    invitedBy?: {
      name: string;
    };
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
    lead?: {
      name: string;
    };
    projectId?: UUIDString | null;
    project?: {
      name: string;
    };
    title: string;
    status: string;
    source: string;
    language: string;
    durationSeconds: number;
    summary: string;
    errorMessage: string;
    audioStoragePath?: string | null;
    audioFileName?: string | null;
    audioMimeType?: string | null;
    audioBytes?: number | null;
    createdByUid?: string | null;
    createdBy?: {
      name: string;
    };
    createdAt: TimestampString;
    updatedByUid?: string | null;
    updatedAt: TimestampString;
    meetingTranscripts_on_meeting: ({
      language: string;
      isPrimary: boolean;
      transcript: unknown;
      provider: string;
      model: string;
    })[];
    aiAnalyses_on_meeting: ({
      id: UUIDString;
      analysis: unknown;
      provider: string;
      transcriptionModel?: string | null;
      analysisModel: string;
    } & AiAnalysis_Key)[];
  } & Meeting_Key)[];
}

export interface ListOrgMeetingsVariables {
  organizationId: UUIDString;
}

export interface ListOrgMembersData {
  organizationMembers: ({
    organizationId: UUIDString;
    userUid: string;
    user: {
      name: string;
      email: string;
      photoUrl?: string | null;
    };
    role: string;
    status: string;
    invitedByUid?: string | null;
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
    lead: {
      name: string;
    };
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
    technologies: string[];
    overview: string;
    overviewVersion: number;
    createdByUid?: string | null;
    createdAt: TimestampString;
    updatedByUid?: string | null;
    updatedAt: TimestampString;
    projectMembers_on_project: ({
      userUid: string;
      roleTag: string;
      user: {
        name: string;
        email: string;
      };
    })[];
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
    meetingId?: UUIDString | null;
    title: string;
    sourceType: string;
    sourceFileName: string;
    language: string;
    provider: string;
    transcriptionModel?: string | null;
    analysisModel: string;
    transcript?: unknown | null;
    analysis: unknown;
    createdByUid?: string | null;
    createdBy?: {
      name: string;
    };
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
    createdByUid?: string | null;
    createdBy?: {
      name: string;
    };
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

export interface MeetingTranscript_Key {
  meetingId: UUIDString;
  language: string;
  __typename?: 'MeetingTranscript_Key';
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

export interface ProjectMember_Key {
  projectId: UUIDString;
  userUid: string;
  __typename?: 'ProjectMember_Key';
}

export interface ProjectPlanAnalysis_Key {
  planId: UUIDString;
  analysisId: UUIDString;
  __typename?: 'ProjectPlanAnalysis_Key';
}

export interface ProjectPlanMeeting_Key {
  planId: UUIDString;
  meetingId: UUIDString;
  __typename?: 'ProjectPlanMeeting_Key';
}

export interface ProjectPlan_Key {
  id: UUIDString;
  __typename?: 'ProjectPlan_Key';
}

export interface Project_Key {
  id: UUIDString;
  __typename?: 'Project_Key';
}

export interface UpdateMyPreferencesData {
  userProfile_update?: UserProfile_Key | null;
}

export interface UpdateMyPreferencesVariables {
  themeMode?: string | null;
  activeOrganizationId?: UUIDString | null;
  aiProvider?: string | null;
  aiTranscriptionModel?: string | null;
  aiAnalysisModel?: string | null;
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

interface AdminSetPlatformAdminRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: AdminSetPlatformAdminVariables): MutationRef<AdminSetPlatformAdminData, AdminSetPlatformAdminVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: AdminSetPlatformAdminVariables): MutationRef<AdminSetPlatformAdminData, AdminSetPlatformAdminVariables>;
  operationName: string;
}
export const adminSetPlatformAdminRef: AdminSetPlatformAdminRef;

export function adminSetPlatformAdmin(vars: AdminSetPlatformAdminVariables): MutationPromise<AdminSetPlatformAdminData, AdminSetPlatformAdminVariables>;
export function adminSetPlatformAdmin(dc: DataConnect, vars: AdminSetPlatformAdminVariables): MutationPromise<AdminSetPlatformAdminData, AdminSetPlatformAdminVariables>;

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

