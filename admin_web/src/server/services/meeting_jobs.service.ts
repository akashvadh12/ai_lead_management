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
import { waitForChunkedJob } from './meeting_chunked.service.ts';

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
  language?: 'auto' | 'en' | 'hi' | 'hinglish';
  languages?: Array<'en' | 'hi' | 'hinglish'>;
  analyze: boolean;
}): Promise<void> {
  try {
    await gqlWrite(
      `mutation ServerJobMarkProcessing($jobId: UUID!, $startedAt: Timestamp!) {
        meetingProcessingJob_update(
          id: $jobId
          data: { status: "processing", attempts: 1, errorMessage: "", startedAt: $startedAt, updatedAt_expr: "request.time" }
        )
      }`,
      { jobId: opts.jobId, startedAt: new Date().toISOString() },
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
  const existing = await gqlRead<{ meetingProcessingJobs: SqlJob[] }>(
    `query ServerFindJobByKey($meetingId: UUID!, $key: String!) {
      meetingProcessingJobs(where: { meetingId: { eq: $meetingId }, idempotencyKey: { eq: $key } }, limit: 1) {
        id organizationId meetingId idempotencyKey status attempts errorMessage triggeredByUid
        startedAt completedAt createdAt updatedAt
      }
    }`,
    { meetingId, key },
  );

  if (existing.meetingProcessingJobs?.[0]) {
    return {
      job: serializeJob(existing.meetingProcessingJobs[0]),
      deduplicated: true,
    };
  }

  const created = await gqlWrite<{ meetingProcessingJob_insert: { id: string } }>(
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

  const jobId = created.meetingProcessingJob_insert.id;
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
