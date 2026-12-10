import { requireAuth } from '@/server/auth/context';
import { ok, withApiRoute } from '@/server/http/response';
import {
  deleteMeeting,
  getMeetingDetail,
  updateMeeting,
  updateMeetingSchema,
} from '@/server/services/meeting.service';

type Params = { params: Promise<{ orgId: string; meetingId: string }> };

export const GET = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId, meetingId } = await params;
  const meeting = await getMeetingDetail(ctx, orgId, meetingId);
  return ok(meeting, { requestId });
});

export const PATCH = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId, meetingId } = await params;
  const body = updateMeetingSchema.parse(await req.json());
  const meeting = await updateMeeting(ctx, orgId, meetingId, body);
  return ok(meeting, { requestId });
});

export const DELETE = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId, meetingId } = await params;
  const result = await deleteMeeting(ctx, orgId, meetingId);
  return ok(result, { requestId });
});
