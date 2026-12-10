import { requireAuth } from '@/server/auth/context';
import { ok, withApiRoute } from '@/server/http/response';
import { listSuperadminMeetings } from '@/server/services/superadmin.service';

export const GET = withApiRoute(async (req, _ctx, requestId) => {
  const ctx = await requireAuth(req);
  const sp = req.nextUrl.searchParams;
  const result = await listSuperadminMeetings(ctx, {
    limit: sp.get('limit') ? Number(sp.get('limit')) : undefined,
    offset: sp.get('cursor') ? Number(sp.get('cursor')) : undefined,
    organizationId: sp.get('organizationId') || undefined,
    status: sp.get('status') || undefined,
  });
  return ok({ items: result.items }, { requestId, nextCursor: result.nextCursor });
});
