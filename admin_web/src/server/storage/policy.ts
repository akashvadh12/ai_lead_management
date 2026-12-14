import { ApiError } from '../http/errors.ts';

export const MAX_AUDIO_BYTES = 100 * 1024 * 1024; // 100 MB

export interface NamedEntityRef {
  id: string;
  name: string;
}

export interface ClientEntityRef {
  id: string;
  name: string;
  companyName?: string | null;
}

export interface MeetingEntityRef {
  id: string;
  title: string;
  date?: string | null;
}

export interface MemberEntityRef {
  uid: string;
  name: string;
}

export interface PlanEntityRef {
  id: string;
  title: string;
  version: number;
}

/** Compact 6-char hex/alphanumeric tag so human-readable folders stay collision-free. */
export function shortId(id: string): string {
  const clean = id.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
  return clean.slice(0, 6) || 'item';
}

/** Keeps real names readable in Firebase Console while blocking path traversal/slashes. */
export function sanitizeFolderSegment(name: string | null | undefined, fallback: string): string {
  const clean = String(name ?? '')
    .trim()
    .replace(/[/\\:*?"<>|]+/g, ' ')
    .replace(/\.{2,}/g, ' ')
    .replace(/[\u0000-\u001f\u007f]+/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 64)
    .trim();
  return clean || fallback;
}

export function namedFolder(name: string | null | undefined, id: string, fallback: string): string {
  return `${sanitizeFolderSegment(name, fallback)} (${shortId(id)})`;
}

export function formatClientLabel(lead: ClientEntityRef): string {
  const company = (lead.companyName ?? '').trim();
  const name = (lead.name ?? '').trim();
  if (company && name && company.toLowerCase() !== name.toLowerCase()) {
    return `${company} - ${name}`;
  }
  return company || name || 'Client';
}

export function buildOrgRootPath(org: NamedEntityRef): string {
  return namedFolder(org.name, org.id, 'Organization');
}

export function buildTeamFolderPath(org: NamedEntityRef): string {
  return `${buildOrgRootPath(org)}/team`;
}

export function buildMemberFolderPath(org: NamedEntityRef, member: MemberEntityRef): string {
  return `${buildTeamFolderPath(org)}/${namedFolder(member.name, member.uid, 'Member')}`;
}

export function buildClientFolderPath(org: NamedEntityRef, lead: ClientEntityRef): string {
  return `${buildOrgRootPath(org)}/clients/${namedFolder(formatClientLabel(lead), lead.id, 'Client')}`;
}

export function buildProjectFolderPath(org: NamedEntityRef, project: NamedEntityRef): string {
  return `${buildOrgRootPath(org)}/projects/${namedFolder(project.name, project.id, 'Project')}`;
}

export function buildMeetingFolderPath(
  org: NamedEntityRef,
  meeting: MeetingEntityRef,
  parent?: { lead?: ClientEntityRef | null; project?: NamedEntityRef | null },
): string {
  const rawDate = (meeting.date ?? '').trim();
  const dateMatch = rawDate.match(/^(\d{4}-\d{2}-\d{2})/);
  const datePrefix = dateMatch ? dateMatch[1]! : new Date().toISOString().slice(0, 10);
  const titlePart = sanitizeFolderSegment(meeting.title, 'Meeting');
  const meetingSeg = `${datePrefix} - ${titlePart} (${shortId(meeting.id)})`;

  if (parent?.lead) {
    return `${buildClientFolderPath(org, parent.lead)}/meetings/${meetingSeg}`;
  }
  if (parent?.project) {
    return `${buildProjectFolderPath(org, parent.project)}/meetings/${meetingSeg}`;
  }
  return `${buildOrgRootPath(org)}/meetings/${meetingSeg}`;
}

export function buildPlanFolderPath(
  org: NamedEntityRef,
  project: NamedEntityRef,
  plan: PlanEntityRef,
): string {
  const titlePart = sanitizeFolderSegment(plan.title, 'Project Plan');
  const version = Number.isFinite(plan.version) && plan.version > 0 ? Math.floor(plan.version) : 1;
  return `${buildProjectFolderPath(org, project)}/plans/${titlePart} v${version} (${shortId(plan.id)})`;
}

export function sanitizeAudioFileName(fileName: string): string {
  const clean = fileName
    .trim()
    .replace(/\.{2,}/g, '_')
    .replace(/[/\\]+/g, '_')
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^[._]+/, '');
  const truncated = clean.slice(0, 120);
  return truncated || 'recording.webm';
}

/** Legacy UUID-keyed path (retained for backward compatibility). */
export function buildMeetingAudioPath(
  organizationId: string,
  meetingId: string,
  fileName: string,
): string {
  return `organizations/${organizationId}/meetings/${meetingId}/${sanitizeAudioFileName(fileName)}`;
}

/** Human-readable path: `<Org (id)>/[clients/<Client>|projects/<Project>]/meetings/<YYYY-MM-DD - Title (id)>/audio/<file>`. */
export function buildReadableMeetingAudioPath(
  org: NamedEntityRef,
  meeting: MeetingEntityRef,
  fileName: string,
  parent?: { lead?: ClientEntityRef | null; project?: NamedEntityRef | null },
): string {
  return `${buildMeetingFolderPath(org, meeting, parent)}/audio/${sanitizeAudioFileName(fileName)}`;
}

/**
 * Given a readable meeting audio storage path (`.../audio/<file>`), returns its
 * parent meeting folder so transcripts & analyses are saved alongside the audio.
 */
export function extractMeetingFolderFromAudioPath(storagePath: string | null | undefined): string | null {
  if (!storagePath || storagePath.startsWith('organizations/')) return null;
  const parts = storagePath.split('/');
  if (parts.length < 5) return null;
  if (parts[parts.length - 2] !== 'audio') return null;
  return parts.slice(0, -2).join('/');
}

export function assertValidRecordingUpload(input: {
  mimeType: string;
  sizeBytes?: number;
}): void {
  const mime = input.mimeType.split(';')[0]!.trim().toLowerCase();
  const isAllowedMime = mime.startsWith('audio/') || mime === 'video/mp4' || mime === 'video/webm';
  if (!isAllowedMime) {
    throw new ApiError(
      400,
      'VALIDATION_ERROR',
      `Unsupported media type (${mime || 'unknown'}). Allowed: audio/*, video/mp4, video/webm.`,
    );
  }
  if (input.sizeBytes !== undefined) {
    if (input.sizeBytes <= 0 || input.sizeBytes > MAX_AUDIO_BYTES) {
      throw new ApiError(
        400,
        'VALIDATION_ERROR',
        `Recording size must be between 1 byte and ${MAX_AUDIO_BYTES} bytes (100 MB).`,
      );
    }
  }
}

/**
 * True when `storagePath` is a meeting audio object owned by this org (and meeting, when given).
 * Accepts both the human-readable layout and legacy `organizations/{orgId}/meetings/{meetingId}/{file}` paths.
 */
export function isOrgMeetingAudioPath(
  storagePath: string | null | undefined,
  organizationId: string,
  meetingId?: string,
): boolean {
  if (!storagePath || !organizationId) return false;
  if (storagePath.includes('..') || storagePath.includes('\\') || storagePath.startsWith('/')) return false;

  // 1. Legacy UUID-keyed path
  const legacyPrefix = meetingId
    ? `organizations/${organizationId}/meetings/${meetingId}/`
    : `organizations/${organizationId}/meetings/`;
  if (storagePath.startsWith(legacyPrefix)) {
    const rest = storagePath.slice(legacyPrefix.length);
    return meetingId ? rest.length > 0 && !rest.includes('/') : /^[^/]+\/[^/]+$/.test(rest);
  }

  // 2. Human-readable layout:
  //    <Org (orgShort)>/meetings/<Date - Title (meetShort)>/audio/<file>
  //    <Org (orgShort)>/clients/<Client (leadShort)>/meetings/<Date - Title (meetShort)>/audio/<file>
  //    <Org (orgShort)>/projects/<Project (projShort)>/meetings/<Date - Title (meetShort)>/audio/<file>
  const parts = storagePath.split('/');
  if (parts.some((p) => !p)) return false;

  const orgSuffix = ` (${shortId(organizationId)})`;
  if (!parts[0]!.endsWith(orgSuffix)) return false;

  let meetingSeg: string | undefined;
  let audioDir: string | undefined;
  let fileSeg: string | undefined;

  if (parts.length === 5 && parts[1] === 'meetings') {
    [, , meetingSeg, audioDir, fileSeg] = parts;
  } else if (
    parts.length === 7 &&
    (parts[1] === 'clients' || parts[1] === 'projects') &&
    parts[3] === 'meetings'
  ) {
    [, , , , meetingSeg, audioDir, fileSeg] = parts;
  } else {
    return false;
  }

  if (audioDir !== 'audio' || !fileSeg || !meetingSeg) return false;
  if (meetingId) {
    const meetSuffix = ` (${shortId(meetingId)})`;
    if (!meetingSeg.endsWith(meetSuffix)) return false;
  }
  return true;
}
