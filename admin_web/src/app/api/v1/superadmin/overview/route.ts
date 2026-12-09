import { requireAuth } from '@/server/auth/context';
import { ok, withApiRoute } from '@/server/http/response';
import { getSuperadminOverview } from '@/server/services/superadmin.service';

export const GET = withApiRoute(async (req, _ctx, requestId) => {
  const ctx = await requireAuth(req);
  const data = await getSuperadminOverview(ctx);
  return ok(data, { requestId });
});
