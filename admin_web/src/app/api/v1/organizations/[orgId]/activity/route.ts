import { requireAuth } from '@/server/auth/context';
import { ok, withApiRoute } from '@/server/http/response';
import { listOrgActivity } from '@/server/services/activity.service';

type Params = { params: Promise<{ orgId: string }> };

export const GET = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId } = await params;
  const sp = req.nextUrl.searchParams;
  const limit = sp.get('limit') ? Number(sp.get('limit')) : undefined;
  const offset = sp.get('cursor') ? Number(sp.get('cursor')) : undefined;
  const result = await listOrgActivity(ctx, orgId, { limit, offset });
  return ok({ items: result.items }, { requestId, nextCursor: result.nextCursor });
});
