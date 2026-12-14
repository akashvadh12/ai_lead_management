import 'server-only';
import { after } from 'next/server';
import { getFunctions } from 'firebase-admin/functions';
import { z } from 'zod';
import type { AuthContext } from '../auth/context.ts';
import { requireOrgMembership, requireOrgPermission } from '../authorization/tenant.ts';
import { gqlRead, gqlWrite } from '../firebase/admin.ts';
import { ApiError } from '../http/errors.ts';
import { publishRealtimeSignal, scheduleRealtimeSignal } from '../realtime/signals.ts';
import { getMeetingDetail } from './meeting.service.ts';
import { analyzeMeeting, transcribeMeeting } from './meeting_ai.service.ts';
import { hasActiveChunkedJob, waitForChunkedJob } from './meeting_chunked.service.ts';
import { autoProcessKey, isJobInFlight, planEnqueue } from './meeting-auto-process.ts';

const JOB_FIELDS = `id organizationId meetingId idempotencyKey status attempts errorMessage triggeredByUid
        startedAt completedAt createdAt updatedAt`;

export const enqueueMeetingProcessSchema = z.object({
  idempotencyKey: z.string().trim().min(8).max(120).optional(),
  language: z.enum(['auto', 'en', 'hi', 'hinglish']).optional(),
  languages: z.array(z.enum(['en', 'hi', 'hinglish'])).max(3).optional(),
  analyze: z.boolean().optional().default(true),
});

interface SqlJob {
  id: string;
  organizationId: string;
  meetingId: string;
  idempotencyKey: string;
  status: string;
  attempts: number;
  errorMessage: string;
  triggeredByUid: string | null;
  startedAt: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

function serializeJob(job: SqlJob) {
  return {
    ...job,
    triggeredBy: job.triggeredByUid ?? '',
  };
}

function scheduleBackgroundJob(task: () => Promise<void>): void {
  try {
    after(task);
  } catch {
    void task();
  }
}

async function runInProcessMeetingJob(opts: {
  ctx: AuthContext;
  jobId: string;
  organizationId: string;
  meetingId: string;
  hasAudio: boolean;
  attempt: number;
  language?: 'auto' | 'en' | 'hi' | 'hinglish';
  languages?: Array<'en' | 'hi' | 'hinglish'>;
  analyze: boolean;
}): Promise<void> {
  try {
    await gqlWrite(
      `mutation ServerJobMarkProcessing($jobId: UUID!, $attempts: Int!, $startedAt: Timestamp!) {
        meetingProcessingJob_update(
          id: $jobId
          data: { status: "processing", attempts: $attempts, errorMessage: "", startedAt: $startedAt, updatedAt_expr: "request.time" }
        )
      }`,
      { jobId: opts.jobId, attempts: opts.attempt, startedAt: new Date().toISOString() },
    );

    if (opts.hasAudio) {
      await transcribeMeeting(opts.ctx, opts.organizationId, opts.meetingId, {
        language: opts.language,
        languages: opts.languages ?? ['en', 'hi', 'hinglish'],
        analyze: opts.analyze,
        onlyMissing: false,
      });
      // Long recordings continue as a chunked job; wait for it before completing this job.
      const chunked = await waitForChunkedJob(opts.meetingId);
      if (chunked?.status === 'failed') throw new Error(chunked.error || 'Long meeting processing failed.');
    } else {
      await analyzeMeeting(opts.ctx, opts.organizationId, opts.meetingId, {
        language: opts.language,
      });
    }

    await gqlWrite(
      `mutation ServerJobMarkCompleted($jobId: UUID!, $completedAt: Timestamp!) {
        meetingProcessingJob_update(
          id: $jobId
          data: { status: "completed", errorMessage: "", completedAt: $completedAt, updatedAt_expr: "request.time" }
        )
      }`,
      { jobId: opts.jobId, completedAt: new Date().toISOString() },
    );
  } catch (err) {
    const msg = (err instanceof Error ? err.message : 'Background processing failed.').slice(0, 1500);
    await gqlWrite(
      `mutation ServerJobMarkFailed($jobId: UUID!, $msg: String!) {
        meetingProcessingJob_update(
          id: $jobId
          data: { status: "failed", errorMessage: $msg, updatedAt_expr: "request.time" }
        )
      }`,
      { jobId: opts.jobId, msg },
    ).catch(() => undefined);
    // Never leave the meeting showing "Queued" / "Processing" after the run died: the UIs then
    // offer the manual Process / Transcribe button as the retry.
    await gqlWrite(
      `mutation ServerJobMarkMeetingFailed($id: UUID!, $msg: String!) {
        meeting_update(id: $id, data: { status: "failed", errorMessage: $msg, updatedAt_expr: "request.time" })
      }`,
      { id: opts.meetingId, msg },
    ).catch(() => undefined);
    await publishRealtimeSignal({
      organizationId: opts.organizationId,
      channels: ['meetings', 'dashboard'],
      entityType: 'meeting',
      entityId: opts.meetingId,
      actorUid: opts.ctx.uid,
      source: 'server',
    });
  }
}

export async function enqueueMeetingProcessing(
  ctx: AuthContext,
  organizationId: string,
  meetingId: string,
  input: z.infer<typeof enqueueMeetingProcessSchema>,
) {
  await requireOrgPermission(ctx, organizationId, 'meetings.record');
  const meeting = await getMeetingDetail(ctx, organizationId, meetingId);
  if (!meeting.audioStoragePath && !meeting.transcript) {
    throw new ApiError(400, 'BAD_REQUEST', 'Upload an audio recording or attach a transcript before processing.');
  }

  const langSuffix = `${input.language ?? 'auto'}-${(input.languages ?? ['en', 'hi', 'hinglish']).join(',')}`;
  const key = input.idempotencyKey || `${meetingId}-${meeting.updatedAt}-${langSuffix}`;
  const findByKey = async () =>
    (
      await gqlRead<{ meetingProcessingJobs: SqlJob[] }>(
        `query ServerFindJobByKey($meetingId: UUID!, $key: String!) {
          meetingProcessingJobs(where: { meetingId: { eq: $meetingId }, idempotencyKey: { eq: $key } }, limit: 1) {
            ${JOB_FIELDS}
          }
        }`,
        { meetingId, key },
      )
    ).meetingProcessingJobs?.[0] ?? null;
  const [byKey, recent, chunkedActive] = await Promise.all([
    findByKey(),
    listRecentMeetingJobs(meetingId),
    hasActiveChunkedJob(organizationId, meetingId),
  ]);

  // One run per meeting at a time: a second upload event, a double click, or the manual
  // button pressed while the automatic run is going all land on the job that is in flight.
  const plan = planEnqueue({ byKey, recent, chunkedActive });
  if (plan.action === 'reuse') return { job: serializeJob(plan.job), deduplicated: true };
  if (plan.action === 'busy') {
    throw new ApiError(409, 'CONFLICT', 'This meeting is already being processed in the background.');
  }

  let jobId: string;
  let attempt = 1;
  if (plan.action === 'retry') {
    // Failed (or died) earlier with this key: run it again on the same job row.
    jobId = plan.job.id;
    attempt = (plan.job.attempts ?? 0) + 1;
    await gqlWrite(
      `mutation ServerJobRequeue($jobId: UUID!, $triggeredByUid: String!) {
        meetingProcessingJob_update(
          id: $jobId
          data: { status: "queued", errorMessage: "", triggeredByUid: $triggeredByUid, updatedAt_expr: "request.time" }
        )
      }`,
      { jobId, triggeredByUid: ctx.uid },
    );
  } else {
    try {
      jobId = (await insertJob()).meetingProcessingJob_insert.id;
    } catch (err) {
      // Lost a race with an identical request (unique idempotency key): use its job.
      const raced = await findByKey().catch(() => null);
      if (raced) return { job: serializeJob(raced), deduplicated: true };
      throw err;
    }
  }

  await gqlWrite(
    `mutation ServerJobMarkMeetingQueued($id: UUID!) {
      meeting_update(id: $id, data: { status: "queued", errorMessage: "", updatedAt_expr: "request.time" })
    }`,
    { id: meetingId },
  ).catch(() => undefined);

  async function insertJob() {
    return gqlWrite<{ meetingProcessingJob_insert: { id: string } }>(
    `mutation ServerInsertJob(
      $orgId: UUID!
      $meetingId: UUID!
      $key: String!
      $triggeredByUid: String!
    ) {
      meetingProcessingJob_insert(
        data: {
          organizationId: $orgId
          meetingId: $meetingId
          idempotencyKey: $key
          status: "queued"
          attempts: 0
          errorMessage: ""
          triggeredByUid: $triggeredByUid
        }
      )
    }`,
    {
      orgId: organizationId,
      meetingId,
      key,
      triggeredByUid: ctx.uid,
    },
  );
  }

  const shouldUseCloudTasks =
    process.env.CLOUD_TASKS_ENABLED === 'true' ||
    (process.env.NODE_ENV === 'production' && process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATOR !== 'true');

  let enqueuedViaCloudTasks = false;
  if (shouldUseCloudTasks) {
    const region = process.env.FUNCTIONS_REGION || 'us-central1';
    const queueName = `locations/${region}/functions/processMeetingJob`;
    try {
      await getFunctions().taskQueue(queueName).enqueue({
        jobId,
        organizationId,
        meetingId,
        triggeredBy: ctx.uid,
        language: input.language ?? meeting.language ?? 'auto',
        languages: input.languages ?? ['en', 'hi', 'hinglish'],
        analyze: input.analyze,
      });
      enqueuedViaCloudTasks = true;
    } catch {
      // Fall back to Next.js after() execution when Cloud Tasks isn't wired.
    }
  }

  if (!enqueuedViaCloudTasks) {
    scheduleBackgroundJob(() =>
      runInProcessMeetingJob({
        ctx,
        jobId,
        organizationId,
        meetingId,
        hasAudio: Boolean(meeting.audioStoragePath),
        attempt,
        language: input.language,
        languages: input.languages,
        analyze: input.analyze,
      }),
    );
  }

  const job = await getMeetingJobStatus(ctx, organizationId, meetingId, jobId);
  scheduleRealtimeSignal({
    organizationId,
    channels: ['meetings'],
    entityType: 'meeting',
    entityId: meetingId,
    projectId: meeting.projectId,
    actorUid: ctx.uid,
    source: 'server',
  });
  return { job, deduplicated: false };
}

export async function getMeetingJobStatus(
  ctx: AuthContext,
  organizationId: string,
  meetingId: string,
  jobId: string,
) {
  await requireOrgMembership(ctx, organizationId);
  const res = await gqlRead<{ meetingProcessingJob: SqlJob | null }>(
    `query ServerGetJob($id: UUID!) {
      meetingProcessingJob(id: $id) {
        id organizationId meetingId idempotencyKey status attempts errorMessage triggeredByUid
        startedAt completedAt createdAt updatedAt
      }
    }`,
    { id: jobId },
  );
  const job = res.meetingProcessingJob;
  if (!job || job.organizationId !== organizationId || job.meetingId !== meetingId) {
    throw new ApiError(404, 'NOT_FOUND', 'Processing job not found.');
  }
  return serializeJob(job);
}

async function listRecentMeetingJobs(meetingId: string): Promise<SqlJob[]> {
  const res = await gqlRead<{ meetingProcessingJobs: SqlJob[] }>(
    `query ServerRecentMeetingJobs($meetingId: UUID!) {
      meetingProcessingJobs(where: { meetingId: { eq: $meetingId } }, orderBy: [{ createdAt: DESC }], limit: 5) {
        ${JOB_FIELDS}
      }
    }`,
    { meetingId },
  );
  return res.meetingProcessingJobs ?? [];
}

/**
 * Guard for the direct /transcribe and /analyze routes: refuses to start a second run while a
 * queued job or a long-meeting run is already processing this meeting.
 */
export async function assertMeetingNotProcessing(organizationId: string, meetingId: string): Promise<void> {
  const [recent, chunkedActive] = await Promise.all([
    listRecentMeetingJobs(meetingId),
    hasActiveChunkedJob(organizationId, meetingId),
  ]);
  if (chunkedActive || recent.some((j) => j.organizationId === organizationId && isJobInFlight(j))) {
    throw new ApiError(409, 'CONFLICT', 'This meeting is already being processed in the background.');
  }
}

/**
 * Called when a recording upload is confirmed (the meeting is over): queues transcription and
 * analysis on the server right away, so nobody has to press "Process" or keep the app open.
 * Idempotent per uploaded file. Never throws: the upload itself already succeeded, and the
 * manual button stays available as the retry.
 */
export async function autoProcessAfterUpload(
  ctx: AuthContext,
  organizationId: string,
  meetingId: string,
  storagePath: string,
): Promise<{ job: ReturnType<typeof serializeJob>; deduplicated: boolean } | null> {
  try {
    return await enqueueMeetingProcessing(ctx, organizationId, meetingId, {
      idempotencyKey: autoProcessKey(meetingId, storagePath),
      analyze: true,
    });
  } catch (err) {
    console.warn('[meetings] auto-process after upload was not started', meetingId, err instanceof Error ? err.message : err);
    return null;
  }
}
