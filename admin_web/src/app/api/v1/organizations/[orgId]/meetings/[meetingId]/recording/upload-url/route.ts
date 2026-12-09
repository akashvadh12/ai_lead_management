import { requireAuth } from '@/server/auth/context';
import { ok, withApiRoute } from '@/server/http/response';
import {
  issueMeetingUploadUrl,
  requestUploadUrlSchema,
} from '@/server/services/meeting.service';

type Params = { params: Promise<{ orgId: string; meetingId: string }> };

export const POST = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId, meetingId } = await params;
  const body = requestUploadUrlSchema.parse(await req.json());
  const upload = await issueMeetingUploadUrl(ctx, orgId, meetingId, body);
  return ok(upload, { requestId });
});
