import { requireAuth } from '@/server/auth/context';
import { ok, withApiRoute } from '@/server/http/response';
import { sendAnalysisSchema, sendMeetingAnalysis } from '@/server/services/meeting_ai.service';

type Params = { params: Promise<{ orgId: string; meetingId: string }> };

/** Send the session's analysis to project members. */
export const POST = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId, meetingId } = await params;
  const body = sendAnalysisSchema.parse(await req.json().catch(() => ({})));
  return ok(await sendMeetingAnalysis(ctx, orgId, meetingId, body), { requestId });
});
