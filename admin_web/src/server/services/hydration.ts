import { ALL_PERMISSIONS, type AppPermission } from '../../lib/permissions.ts';
import {
  defaultRolePermissionsMap,
  memberRowsToPermissions,
  resolveEffectivePermissions,
  roleRowsToOverrideMap,
} from '../authorization/rbac.ts';

export interface RawRolePermRow {
  role: string;
  permission: string;
  allowed: boolean;
}

export interface RawMemberPermRow {
  permission: string;
  allowed: boolean;
}

export interface RawOrgRow {
  id: string;
  name: string;
  slug: string;
  ownerUid: string;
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
  createdAt?: string;
  updatedAt?: string;
  organizationMembers_on_organization?: ReadonlyArray<{ userUid: string }> | null;
  organizationRolePermissions_on_organization?: ReadonlyArray<RawRolePermRow> | null;
}

export function hydrateOrgSummary(row: RawOrgRow) {
  const defaults = defaultRolePermissionsMap();
  const overrides = roleRowsToOverrideMap(row.organizationRolePermissions_on_organization ?? []);
  const rolePermissions: Record<string, AppPermission[]> = {
    ...defaults,
    ...overrides,
  };

  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    ownerId: row.ownerUid,
    ownerUid: row.ownerUid,
    logoUrl: row.logoUrl ?? null,
    plan: row.plan,
    status: row.status,
    industry: row.industry,
    website: row.website,
    phone: row.phone,
    address: row.address,
    description: row.description,
    maxMembers: row.maxMembers,
    maxLeads: row.maxLeads,
    memberCount: row.organizationMembers_on_organization?.length ?? 0,
    rolePermissions,
    ...(row.createdAt !== undefined ? { createdAt: row.createdAt } : {}),
    ...(row.updatedAt !== undefined ? { updatedAt: row.updatedAt } : {}),
  };
}

export interface RawInvitationRow {
  id: string;
  organizationId: string;
  organization?: { name: string } | null;
  email: string;
  role: string;
  status: string;
  invitedByUid?: string | null;
  invitedBy?: { uid?: string; name: string } | null;
  createdAt: string;
  expiresAt: string;
}

export function hydrateInvitationDto(row: RawInvitationRow) {
  return {
    id: row.id,
    organizationId: row.organizationId,
    organizationName: row.organization?.name ?? '',
    email: row.email,
    role: row.role,
    status: row.status,
    invitedBy: row.invitedByUid ?? row.invitedBy?.uid ?? null,
    invitedByName: row.invitedBy?.name ?? '',
    createdAt: row.createdAt,
    expiresAt: row.expiresAt,
  };
}

export interface RawActivityLogRow {
  id: string;
  organizationId: string;
  action: string;
  entityType: string;
  entityId: string | null;
  leadId: string | null;
  projectId: string | null;
  actorUid: string | null;
  actor?: { name: string } | null;
  summary: string;
  createdAt: string;
}

export function hydrateActivityLogDto(row: RawActivityLogRow) {
  return {
    id: row.id,
    organizationId: row.organizationId,
    action: row.action,
    entityType: row.entityType,
    entityId: row.entityId,
    leadId: row.leadId,
    projectId: row.projectId,
    actorId: row.actorUid ?? null,
    actorName: row.actor?.name ?? '',
    summary: row.summary,
    createdAt: row.createdAt,
  };
}

export interface RawOrgMemberRow {
  organizationId: string;
  userUid: string;
  role: string;
  status: string;
  invitedByUid: string | null;
  joinedAt: string;
  updatedAt: string;
  user?: {
    name: string;
    email: string;
    photoUrl?: string | null;
  } | null;
}

export function hydrateOrgMemberDto(
  row: RawOrgMemberRow,
  memberPermRows: ReadonlyArray<RawMemberPermRow>,
  orgRoleOverrides: Record<string, AppPermission[]>,
) {
  const permissions: AppPermission[] =
    row.status !== 'active'
      ? []
      : row.role === 'owner'
        ? [...ALL_PERMISSIONS]
        : memberPermRows.length > 0
          ? memberRowsToPermissions(memberPermRows)
          : resolveEffectivePermissions({
              role: row.role,
              status: row.status,
              orgRoleOverrides,
            });

  return {
    organizationId: row.organizationId,
    userUid: row.userUid,
    userId: row.userUid,
    name: row.user?.name ?? '',
    email: row.user?.email ?? '',
    photoUrl: row.user?.photoUrl ?? null,
    role: row.role,
    status: row.status,
    invitedBy: row.invitedByUid ?? null,
    permissions,
    joinedAt: row.joinedAt,
    updatedAt: row.updatedAt,
  };
}

export interface RawMeetingTranscriptRow {
  language: string;
  isPrimary: boolean;
  transcript: unknown;
  provider: string;
  model: string;
}

export interface RawMeetingAnalysisRow {
  id: string;
  analysis: unknown;
  provider: string;
  transcriptionModel: string | null;
  analysisModel: string;
}

export interface RawMeetingRow {
  id: string;
  organizationId: string;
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
  updatedAt?: string;
  meetingTranscripts_on_meeting?: ReadonlyArray<RawMeetingTranscriptRow> | null;
  aiAnalyses_on_meeting?: ReadonlyArray<RawMeetingAnalysisRow> | null;
}

export function hydrateMeetingDto(row: RawMeetingRow) {
  const transcriptRows = row.meetingTranscripts_on_meeting ?? [];
  const primaryTranscript =
    transcriptRows.find((t) => t.isPrimary) ?? transcriptRows[0] ?? null;

  let transcripts: Record<string, unknown> | null = null;
  if (transcriptRows.length > 0) {
    transcripts = {};
    for (const t of transcriptRows) {
      transcripts[t.language] = t.transcript;
    }
  }

  const latestAnalysis = row.aiAnalyses_on_meeting?.[0] ?? null;

  return {
    id: row.id,
    organizationId: row.organizationId,
    leadId: row.leadId,
    leadName: row.lead?.name ?? '',
    projectId: row.projectId,
    projectName: row.project?.name ?? '',
    title: row.title,
    status: row.status,
    source: row.source,
    language: row.language,
    durationSeconds: row.durationSeconds,
    analysisId: latestAnalysis?.id ?? null,
    summary: row.summary,
    errorMessage: row.errorMessage,
    provider: latestAnalysis?.provider ?? primaryTranscript?.provider ?? 'gemini',
    transcriptionModel:
      latestAnalysis?.transcriptionModel ?? (primaryTranscript?.model || null),
    analysisModel: latestAnalysis?.analysisModel ?? null,
    audioStoragePath: row.audioStoragePath,
    audioFileName: row.audioFileName,
    audioMimeType: row.audioMimeType,
    audioBytes: row.audioBytes,
    transcript: primaryTranscript?.transcript ?? null,
    transcripts,
    analysis: latestAnalysis?.analysis ?? null,
    createdBy: row.createdByUid ?? '',
    createdByName: row.createdBy?.name ?? '',
    createdAt: row.createdAt,
    ...(row.updatedAt !== undefined ? { updatedAt: row.updatedAt } : {}),
  };
}
