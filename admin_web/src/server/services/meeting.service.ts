import 'server-only';
import { z } from 'zod';
import type { AuthContext } from '../auth/context.ts';
import { requireOrgMembership, requireOrgPermission } from '../authorization/tenant.ts';
import { gqlRead, gqlWrite } from '../firebase/admin.ts';
import { ApiError } from '../http/errors.ts';
import { recordActivity } from './activity.service.ts';
import {
  createSignedDownloadUrlForPath,
  createSignedUploadUrlForPath,
  deleteStorageObject,
  verifyUploadedObject,
} from '../storage/gcs.ts';
import {
  MAX_AUDIO_BYTES,
  assertValidRecordingUpload,
  buildMeetingAudioPath,
  sanitizeAudioFileName,
} from '../storage/policy.ts';

export const createMeetingSchema = z.object({
  title: z.string().trim().min(1).max(200),
  leadId: z.string().uuid().nullable().optional(),
  leadName: z.string().trim().max(160).optional().default(''),
  projectId: z.string().uuid().nullable().optional(),
  projectName: z.string().trim().max(160).optional().default(''),
  source: z.enum(['recording', 'upload', 'transcript']).optional().default('recording'),
  language: z.enum(['auto', 'en', 'hi', 'hinglish']).optional().default('auto'),
  durationSeconds: z.number().int().nonnegative().optional().default(0),
  provider: z.literal('gemini').optional().default('gemini'),
  transcriptionModel: z.string().trim().max(120).nullable().optional(),
  analysisModel: z.string().trim().max(120).nullable().optional(),
  transcript: z.unknown().optional(),
});

export const updateMeetingSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  status: z.string().trim().max(40).optional(),
  leadId: z.string().uuid().nullable().optional(),
  leadName: z.string().trim().max(160).optional(),
  projectId: z.string().uuid().nullable().optional(),
  projectName: z.string().trim().max(160).optional(),
  analysisId: z.string().uuid().nullable().optional(),
  summary: z.string().max(16000).optional(),
  errorMessage: z.string().max(2000).optional(),
  provider: z.literal('gemini').optional(),
  transcriptionModel: z.string().trim().max(120).nullable().optional(),
  analysisModel: z.string().trim().max(120).nullable().optional(),
  transcript: z.unknown().optional(),
  transcripts: z.unknown().optional(),
  analysis: z.unknown().optional(),
});

export const requestUploadUrlSchema = z.object({
  fileName: z.string().trim().min(1).max(200),
  mimeType: z.string().trim().min(3).max(120),
  sizeBytes: z.number().int().positive().max(MAX_AUDIO_BYTES),
});

export const confirmRecordingSchema = z.object({
  storagePath: z.string().trim().min(5).max(400),
  fileName: z.string().trim().min(1).max(200),
  mimeType: z.string().trim().min(3).max(120),
  durationSeconds: z.number().int().nonnegative().optional(),
});

interface SqlMeeting {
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
  updatedBy: string;
  updatedAt: string;
}

function parseJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function serializeMeeting(row: SqlMeeting) {
  return {
    id: row.id,
    organizationId: row.organizationId,
    leadId: row.leadId,
    leadName: row.leadName,
    projectId: row.projectId,
    projectName: row.projectName,
    title: row.title,
    status: row.status,
    source: row.source,
    language: row.language,
    durationSeconds: row.durationSeconds,
    analysisId: row.analysisId,
    summary: row.summary,
    errorMessage: row.errorMessage,
    provider: row.provider,
    transcriptionModel: row.transcriptionModel,
    analysisModel: row.analysisModel,
    audioStoragePath: row.audioStoragePath,
    audioFileName: row.audioFileName,
    audioMimeType: row.audioMimeType,
    audioBytes: row.audioBytes,
    transcript: parseJson(row.transcriptJson, null),
    transcripts: parseJson(row.transcriptsJson, {}),
    analysis: parseJson(row.analysisJson, null),
    createdBy: row.createdBy,
    createdByName: row.createdByName,
    createdAt: row.createdAt,
    updatedBy: row.updatedBy,
    updatedAt: row.updatedAt,
  };
}

export async function listOrgMeetings(
  ctx: AuthContext,
  organizationId: string,
  opts: { limit?: number; offset?: number; projectId?: string } = {},
) {
  await requireOrgPermission(ctx, organizationId, 'meetings.view');
  const limit = Math.min(Math.max(opts.limit ?? 50, 1), 200);
  const offset = Math.max(opts.offset ?? 0, 0);

  const res = await gqlRead<{ meetings: SqlMeeting[] }>(
    opts.projectId
      ? `query ServerListProjectMeetings($orgId: UUID!, $projectId: UUID!, $limit: Int!, $offset: Int!) {
      meetings(
        where: { organizationId: { eq: $orgId }, projectId: { eq: $projectId } }
        orderBy: [{ createdAt: DESC }]
        limit: $limit
        offset: $offset
      ) {
        id organizationId leadId leadName projectId projectName title status source language
        durationSeconds analysisId summary errorMessage provider transcriptionModel analysisModel
        audioStoragePath audioFileName audioMimeType audioBytes transcriptJson transcriptsJson
        analysisJson createdBy createdByName createdAt updatedBy updatedAt
      }
    }`
      : `query ServerListMeetings($orgId: UUID!, $limit: Int!, $offset: Int!) {
      meetings(
        where: { organizationId: { eq: $orgId } }
        orderBy: [{ createdAt: DESC }]
        limit: $limit
        offset: $offset
      ) {
        id organizationId leadId leadName projectId projectName title status source language
        durationSeconds analysisId summary errorMessage provider transcriptionModel analysisModel
        audioStoragePath audioFileName audioMimeType audioBytes transcriptJson transcriptsJson
        analysisJson createdBy createdByName createdAt updatedBy updatedAt
      }
    }`,
    opts.projectId
      ? { orgId: organizationId, projectId: opts.projectId, limit: limit + 1, offset }
      : { orgId: organizationId, limit: limit + 1, offset },
  );

  let rows = res.meetings ?? [];
  const hasMore = rows.length > limit;
  if (hasMore) rows = rows.slice(0, limit);

  return {
    items: rows.map(serializeMeeting),
    nextCursor: hasMore ? String(offset + limit) : null,
  };
}

export async function getMeetingDetail(
  ctx: AuthContext,
  organizationId: string,
  meetingId: string,
) {
  const member = await requireOrgMembership(ctx, organizationId);
  const res = await gqlRead<{ meeting: SqlMeeting | null }>(
    `query ServerGetMeeting($id: UUID!) {
      meeting(id: $id) {
        id organizationId leadId leadName projectId projectName title status source language
        durationSeconds analysisId summary errorMessage provider transcriptionModel analysisModel
        audioStoragePath audioFileName audioMimeType audioBytes transcriptJson transcriptsJson
        analysisJson createdBy createdByName createdAt updatedBy updatedAt
      }
    }`,
    { id: meetingId },
  );
  if (!res.meeting || res.meeting.organizationId !== organizationId) {
    throw new ApiError(404, 'NOT_FOUND', 'Meeting not found.');
  }
  const canView =
    member.permissions.includes('meetings.view') || res.meeting.createdBy === ctx.uid;
  if (!canView) {
    throw new ApiError(403, 'FORBIDDEN', 'Missing meetings.view permission.');
  }
  return serializeMeeting(res.meeting);
}

export async function createMeeting(
  ctx: AuthContext,
  organizationId: string,
  input: z.infer<typeof createMeetingSchema>,
) {
  await requireOrgPermission(ctx, organizationId, 'meetings.record');

  const inserted = await gqlWrite<{ meeting_insert: { id: string } }>(
    `mutation ServerCreateMeeting(
      $orgId: UUID!
      $leadId: UUID
      $leadName: String!
      $projectId: UUID
      $projectName: String!
      $title: String!
      $status: String!
      $source: String!
      $language: String!
      $durationSeconds: Int!
      $provider: String!
      $transcriptionModel: String
      $analysisModel: String
      $transcriptJson: String
      $actorUid: String!
      $actorName: String!
    ) {
      meeting_insert(
        data: {
          organizationId: $orgId
          leadId: $leadId
          leadName: $leadName
          projectId: $projectId
          projectName: $projectName
          title: $title
          status: $status
          source: $source
          language: $language
          durationSeconds: $durationSeconds
          provider: $provider
          transcriptionModel: $transcriptionModel
          analysisModel: $analysisModel
          transcriptJson: $transcriptJson
          createdBy: $actorUid
          createdByName: $actorName
          updatedBy: $actorUid
        }
      )
    }`,
    {
      orgId: organizationId,
      leadId: input.leadId ?? null,
      leadName: input.leadName,
      projectId: input.projectId ?? null,
      projectName: input.projectName,
      title: input.title,
      status: input.source === 'transcript' && input.transcript ? 'transcribed' : 'recorded',
      source: input.source,
      language: input.language,
      durationSeconds: input.durationSeconds,
      provider: input.provider,
      transcriptionModel: input.transcriptionModel ?? null,
      analysisModel: input.analysisModel ?? null,
      transcriptJson: input.transcript ? JSON.stringify(input.transcript) : null,
      actorUid: ctx.uid,
      actorName: ctx.name,
    },
  );

  const meetingId = inserted.meeting_insert.id;
  await recordActivity(organizationId, {
    action: 'meeting.created',
    entityType: 'meeting',
    entityId: meetingId,
    leadId: input.leadId ?? null,
    projectId: input.projectId ?? null,
    actorId: ctx.uid,
    actorName: ctx.name,
    summary: `${ctx.name} created meeting "${input.title}"`,
  });

  return getMeetingDetail(ctx, organizationId, meetingId);
}

export async function updateMeeting(
  ctx: AuthContext,
  organizationId: string,
  meetingId: string,
  input: z.infer<typeof updateMeetingSchema>,
) {
  const existing = await getMeetingDetail(ctx, organizationId, meetingId);
  const member = await requireOrgMembership(ctx, organizationId);
  if (!member.permissions.includes('meetings.record') && existing.createdBy !== ctx.uid) {
    throw new ApiError(403, 'FORBIDDEN', 'Missing meetings.record permission.');
  }

  const vars: Record<string, unknown> = { id: meetingId, updatedBy: ctx.uid };
  if (input.title !== undefined) vars.title = input.title;
  if (input.status !== undefined) vars.status = input.status;
  if (input.leadId !== undefined) vars.leadId = input.leadId;
  if (input.leadName !== undefined) vars.leadName = input.leadName;
  if (input.projectId !== undefined) vars.projectId = input.projectId;
  if (input.projectName !== undefined) vars.projectName = input.projectName;
  if (input.analysisId !== undefined) vars.analysisId = input.analysisId;
  if (input.summary !== undefined) vars.summary = input.summary;
  if (input.errorMessage !== undefined) vars.errorMessage = input.errorMessage;
  if (input.provider !== undefined) vars.provider = input.provider;
  if (input.transcriptionModel !== undefined) vars.transcriptionModel = input.transcriptionModel;
  if (input.analysisModel !== undefined) vars.analysisModel = input.analysisModel;
  if (input.transcript !== undefined) vars.transcriptJson = JSON.stringify(input.transcript);
  if (input.transcripts !== undefined) vars.transcriptsJson = JSON.stringify(input.transcripts);
  if (input.analysis !== undefined) vars.analysisJson = JSON.stringify(input.analysis);

  await gqlWrite(
    `mutation ServerUpdateMeeting(
      $id: UUID!
      $title: String
      $status: String
      $leadId: UUID
      $leadName: String
      $projectId: UUID
      $projectName: String
      $analysisId: UUID
      $summary: String
      $errorMessage: String
      $provider: String
      $transcriptionModel: String
      $analysisModel: String
      $transcriptJson: String
      $transcriptsJson: String
      $analysisJson: String
      $updatedBy: String!
    ) {
      meeting_update(
        id: $id
        data: {
          title: $title
          status: $status
          leadId: $leadId
          leadName: $leadName
          projectId: $projectId
          projectName: $projectName
          analysisId: $analysisId
          summary: $summary
          errorMessage: $errorMessage
          provider: $provider
          transcriptionModel: $transcriptionModel
          analysisModel: $analysisModel
          transcriptJson: $transcriptJson
          transcriptsJson: $transcriptsJson
          analysisJson: $analysisJson
          updatedBy: $updatedBy
          updatedAt_expr: "request.time"
        }
      )
    }`,
    vars,
  );

  return getMeetingDetail(ctx, organizationId, meetingId);
}

export async function deleteMeeting(
  ctx: AuthContext,
  organizationId: string,
  meetingId: string,
) {
  const existing = await getMeetingDetail(ctx, organizationId, meetingId);
  const member = await requireOrgMembership(ctx, organizationId);
  const canDelete =
    member.permissions.includes('projects.manage') || existing.createdBy === ctx.uid;
  if (!canDelete) {
    throw new ApiError(403, 'FORBIDDEN', 'Only meeting author or project managers can delete recordings.');
  }

  await gqlWrite(
    `mutation ServerDeleteMeetingCascade($id: UUID!) {
      meetingProcessingJob_deleteMany(where: { meetingId: { eq: $id } })
      meeting_delete(id: $id)
    }`,
    { id: meetingId },
  );

  if (existing.audioStoragePath) {
    await deleteStorageObject(existing.audioStoragePath).catch(() => undefined);
  }

  await recordActivity(organizationId, {
    action: 'meeting.deleted',
    entityType: 'meeting',
    entityId: meetingId,
    actorId: ctx.uid,
    actorName: ctx.name,
    summary: `${ctx.name} deleted meeting "${existing.title}"`,
  });

  return { deleted: true };
}

export async function issueMeetingUploadUrl(
  ctx: AuthContext,
  organizationId: string,
  meetingId: string,
  input: z.infer<typeof requestUploadUrlSchema>,
  origin?: string,
) {
  await requireOrgPermission(ctx, organizationId, 'meetings.record');
  await getMeetingDetail(ctx, organizationId, meetingId);

  assertValidRecordingUpload({ mimeType: input.mimeType, sizeBytes: input.sizeBytes });
  const normalizedMime = input.mimeType.split(';')[0]!.trim().toLowerCase();
  const safeName = sanitizeAudioFileName(input.fileName);
  const storagePath = buildMeetingAudioPath(organizationId, meetingId, safeName);

  const signed = await createSignedUploadUrlForPath(storagePath, normalizedMime, origin);
  return {
    ...signed,
    fileName: safeName,
    contentType: normalizedMime,
    maxBytes: MAX_AUDIO_BYTES,
  };
}

export async function confirmMeetingRecording(
  ctx: AuthContext,
  organizationId: string,
  meetingId: string,
  input: z.infer<typeof confirmRecordingSchema>,
) {
  await requireOrgPermission(ctx, organizationId, 'meetings.record');
  await getMeetingDetail(ctx, organizationId, meetingId);

  const expectedPrefix = `organizations/${organizationId}/meetings/${meetingId}/`;
  if (!input.storagePath.startsWith(expectedPrefix) || input.storagePath.includes('..')) {
    throw new ApiError(400, 'BAD_REQUEST', 'Invalid recording storage path.');
  }

  const obj = await verifyUploadedObject(input.storagePath);
  if (!obj.exists) {
    throw new ApiError(400, 'BAD_REQUEST', 'Uploaded audio object does not exist in storage.');
  }
  assertValidRecordingUpload({
    mimeType: obj.contentType || input.mimeType,
    sizeBytes: obj.sizeBytes,
  });

  await gqlWrite(
    `mutation ServerConfirmMeetingAudio(
      $id: UUID!
      $audioStoragePath: String!
      $audioFileName: String!
      $audioMimeType: String!
      $audioBytes: Int!
      $durationSeconds: Int
      $updatedBy: String!
    ) {
      meeting_update(
        id: $id
        data: {
          audioStoragePath: $audioStoragePath
          audioFileName: $audioFileName
          audioMimeType: $audioMimeType
          audioBytes: $audioBytes
          durationSeconds: $durationSeconds
          status: "recorded"
          updatedBy: $updatedBy
          updatedAt_expr: "request.time"
        }
      )
    }`,
    {
      id: meetingId,
      audioStoragePath: input.storagePath,
      audioFileName: sanitizeAudioFileName(input.fileName),
      audioMimeType: obj.contentType || input.mimeType,
      audioBytes: obj.sizeBytes,
      durationSeconds: input.durationSeconds ?? undefined,
      updatedBy: ctx.uid,
    },
  );

  return getMeetingDetail(ctx, organizationId, meetingId);
}

export async function issueMeetingDownloadUrl(
  ctx: AuthContext,
  organizationId: string,
  meetingId: string,
  origin?: string,
) {
  const member = await requireOrgMembership(ctx, organizationId);
  const meeting = await getMeetingDetail(ctx, organizationId, meetingId);

  const canDownload =
    ctx.superadmin ||
    member.permissions.includes('recordings.download') ||
    member.permissions.includes('meetings.view') ||
    meeting.createdBy === ctx.uid;
  if (!canDownload) {
    throw new ApiError(403, 'FORBIDDEN', 'Missing permission to access this recording.');
  }
  if (!meeting.audioStoragePath) {
    throw new ApiError(404, 'NOT_FOUND', 'This meeting has no attached audio recording.');
  }

  return createSignedDownloadUrlForPath(meeting.audioStoragePath, origin);
}
