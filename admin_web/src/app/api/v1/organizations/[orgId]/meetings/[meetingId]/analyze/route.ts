import { requireAuth } from '@/server/auth/context';
import { ok, withApiRoute } from '@/server/http/response';
import { analyzeMeeting, analyzeMeetingSchema } from '@/server/services/meeting_ai.service';
import { assertMeetingNotProcessing } from '@/server/services/meeting_jobs.service';

type Params = { params: Promise<{ orgId: string; meetingId: string }> };

export const maxDuration = 300;

/** Generate or regenerate the meeting analysis from the transcript. */
export const POST = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId, meetingId } = await params;
  const body = analyzeMeetingSchema.parse(await req.json().catch(() => ({})));
  await assertMeetingNotProcessing(orgId, meetingId);
  return ok(await analyzeMeeting(ctx, orgId, meetingId, body), { requestId });
});
