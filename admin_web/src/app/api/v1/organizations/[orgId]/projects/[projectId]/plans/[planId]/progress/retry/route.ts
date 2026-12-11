import { requireAuth } from '@/server/auth/context';
import { ok, withApiRoute } from '@/server/http/response';
import { retryPlanJob } from '@/server/services/plan_progressive.service';

type Params = { params: Promise<{ orgId: string; projectId: string; planId: string }> };

/** Redo only the failed sections of a plan being generated. */
export const POST = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId, projectId, planId } = await params;
  return ok(await retryPlanJob(ctx, orgId, projectId, planId), { requestId }, { status: 202 });
});
