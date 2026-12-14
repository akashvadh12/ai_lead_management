import { requireAuth } from '@/server/auth/context';
import { ok, withApiRoute } from '@/server/http/response';
import { updateMeetingInsights } from '@/server/services/meeting_insights.service';

type Params = { params: Promise<{ orgId: string; meetingId: string }> };

export const PATCH = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId, meetingId } = await params;
  const body = await req.json();
  return ok(await updateMeetingInsights(ctx, orgId, meetingId, body), { requestId });
});
