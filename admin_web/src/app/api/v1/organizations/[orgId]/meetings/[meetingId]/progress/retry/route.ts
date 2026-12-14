import { requireAuth } from '@/server/auth/context';
import { ok, withApiRoute } from '@/server/http/response';
import { retryMeetingJob } from '@/server/services/meeting_chunked.service';

type Params = { params: Promise<{ orgId: string; meetingId: string }> };

/** Redo only the failed parts (and the final merge) of a long meeting job. */
export const POST = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId, meetingId } = await params;
  return ok(await retryMeetingJob(ctx, orgId, meetingId), { requestId }, { status: 202 });
});
