import { requireAuth } from '@/server/auth/context';
import { ok, withApiRoute } from '@/server/http/response';
import { issueMeetingDownloadUrl } from '@/server/services/meeting.service';

type Params = { params: Promise<{ orgId: string; meetingId: string }> };

export const GET = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId, meetingId } = await params;
  const download = await issueMeetingDownloadUrl(ctx, orgId, meetingId);
  return ok(download, { requestId });
});
