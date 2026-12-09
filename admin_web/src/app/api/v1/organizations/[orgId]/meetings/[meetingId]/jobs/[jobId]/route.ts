import { requireAuth } from '@/server/auth/context';
import { ok, withApiRoute } from '@/server/http/response';
import { getMeetingJobStatus } from '@/server/services/meeting_jobs.service';

type Params = { params: Promise<{ orgId: string; meetingId: string; jobId: string }> };

export const GET = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId, meetingId, jobId } = await params;
  const job = await getMeetingJobStatus(ctx, orgId, meetingId, jobId);
  return ok(job, { requestId });
});
