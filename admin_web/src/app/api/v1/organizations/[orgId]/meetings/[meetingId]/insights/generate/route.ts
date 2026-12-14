import { requireAuth } from '@/server/auth/context';
import { ok, withApiRoute } from '@/server/http/response';
import { generateMeetingInsightsForMeeting } from '@/server/services/meeting_insights.service';

type Params = { params: Promise<{ orgId: string; meetingId: string }> };

export const POST = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId, meetingId } = await params;
  return ok(await generateMeetingInsightsForMeeting(ctx, orgId, meetingId), { requestId });
});
