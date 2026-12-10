import { requireAuth } from '@/server/auth/context';
import { ok, withApiRoute } from '@/server/http/response';
import { getPlan, updatePlan, updatePlanSchema } from '@/server/services/plan.service';

type Params = { params: Promise<{ orgId: string; projectId: string; planId: string }> };

export const GET = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId, projectId, planId } = await params;
  return ok(await getPlan(ctx, orgId, projectId, planId), { requestId });
});

/** Status/title change updates in place; content edits (`plan`) create a new version. */
export const PATCH = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId, projectId, planId } = await params;
  const body = updatePlanSchema.parse(await req.json());
  return ok(await updatePlan(ctx, orgId, projectId, planId, body), { requestId });
});
