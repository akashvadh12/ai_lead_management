import { requireAuth } from '@/server/auth/context';
import { ok, withApiRoute } from '@/server/http/response';
import { transcribeMeeting, transcribeMeetingSchema } from '@/server/services/meeting_ai.service';
import { assertMeetingNotProcessing } from '@/server/services/meeting_jobs.service';

type Params = { params: Promise<{ orgId: string; meetingId: string }> };

export const maxDuration = 300;

/** Generate or regenerate the session transcript(s) from the uploaded audio. */
export const POST = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId, meetingId } = await params;
  const body = transcribeMeetingSchema.parse(await req.json().catch(() => ({})));
  // Translating a missing language only reads the stored transcript; a full run must not
  // overlap the automatic background run.
  if (!body.onlyMissing) await assertMeetingNotProcessing(orgId, meetingId);
  return ok(await transcribeMeeting(ctx, orgId, meetingId, body), { requestId });
});
