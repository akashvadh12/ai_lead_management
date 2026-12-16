import 'server-only';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { AuthContext } from '../auth/context.ts';
import { requireOrgMembership, requireOrgPermission } from '../authorization/tenant.ts';
import { gqlRead, gqlWrite } from '../firebase/admin.ts';
import { ApiError } from '../http/errors.ts';
import { dcUuidSchema } from '../http/validation.ts';
import { scheduleRealtimeSignal } from '../realtime/signals.ts';
import { recordActivity } from './activity.service.ts';
import { hydrateMeetingDto, type RawMeetingRow } from './hydration.ts';
import {
  canMoveMeeting,
  isMeetingBusy,
  leadForNewProject,
  planMeetingMove,
  type MoveMeetingInput,
} from './meeting-move.ts';
import { createProject, createProjectSchema, getProjectDetail } from './project.service.ts';
import {
  deleteMeetingArchive,
  dropMovedMeetingArchive,
  getMeetingArchiveFolder,
  resolveMeetingAudioUploadPath,
  syncMeetingArchive,
} from '../storage/archive.ts';
import {
  createSignedDownloadUrlForPath,
  createSignedUploadUrlForPath,
  deleteStorageObject,
  verifyUploadedObject,
} from '../storage/gcs.ts';
import {
  MAX_AUDIO_BYTES,
  assertValidRecordingUpload,
  isOrgMeetingAudioPath,
  sanitizeAudioFileName,
} from '../storage/policy.ts';

const attendeeSchema = z.object({
  displayName: z.string().trim().min(1).max(160),
  type: z.enum(['user', 'lead', 'custom']),
  refId: z.string().trim().max(128).nullable().optional().default(null),
});

export const createMeetingSchema = z.object({
  title: z.string().trim().min(1).max(200),
  leadId: dcUuidSchema.nullable().optional(),
  leadName: z.string().trim().max(160).optional().default(''),
  projectId: dcUuidSchema.nullable().optional(),
  projectName: z.string().trim().max(160).optional().default(''),
  source: z.enum(['recording', 'upload', 'transcript']).optional().default('recording'),
  language: z.enum(['auto', 'en', 'hi', 'hinglish']).optional().default('auto'),
  durationSeconds: z.number().int().nonnegative().optional().default(0),
  provider: z.literal('gemini').optional().default('gemini'),
  transcriptionModel: z.string().trim().max(120).nullable().optional(),
  analysisModel: z.string().trim().max(120).nullable().optional(),
  transcript: z.unknown().optional(),
  attendees: z.array(attendeeSchema).optional().default([]),
});

export const updateMeetingSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  status: z.string().trim().max(40).optional(),
  leadId: dcUuidSchema.nullable().optional(),
  leadName: z.string().trim().max(160).optional(),
  projectId: dcUuidSchema.nullable().optional(),
  projectName: z.string().trim().max(160).optional(),
  analysisId: dcUuidSchema.nullable().optional(),
  summary: z.string().max(16000).optional(),
  errorMessage: z.string().max(2000).optional(),
  provider: z.literal('gemini').optional(),
  transcriptionModel: z.string().trim().max(120).nullable().optional(),
  analysisModel: z.string().trim().max(120).nullable().optional(),
  transcript: z.unknown().optional(),
  transcripts: z.unknown().optional(),
  analysis: z.unknown().optional(),
  attendees: z.array(attendeeSchema).optional(),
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
  /** Start transcription + analysis on the server as soon as the upload is confirmed (default on). */
  autoProcess: z.boolean().optional().default(true),
});

const MEETING_SELECT = `
  id
  organizationId
  leadId
  lead {
    id
    name
  }
  projectId
  project {
    id
    name
  }
  title
  status
  source
  language
  durationSeconds
  summary
  attendees
  errorMessage
  audioStoragePath
  audioFileName
  audioMimeType
  audioBytes
  createdByUid
  createdBy {
    uid
    name
  }
  createdAt
  updatedByUid
  updatedAt
  meetingTranscripts_on_meeting {
    language
    isPrimary
    transcript
    provider
    model
    updatedAt
  }
  aiAnalyses_on_meeting(orderBy: [{ createdAt: DESC }], limit: 1) {
    id
    analysis
    provider
    transcriptionModel
    analysisModel
    createdAt
  }
`;

export async function listOrgMeetings(
  ctx: AuthContext,
  organizationId: string,
  opts: { limit?: number; offset?: number; projectId?: string } = {},
) {
  await requireOrgPermission(ctx, organizationId, 'meetings.view');
  const limit = Math.min(Math.max(opts.limit ?? 50, 1), 200);
  const offset = Math.max(opts.offset ?? 0, 0);

  const res = await gqlRead<{ meetings: RawMeetingRow[] }>(
    opts.projectId
      ? `query ServerListProjectMeetings($orgId: UUID!, $projectId: UUID!, $limit: Int!, $offset: Int!) {
      meetings(
        where: { organizationId: { eq: $orgId }, projectId: { eq: $projectId } }
        orderBy: [{ createdAt: DESC }]
        limit: $limit
        offset: $offset
      ) {
        ${MEETING_SELECT}
      }
    }`
      : `query ServerListMeetings($orgId: UUID!, $limit: Int!, $offset: Int!) {
      meetings(
        where: { organizationId: { eq: $orgId } }
        orderBy: [{ createdAt: DESC }]
        limit: $limit
        offset: $offset
      ) {
        ${MEETING_SELECT}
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
    items: rows.map(hydrateMeetingDto),
    nextCursor: hasMore ? String(offset + limit) : null,
  };
}

export async function getMeetingDetail(
  ctx: AuthContext,
  organizationId: string,
  meetingId: string,
) {
  const member = await requireOrgMembership(ctx, organizationId);
  const res = await gqlRead<{ meeting: RawMeetingRow | null }>(
    `query ServerGetMeeting($id: UUID!) {
      meeting(id: $id) {
        ${MEETING_SELECT}
      }
    }`,
    { id: meetingId },
  );
  if (!res.meeting || res.meeting.organizationId !== organizationId) {
    throw new ApiError(404, 'NOT_FOUND', 'Meeting not found.');
  }
  const canView =
    member.permissions.includes('meetings.view') || res.meeting.createdByUid === ctx.uid;
  if (!canView) {
    throw new ApiError(403, 'FORBIDDEN', 'Missing meetings.view permission.');
  }
  return hydrateMeetingDto(res.meeting);
}

/** Server-internal: a project's meetings, newest first (background document sync; no user context). */
export async function listProjectMeetingsForJob(organizationId: string, projectId: string, limit = 200) {
  const res = await gqlRead<{ meetings: RawMeetingRow[] }>(
    `query ServerJobProjectMeetings($orgId: UUID!, $projectId: UUID!, $limit: Int!) {
      meetings(
        where: { organizationId: { eq: $orgId }, projectId: { eq: $projectId } }
        orderBy: [{ createdAt: DESC }]
        limit: $limit
      ) {
        ${MEETING_SELECT}
      }
    }`,
    { orgId: organizationId, projectId, limit },
  );
  return (res.meetings ?? []).map(hydrateMeetingDto);
}

/** Server-internal lookup (no user context) for background jobs that resume after a restart. */
export async function getMeetingForJob(organizationId: string, meetingId: string) {
  const res = await gqlRead<{ meeting: RawMeetingRow | null }>(
    `query ServerJobMeeting($id: UUID!) {
      meeting(id: $id) {
        ${MEETING_SELECT}
      }
    }`,
    { id: meetingId },
  );
  if (!res.meeting || res.meeting.organizationId !== organizationId) return null;
  return hydrateMeetingDto(res.meeting);
}

export async function createMeeting(
  ctx: AuthContext,
  organizationId: string,
  input: z.infer<typeof createMeetingSchema>,
) {
  await requireOrgPermission(ctx, organizationId, 'meetings.record');

  const meetingId = randomUUID();
  const status = input.source === 'transcript' && input.transcript ? 'transcribed' : 'recorded';

  if (input.transcript !== undefined && input.transcript !== null) {
    const primaryLang = input.language === 'auto' ? 'en' : input.language;
    await gqlWrite(
      `mutation ServerCreateMeetingWithTranscriptTx(
        $id: UUID!
        $orgId: UUID!
        $leadId: UUID
        $projectId: UUID
        $title: String!
        $status: String!
        $source: String!
        $language: String!
        $durationSeconds: Int!
        $attendees: Any
        $actorUid: String!
        $txLanguage: String!
        $transcript: Any!
        $provider: String!
        $model: String!
      ) @transaction {
        meeting_insert(
          data: {
            id: $id
            organizationId: $orgId
            leadId: $leadId
            projectId: $projectId
            title: $title
            status: $status
            source: $source
            language: $language
            durationSeconds: $durationSeconds
            attendees: $attendees
            createdByUid: $actorUid
            updatedByUid: $actorUid
          }
        )
        meetingTranscript_upsert(
          data: {
            meetingId: $id
            organizationId: $orgId
            language: $txLanguage
            isPrimary: true
            transcript: $transcript
            provider: $provider
            model: $model
          }
        )
      }`,
      {
        id: meetingId,
        orgId: organizationId,
        leadId: input.leadId ?? null,
        projectId: input.projectId ?? null,
        title: input.title,
        status,
        source: input.source,
        language: input.language,
        durationSeconds: input.durationSeconds,
        attendees: input.attendees ?? [],
        actorUid: ctx.uid,
        txLanguage: primaryLang,
        transcript: input.transcript,
        provider: input.provider,
        model: input.transcriptionModel ?? '',
      },
    );
  } else {
    await gqlWrite(
      `mutation ServerCreateMeeting(
        $id: UUID!
        $orgId: UUID!
        $leadId: UUID
        $projectId: UUID
        $title: String!
        $status: String!
        $source: String!
        $language: String!
        $durationSeconds: Int!
        $attendees: Any
        $actorUid: String!
      ) {
        meeting_insert(
          data: {
            id: $id
            organizationId: $orgId
            leadId: $leadId
            projectId: $projectId
            title: $title
            status: $status
            source: $source
            language: $language
            durationSeconds: $durationSeconds
            attendees: $attendees
            createdByUid: $actorUid
            updatedByUid: $actorUid
          }
        )
      }`,
      {
        id: meetingId,
        orgId: organizationId,
        leadId: input.leadId ?? null,
        projectId: input.projectId ?? null,
        title: input.title,
        status,
        source: input.source,
        language: input.language,
        durationSeconds: input.durationSeconds,
        attendees: input.attendees ?? [],
        actorUid: ctx.uid,
      },
    );
  }

  await recordActivity(organizationId, {
    action: 'meeting.created',
    entityType: 'meeting',
    entityId: meetingId,
    leadId: input.leadId ?? null,
    projectId: input.projectId ?? null,
    actorUid: ctx.uid,
    summary: `${ctx.name} created meeting "${input.title}"`,
  });

  await syncMeetingArchive(organizationId, meetingId);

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

  if (input.projectId && input.projectId !== existing.projectId) {
    await assertProjectInOrganization(organizationId, input.projectId);
  }

  const vars: Record<string, unknown> = { id: meetingId, updatedByUid: ctx.uid };
  if (input.title !== undefined) vars.title = input.title;
  if (input.status !== undefined) vars.status = input.status;
  if (input.leadId !== undefined) vars.leadId = input.leadId;
  if (input.projectId !== undefined) vars.projectId = input.projectId;

  // Moving between projects: the target must belong to this organisation, and its client comes with it.
  const moved = input.projectId !== undefined && input.projectId !== existing.projectId;
  if (moved && input.projectId) {
    const res = await gqlRead<{ project: { organizationId: string; leadId: string | null } | null }>(
      `query ServerMoveMeetingProject($id: UUID!) { project(id: $id) { organizationId leadId } }`,
      { id: input.projectId },
    );
    if (res.project?.organizationId !== organizationId) {
      throw new ApiError(404, 'NOT_FOUND', 'Project not found.');
    }
    vars.leadId = res.project.leadId;
  }
  if (input.summary !== undefined) vars.summary = input.summary;
  if (input.errorMessage !== undefined) vars.errorMessage = input.errorMessage;
  if (input.attendees !== undefined) vars.attendees = input.attendees;

  await gqlWrite(
    `mutation ServerUpdateMeeting(
      $id: UUID!
      $title: String
      $status: String
      $leadId: UUID
      $projectId: UUID
      $summary: String
      $errorMessage: String
      $attendees: Any
      $updatedByUid: String!
    ) {
      meeting_update(
        id: $id
        data: {
          title: $title
          status: $status
          leadId: $leadId
          projectId: $projectId
          summary: $summary
          errorMessage: $errorMessage
          attendees: $attendees
          updatedByUid: $updatedByUid
          updatedAt_expr: "request.time"
        }
      )
    }`,
    vars,
  );

  if (moved) {
    // The session's analyses move with it, so project overviews and plans include them.
    await gqlWrite(
      `mutation ServerMoveMeetingAnalyses($meetingId: UUID!, $projectId: UUID, $leadId: UUID) {
        aiAnalysis_updateMany(where: { meetingId: { eq: $meetingId } }, data: { projectId: $projectId, leadId: $leadId })
      }`,
      { meetingId, projectId: input.projectId, leadId: (vars.leadId as string | null | undefined) ?? null },
    );
  }

  const primaryLang = existing.language === 'auto' ? 'en' : existing.language;
  const provider = input.provider ?? existing.provider ?? 'gemini';
  const txModel = input.transcriptionModel ?? existing.transcriptionModel ?? '';

  const txRows: Array<{
    meetingId: string;
    organizationId: string;
    language: string;
    isPrimary: boolean;
    transcript: unknown;
    provider: string;
    model: string;
  }> = [];

  if (input.transcripts && typeof input.transcripts === 'object' && !Array.isArray(input.transcripts)) {
    for (const [langKey, val] of Object.entries(input.transcripts as Record<string, unknown>)) {
      if (val === undefined || val === null) continue;
      txRows.push({
        meetingId,
        organizationId,
        language: langKey,
        isPrimary: langKey === primaryLang,
        transcript: val,
        provider,
        model: txModel,
      });
    }
  }
  if (input.transcript !== undefined && input.transcript !== null) {
    const existingIdx = txRows.findIndex((r) => r.language === primaryLang);
    const primaryRow = {
      meetingId,
      organizationId,
      language: primaryLang,
      isPrimary: true,
      transcript: input.transcript,
      provider,
      model: txModel,
    };
    if (existingIdx >= 0) txRows[existingIdx] = primaryRow;
    else txRows.push(primaryRow);
  }

  if (txRows.length > 0) {
    if (!txRows.some((r) => r.isPrimary)) txRows[0]!.isPrimary = true;
    await gqlWrite(
      `mutation ServerUpsertMeetingTranscripts($rows: [MeetingTranscript_Data!]!) {
        meetingTranscript_upsertMany(data: $rows)
      }`,
      { rows: txRows },
    );
  }

  if (input.analysis !== undefined && input.analysis !== null) {
    await gqlWrite(
      `mutation ServerInsertManualMeetingAnalysis(
        $orgId: UUID!
        $leadId: UUID
        $projectId: UUID
        $meetingId: UUID!
        $title: String!
        $sourceType: String!
        $sourceFileName: String!
        $language: String!
        $provider: String!
        $txModel: String
        $axModel: String!
        $analysis: Any!
        $createdByUid: String!
      ) {
        aiAnalysis_insert(
          data: {
            organizationId: $orgId
            leadId: $leadId
            projectId: $projectId
            meetingId: $meetingId
            title: $title
            sourceType: $sourceType
            sourceFileName: $sourceFileName
            language: $language
            provider: $provider
            transcriptionModel: $txModel
            analysisModel: $axModel
            analysis: $analysis
            createdByUid: $createdByUid
          }
        )
      }`,
      {
        orgId: organizationId,
        leadId: input.leadId !== undefined ? input.leadId : existing.leadId,
        projectId: input.projectId !== undefined ? input.projectId : existing.projectId,
        meetingId,
        title: input.title ?? existing.title,
        sourceType: existing.source === 'transcript' ? 'text' : 'recording',
        sourceFileName: existing.audioFileName || '',
        language: existing.language,
        provider,
        txModel: txModel || null,
        axModel: input.analysisModel ?? existing.analysisModel ?? 'gemini-3.8-flash',
        analysis: input.analysis,
        createdByUid: ctx.uid,
      },
    );
  }

  await syncMeetingArchive(organizationId, meetingId);
  if (input.analysis !== undefined && input.analysis !== null) {
    // An analysis saved from the browser: update saved PDF documents in the background.
    const { scheduleMeetingDocumentSync } = await import('../documents/auto-sync.ts');
    scheduleMeetingDocumentSync(organizationId, meetingId, ctx.uid);
  }
  scheduleRealtimeSignal({
    organizationId,
    channels: ['meetings', 'projects', 'analyses', 'dashboard'],
    entityType: 'meeting',
    entityId: meetingId,
    projectId: input.projectId ?? existing.projectId,
    actorUid: ctx.uid,
    source: 'server',
  });

  return getMeetingDetail(ctx, organizationId, meetingId);
}

async function assertProjectInOrganization(organizationId: string, projectId: string): Promise<void> {
  const res = await gqlRead<{ project: { organizationId: string } | null }>(
    `query ServerCheckProjectOrg($id: UUID!) { project(id: $id) { organizationId } }`,
    { id: projectId },
  );
  if (!res.project || res.project.organizationId !== organizationId) {
    throw new ApiError(404, 'NOT_FOUND', 'Project not found.');
  }
}

/**
 * Moves a meeting (session) into another project, or into a project created on the spot, and keeps
 * everything derived from the link in step: the meeting's client, its AI analyses (project
 * pages and plans read them by project), its saved PDF documents, the storage archive and the
 * live-sync signals. Plans already generated keep their own record of the meetings they used.
 */
export async function moveMeetingToProject(
  ctx: AuthContext,
  organizationId: string,
  meetingId: string,
  input: MoveMeetingInput,
) {
  const existing = await getMeetingDetail(ctx, organizationId, meetingId);
  const member = await requireOrgMembership(ctx, organizationId);
  if (!canMoveMeeting(member.permissions, existing, ctx.uid)) {
    throw new ApiError(403, 'FORBIDDEN', 'Missing meetings.record permission.');
  }
  const busy = () =>
    new ApiError(409, 'CONFLICT', 'This session is still being processed. Move it when processing finishes.');

  let target: { projectId: string | null; projectLeadId: string | null; projectName: string };
  if (input.newProject) {
    // Checked before the project exists so a refused move never leaves an empty project behind.
    if (isMeetingBusy(existing)) throw busy();
    const leadId = leadForNewProject(existing, input.newProject.leadId);
    if (!leadId) throw new ApiError(400, 'VALIDATION_ERROR', 'Choose a client for the new project.');
    const created = await createProject(
      ctx,
      organizationId,
      createProjectSchema.parse({ leadId, name: input.newProject.name }),
    );
    target = { projectId: created.id, projectLeadId: created.leadId, projectName: created.name };
  } else if (input.projectId) {
    // 404 outside this organization, 403 for a project the member cannot see.
    const project = await getProjectDetail(ctx, organizationId, input.projectId);
    target = { projectId: project.id, projectLeadId: project.leadId, projectName: project.name };
  } else {
    target = { projectId: null, projectLeadId: null, projectName: '' };
  }

  const plan = planMeetingMove(existing, target);
  if (plan.action === 'noop') return existing;
  if (!input.newProject && isMeetingBusy(existing)) throw busy();

  const archiveBefore = await getMeetingArchiveFolder(organizationId, meetingId);

  await gqlWrite(
    `mutation ServerMoveMeetingToProject(
      $id: UUID!
      $orgId: UUID!
      $idText: String!
      $projectId: UUID
      $leadId: UUID
      $actorUid: String!
    ) @transaction {
      meeting_update(
        id: $id
        data: { projectId: $projectId, leadId: $leadId, updatedByUid: $actorUid, updatedAt_expr: "request.time" }
      )
      aiAnalysis_updateMany(
        where: { meetingId: { eq: $id } }
        data: { projectId: $projectId, leadId: $leadId }
      )
      pdfDocument_updateMany(
        where: { organizationId: { eq: $orgId }, scopeKind: { eq: "meeting" }, scopeId: { eq: $idText } }
        data: { projectId: $projectId }
      )
    }`,
    {
      id: meetingId,
      orgId: organizationId,
      idText: meetingId,
      projectId: plan.projectId,
      leadId: plan.leadId,
      actorUid: ctx.uid,
    },
  );

  await syncMeetingArchive(organizationId, meetingId);
  await dropMovedMeetingArchive(organizationId, meetingId, archiveBefore);

  await recordActivity(organizationId, {
    action: 'meeting.moved',
    entityType: 'meeting',
    entityId: meetingId,
    leadId: plan.leadId,
    projectId: plan.projectId ?? plan.fromProjectId,
    actorUid: ctx.uid,
    summary: plan.projectId
      ? `${ctx.name} moved meeting "${existing.title}" to project "${target.projectName}"`
      : `${ctx.name} took meeting "${existing.title}" out of project "${existing.projectName || 'Project'}"`,
  });

  // Both project pages refresh: the one the meeting left and the one it joined.
  for (const projectId of new Set([plan.projectId, plan.fromProjectId])) {
    scheduleRealtimeSignal({
      organizationId,
      channels: ['meetings', 'projects', 'analyses', 'dashboard'],
      entityType: 'meeting',
      entityId: meetingId,
      projectId,
      actorUid: ctx.uid,
      source: 'server',
    });
  }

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
    `mutation ServerDeleteMeeting($id: UUID!) {
      meeting_delete(id: $id)
    }`,
    { id: meetingId },
  );

  await deleteMeetingArchive(organizationId, {
    id: meetingId,
    title: existing.title,
    createdAt: existing.createdAt,
    audioStoragePath: existing.audioStoragePath,
    lead: existing.leadId ? { id: existing.leadId, name: existing.leadName || 'Client' } : null,
    project: existing.projectId ? { id: existing.projectId, name: existing.projectName || 'Project' } : null,
  });

  if (existing.audioStoragePath) {
    await deleteStorageObject(existing.audioStoragePath).catch(() => undefined);
  }
  // Long-meeting job files (progress state + part transcripts). Lazy import avoids a cycle.
  await import('./meeting_chunked.service.ts')
    .then((m) => m.deleteMeetingJobData(organizationId, meetingId))
    .catch(() => undefined);

  await recordActivity(organizationId, {
    action: 'meeting.deleted',
    entityType: 'meeting',
    entityId: meetingId,
    leadId: existing.leadId,
    projectId: existing.projectId,
    actorUid: ctx.uid,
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
  const storagePath = await resolveMeetingAudioUploadPath(organizationId, meetingId, safeName);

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

  if (!isOrgMeetingAudioPath(input.storagePath, organizationId, meetingId)) {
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
      $updatedByUid: String!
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
          updatedByUid: $updatedByUid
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
      updatedByUid: ctx.uid,
    },
  );

  await syncMeetingArchive(organizationId, meetingId);
  scheduleRealtimeSignal({
    organizationId,
    channels: ['meetings'],
    entityType: 'meeting',
    entityId: meetingId,
    actorUid: ctx.uid,
    source: 'server',
  });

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
