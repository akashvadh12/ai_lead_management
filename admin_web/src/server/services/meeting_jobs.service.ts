import 'server-only';
import { getFunctions } from 'firebase-admin/functions';
import { z } from 'zod';
import type { AuthContext } from '../auth/context.ts';
import { requireOrgMembership, requireOrgPermission } from '../authorization/tenant.ts';
import { gqlRead, gqlWrite } from '../firebase/admin.ts';
import { ApiError } from '../http/errors.ts';
import { getMeetingDetail } from './meeting.service.ts';

export const enqueueMeetingProcessSchema = z.object({
  idempotencyKey: z.string().trim().min(8).max(120).optional(),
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

  const key = input.idempotencyKey || `${meetingId}-${meeting.updatedAt}`;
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

  const region = process.env.FUNCTIONS_REGION || 'us-central1';
  const queueName = `locations/${region}/functions/processMeetingJob`;
  try {
    await getFunctions().taskQueue(queueName).enqueue({
      jobId,
      organizationId,
      meetingId,
      triggeredBy: ctx.uid,
    });
  } catch (err) {
    // Allow local emulator/non-Cloud-Tasks testing to still inspect queued job state cleanly
    if (process.env.NODE_ENV === 'production' && process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATOR !== 'true') {
      await gqlWrite(
        `mutation ServerMarkEnqueueFailed($jobId: UUID!, $msg: String!) {
          meetingProcessingJob_update(id: $jobId, data: { status: "failed", errorMessage: $msg })
        }`,
        { jobId, msg: err instanceof Error ? err.message : 'Failed to enqueue worker.' },
      );
      throw new ApiError(502, 'INTERNAL_ERROR', 'Unable to enqueue background meeting processor.');
    }
  }

  const job = await getMeetingJobStatus(ctx, organizationId, meetingId, jobId);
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
