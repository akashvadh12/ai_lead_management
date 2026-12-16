import { normalizeLanguageKey } from '../../lib/ai/gemini-models.ts';
import { ALL_PERMISSIONS, type AppPermission } from '../../lib/permissions.ts';
import {
  defaultRolePermissionsMap,
  memberRowsToPermissions,
  resolveEffectivePermissions,
  roleRowsToOverrideMap,
} from '../authorization/rbac.ts';

const BG_META_STALE_MS = 4 * 60 * 1000;

interface TranscriptBgMeta {
  pendingLanguages?: unknown;
  errors?: unknown;
  startedAt?: unknown;
}

function stripBgFromTranscript(raw: unknown): {
  cleaned: unknown;
  bg: TranscriptBgMeta | null;
} {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { cleaned: raw, bg: null };
  }
  const obj = raw as Record<string, unknown>;
  if (!('_bg' in obj)) {
    return { cleaned: raw, bg: null };
  }
  const { _bg, ...rest } = obj;
  const bg = _bg && typeof _bg === 'object' && !Array.isArray(_bg) ? (_bg as TranscriptBgMeta) : null;
  return { cleaned: rest, bg };
}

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

export interface RawLeadRow {
  id: string;
  organizationId: string;
  name: string;
  companyName: string;
  contactPerson: string;
  email: string;
  phone: string;
  whatsapp: string;
  source: string;
  status: string;
  priority: string;
  assignedToUid: string | null;
  assignedTo?: { uid?: string; name: string } | null;
  description: string;
  tags: string[];
  archived: boolean;
  lastContactedAt: string | null;
  createdByUid: string | null;
  createdAt: string;
  updatedByUid: string | null;
  updatedAt: string;
}

export function hydrateLeadDto(row: RawLeadRow) {
  return {
    id: row.id,
    organizationId: row.organizationId,
    name: row.name,
    companyName: row.companyName,
    contactPerson: row.contactPerson,
    email: row.email,
    phone: row.phone,
    whatsapp: row.whatsapp,
    source: row.source,
    status: row.status,
    priority: row.priority,
    assignedToUid: row.assignedToUid,
    assignedToName: row.assignedTo?.name ?? null,
    description: row.description,
    tags: Array.isArray(row.tags) ? row.tags : [],
    archived: row.archived,
    lastContactedAt: row.lastContactedAt,
    createdBy: row.createdByUid ?? '',
    createdAt: row.createdAt,
    updatedBy: row.updatedByUid ?? '',
    updatedAt: row.updatedAt,
  };
}

export interface RawLeadNoteRow {
  id: string;
  organizationId: string;
  leadId: string;
  content: string;
  authorUid: string | null;
  author?: { uid?: string; name: string } | null;
  createdAt: string;
}

export function hydrateLeadNoteDto(row: RawLeadNoteRow) {
  return {
    id: row.id,
    organizationId: row.organizationId,
    leadId: row.leadId,
    content: row.content,
    authorId: row.authorUid ?? '',
    authorName: row.author?.name ?? '',
    createdAt: row.createdAt,
  };
}

export interface RawProjectMemberRow {
  userUid: string;
  roleTag: string;
  assignedAt?: string;
  user?: {
    uid?: string;
    name: string;
    email: string;
    photoUrl?: string | null;
  } | null;
}

export interface RawProjectLeadRow {
  leadId: string;
  lead?: { id?: string; name: string } | null;
}

export interface RawProjectRow {
  id: string;
  organizationId: string;
  leadId: string;
  lead?: { id?: string; name: string } | null;
  name: string;
  description: string;
  category: string;
  status: string;
  objectives: string;
  scope: string;
  deliverables: string;
  budget: number | null;
  currency: string;
  timeline: string;
  technologies: string[];
  overview: string;
  overviewVersion: number;
  createdByUid: string | null;
  createdAt: string;
  updatedByUid: string | null;
  updatedAt: string;
  projectMembers_on_project?: ReadonlyArray<RawProjectMemberRow> | null;
  projectLeads_on_project?: ReadonlyArray<RawProjectLeadRow> | null;
}

export function hydrateProjectDto(row: RawProjectRow) {
  const members = row.projectMembers_on_project ?? [];
  const assignedTeam = members.map((m) => m.userUid).filter(Boolean);
  const assignedTeamMembers = members.map((m) => ({
    uid: m.userUid,
    name: m.user?.name ?? '',
    email: m.user?.email ?? '',
    photoUrl: m.user?.photoUrl ?? null,
    roleTag: m.roleTag,
    ...(m.assignedAt !== undefined ? { assignedAt: m.assignedAt } : {}),
  }));

  const leadMap = new Map<string, string>();
  if (row.leadId) leadMap.set(row.leadId, row.lead?.name ?? '');
  for (const pl of row.projectLeads_on_project ?? []) {
    if (pl.leadId) {
      leadMap.set(pl.leadId, pl.lead?.name || leadMap.get(pl.leadId) || '');
    }
  }
  const leads = Array.from(leadMap.entries()).map(([id, name]) => ({ id, name }));
  const leadIds = leads.map((l) => l.id);

  return {
    id: row.id,
    organizationId: row.organizationId,
    leadId: row.leadId,
    leadName: row.lead?.name ?? '',
    leadIds,
    leads,
    name: row.name,
    description: row.description,
    category: row.category,
    status: row.status,
    objectives: row.objectives,
    scope: row.scope,
    deliverables: row.deliverables,
    budget: row.budget,
    currency: row.currency,
    timeline: row.timeline,
    technologies: Array.isArray(row.technologies) ? row.technologies : [],
    assignedTeam,
    assignedTeamMembers,
    overview: row.overview,
    overviewVersion: row.overviewVersion,
    createdBy: row.createdByUid ?? '',
    createdAt: row.createdAt,
    updatedBy: row.updatedByUid ?? '',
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

export function hydrateMeetingTranscripts(
  rows: ReadonlyArray<RawMeetingTranscriptRow> | null | undefined,
) {
  const list = rows ?? [];
  const primary = list.find((t) => t.isPrimary) ?? list[0] ?? null;
  const transcripts: Record<string, unknown> = {};
  let primaryCleaned: unknown = null;
  let bgMeta: TranscriptBgMeta | null = null;

  for (const row of list) {
    const langKey = normalizeLanguageKey(row.language);
    const { cleaned, bg } = stripBgFromTranscript(row.transcript);
    transcripts[langKey] = cleaned;
    if (row === primary) {
      primaryCleaned = cleaned;
      bgMeta = bg;
    }
  }

  let pendingLanguages: string[] = [];
  const translationErrors: Record<string, string> = {};
  if (bgMeta) {
    const startedAtMs = typeof bgMeta.startedAt === 'string' ? Date.parse(bgMeta.startedAt) : NaN;
    const isFresh = Number.isNaN(startedAtMs) || Date.now() - startedAtMs < BG_META_STALE_MS;
    if (isFresh && Array.isArray(bgMeta.pendingLanguages)) {
      pendingLanguages = Array.from(
        new Set(
          bgMeta.pendingLanguages
            .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
            .map((x) => normalizeLanguageKey(x)),
        ),
      ).filter((lang) => !(lang in transcripts));
    }
    if (bgMeta.errors && typeof bgMeta.errors === 'object' && !Array.isArray(bgMeta.errors)) {
      for (const [k, v] of Object.entries(bgMeta.errors as Record<string, unknown>)) {
        if (typeof v === 'string' && v.trim()) {
          translationErrors[normalizeLanguageKey(k)] = v;
        }
      }
    }
  }

  return {
    transcript: primaryCleaned,
    transcripts,
    pendingLanguages,
    translationErrors,
    provider: primary?.provider || 'gemini',
    transcriptionModel: primary?.model ? primary.model : null,
  };
}

export function hydrateMeetingLatestAnalysis(
  rows: ReadonlyArray<RawMeetingAnalysisRow> | null | undefined,
) {
  const latest = rows?.[0] ?? null;
  if (!latest) {
    return {
      analysis: null,
      analysisId: null,
      analysisModel: null,
      provider: null,
      transcriptionModel: null,
    };
  }
  return {
    analysis: latest.analysis ?? null,
    analysisId: latest.id,
    analysisModel: latest.analysisModel || null,
    provider: latest.provider || null,
    transcriptionModel: latest.transcriptionModel ?? null,
  };
}

export interface RawMeetingRow {
  id: string;
  organizationId: string;
  leadId: string | null;
  lead?: { id?: string; name: string } | null;
  projectId: string | null;
  project?: { id?: string; name: string } | null;
  title: string;
  status: string;
  source: string;
  language: string;
  durationSeconds: number;
  summary: string;
  attendees?: unknown;
  errorMessage: string;
  audioStoragePath: string | null;
  audioFileName: string | null;
  audioMimeType: string | null;
  audioBytes: number | null;
  createdByUid: string | null;
  createdBy?: { uid?: string; name: string } | null;
  createdAt: string;
  updatedByUid?: string | null;
  updatedAt?: string;
  meetingTranscripts_on_meeting?: ReadonlyArray<RawMeetingTranscriptRow> | null;
  aiAnalyses_on_meeting?: ReadonlyArray<RawMeetingAnalysisRow> | null;
}

export function hydrateMeetingDto(row: RawMeetingRow) {
  const tx = hydrateMeetingTranscripts(row.meetingTranscripts_on_meeting);
  const ax = hydrateMeetingLatestAnalysis(row.aiAnalyses_on_meeting);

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
    analysisId: ax.analysisId,
    summary: row.summary,
    attendees: Array.isArray(row.attendees) ? row.attendees : [],
    errorMessage: row.errorMessage,
    provider: ax.provider ?? tx.provider,
    transcriptionModel: ax.transcriptionModel ?? tx.transcriptionModel,
    analysisModel: ax.analysisModel,
    audioStoragePath: row.audioStoragePath,
    audioFileName: row.audioFileName,
    audioMimeType: row.audioMimeType,
    audioBytes: row.audioBytes,
    transcript: tx.transcript,
    transcripts: tx.transcripts,
    pendingLanguages: tx.pendingLanguages,
    translationErrors: tx.translationErrors,
    analysis: ax.analysis,
    createdBy: row.createdByUid ?? '',
    createdByName: row.createdBy?.name ?? '',
    createdAt: row.createdAt,
    ...(row.updatedByUid !== undefined ? { updatedBy: row.updatedByUid ?? '' } : {}),
    ...(row.updatedAt !== undefined ? { updatedAt: row.updatedAt } : {}),
  };
}
