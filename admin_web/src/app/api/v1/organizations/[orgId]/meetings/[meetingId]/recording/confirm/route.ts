import { requireAuth } from '@/server/auth/context';
import { ok, withApiRoute } from '@/server/http/response';
import {
  confirmMeetingRecording,
  confirmRecordingSchema,
  getMeetingDetail,
} from '@/server/services/meeting.service';
import { autoProcessAfterUpload } from '@/server/services/meeting_jobs.service';

type Params = { params: Promise<{ orgId: string; meetingId: string }> };

// The automatic processing run continues after the response (next/server after()).
export const maxDuration = 300;

export const POST = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId, meetingId } = await params;
  const body = confirmRecordingSchema.parse(await req.json());
  const meeting = await confirmMeetingRecording(ctx, orgId, meetingId, body);
  if (!body.autoProcess) return ok(meeting, { requestId });
  // The recording is in: the meeting is over, so processing starts here on the server
  // without waiting for anyone to press "Process" (idempotent per uploaded file).
  const started = await autoProcessAfterUpload(ctx, orgId, meetingId, body.storagePath);
  if (!started) return ok({ ...meeting, processingJob: null }, { requestId });
  const fresh = await getMeetingDetail(ctx, orgId, meetingId).catch(() => meeting);
  return ok({ ...fresh, processingJob: started.job }, { requestId });
});
