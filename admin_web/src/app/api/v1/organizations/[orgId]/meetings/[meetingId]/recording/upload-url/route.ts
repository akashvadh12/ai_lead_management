import { requireAuth } from '@/server/auth/context';
import { ok, withApiRoute } from '@/server/http/response';
import {
  issueMeetingUploadUrl,
  requestUploadUrlSchema,
} from '@/server/services/meeting.service';
import { getPublicOrigin } from '@/server/storage/gcs';

type Params = { params: Promise<{ orgId: string; meetingId: string }> };

export const POST = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId, meetingId } = await params;
  const body = requestUploadUrlSchema.parse(await req.json());
  const upload = await issueMeetingUploadUrl(ctx, orgId, meetingId, body, getPublicOrigin(req));
  return ok(upload, { requestId });
});
