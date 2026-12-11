import { requireAuth } from '@/server/auth/context';
import { ok, withApiRoute } from '@/server/http/response';
import { listSuperadminActivity } from '@/server/services/superadmin.service';

export const GET = withApiRoute(async (req, _ctx, requestId) => {
  const ctx = await requireAuth(req);
  const { searchParams } = req.nextUrl;
  const limit = Number(searchParams.get('limit') || '100');
  const offset = searchParams.get('cursor') ? Number(searchParams.get('cursor')) : 0;
  const organizationId = searchParams.get('organizationId') || undefined;
  const action = searchParams.get('action') || undefined;
  const search = searchParams.get('search') || undefined;
  const data = await listSuperadminActivity(ctx, {
    limit: Number.isFinite(limit) ? limit : 100,
    offset: Number.isFinite(offset) ? offset : 0,
    organizationId,
    action,
    search,
  });
  return ok({ items: data.items }, { requestId, nextCursor: data.nextCursor });
});
