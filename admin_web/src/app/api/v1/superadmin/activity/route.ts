import { requireAuth } from '@/server/auth/context';
import { ok, withApiRoute } from '@/server/http/response';
import { listSuperadminActivity } from '@/server/services/superadmin.service';

export const GET = withApiRoute(async (req, _ctx, requestId) => {
  const ctx = await requireAuth(req);
  const { searchParams } = req.nextUrl;
  const limit = Number(searchParams.get('limit') || '100');
  const organizationId = searchParams.get('organizationId') || undefined;
  const search = searchParams.get('search') || undefined;
  const data = await listSuperadminActivity(ctx, {
    limit: Number.isFinite(limit) ? limit : 100,
    organizationId,
    search,
  });
  return ok(data, { requestId });
});
