import { requireAuth } from '@/server/auth/context';
import { ok, withApiRoute } from '@/server/http/response';
import { listOrgPlans } from '@/server/services/plan.service';

type Params = { params: Promise<{ orgId: string }> };

export const GET = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId } = await params;
  const limit = req.nextUrl.searchParams.get('limit');
  const result = await listOrgPlans(ctx, orgId, { limit: limit ? Number(limit) : undefined });
  return ok(result, { requestId });
});
