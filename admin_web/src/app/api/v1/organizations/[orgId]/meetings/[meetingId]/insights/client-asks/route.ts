import { requireAuth } from '@/server/auth/context';
import { ok, withApiRoute } from '@/server/http/response';
import { generateClientAsksForMeeting } from '@/server/services/client_asks.service';

export const maxDuration = 300;

type Params = { params: Promise<{ orgId: string; meetingId: string }> };

export const POST = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId, meetingId } = await params;
  return ok(await generateClientAsksForMeeting(ctx, orgId, meetingId), { requestId });
});
