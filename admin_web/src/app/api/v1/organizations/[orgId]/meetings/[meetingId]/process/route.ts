import { requireAuth } from '@/server/auth/context';
import { ok, withApiRoute } from '@/server/http/response';
import {
  enqueueMeetingProcessSchema,
  enqueueMeetingProcessing,
} from '@/server/services/meeting_jobs.service';

type Params = { params: Promise<{ orgId: string; meetingId: string }> };

// The queued run continues after the 202 response (next/server after()).
export const maxDuration = 300;

export const POST = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId, meetingId } = await params;
  const raw = await req.json().catch(() => ({}));
  const body = enqueueMeetingProcessSchema.parse(raw);
  const res = await enqueueMeetingProcessing(ctx, orgId, meetingId, body);
  return ok(res, { requestId }, { status: 202 });
});
