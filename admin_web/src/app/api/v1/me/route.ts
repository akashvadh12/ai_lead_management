import { requireAuth } from '@/server/auth/context';
import { ok, withApiRoute } from '@/server/http/response';
import { getMe } from '@/server/services/profile.service';

export const GET = withApiRoute(async (req, _ctx, requestId) => {
  const ctx = await requireAuth(req);
  const me = await getMe(ctx);
  return ok(me, { requestId });
});
