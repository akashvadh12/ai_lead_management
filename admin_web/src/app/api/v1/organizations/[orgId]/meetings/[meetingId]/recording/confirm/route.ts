import { requireAuth } from '@/server/auth/context';
import { ok, withApiRoute } from '@/server/http/response';
import {
  confirmMeetingRecording,
  confirmRecordingSchema,
} from '@/server/services/meeting.service';

type Params = { params: Promise<{ orgId: string; meetingId: string }> };

export const POST = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId, meetingId } = await params;
  const body = confirmRecordingSchema.parse(await req.json());
  const meeting = await confirmMeetingRecording(ctx, orgId, meetingId, body);
  return ok(meeting, { requestId });
});
