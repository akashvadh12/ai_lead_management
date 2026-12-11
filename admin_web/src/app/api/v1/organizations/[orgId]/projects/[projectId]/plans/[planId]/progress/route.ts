import { requireAuth } from '@/server/auth/context';
import { ok, withApiRoute } from '@/server/http/response';
import { getPlanProgress } from '@/server/services/plan_progressive.service';

type Params = { params: Promise<{ orgId: string; projectId: string; planId: string }> };

/** Section-by-section progress of a plan being generated (`job` is null for finished/older plans). */
export const GET = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId, projectId, planId } = await params;
  return ok(await getPlanProgress(ctx, orgId, projectId, planId), { requestId });
});
