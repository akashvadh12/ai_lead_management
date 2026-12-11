import { requireAuth } from '@/server/auth/context';
import { ok, withApiRoute } from '@/server/http/response';
import { getMeetingProgress } from '@/server/services/meeting_chunked.service';

type Params = { params: Promise<{ orgId: string; meetingId: string }> };

/** Live progress of a long (chunked) meeting job: parts, growing transcript, early key points. */
export const GET = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId, meetingId } = await params;
  return ok(await getMeetingProgress(ctx, orgId, meetingId), { requestId });
});
