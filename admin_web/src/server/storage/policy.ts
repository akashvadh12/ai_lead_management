import { ApiError } from '../http/errors.ts';

export const MAX_AUDIO_BYTES = 100 * 1024 * 1024; // 100 MB

export function sanitizeAudioFileName(fileName: string): string {
  const clean = fileName
    .trim()
    .replace(/[/\\]+/g, '_')
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/^\.+/, '');
  const truncated = clean.slice(0, 120);
  return truncated || 'recording.webm';
}

export function buildMeetingAudioPath(
  organizationId: string,
  meetingId: string,
  fileName: string,
): string {
  return `organizations/${organizationId}/meetings/${meetingId}/${sanitizeAudioFileName(fileName)}`;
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
 * Guards server-side downloads against a tampered `audioStoragePath`.
 */
export function isOrgMeetingAudioPath(storagePath: string | null | undefined, organizationId: string, meetingId?: string): boolean {
  if (!storagePath || !organizationId) return false;
  if (storagePath.includes('..') || storagePath.includes('\\') || storagePath.startsWith('/')) return false;
  const prefix = meetingId
    ? `organizations/${organizationId}/meetings/${meetingId}/`
    : `organizations/${organizationId}/meetings/`;
  if (!storagePath.startsWith(prefix)) return false;
  const rest = storagePath.slice(prefix.length);
  return meetingId ? rest.length > 0 && !rest.includes('/') : /^[^/]+\/[^/]+$/.test(rest);
}
