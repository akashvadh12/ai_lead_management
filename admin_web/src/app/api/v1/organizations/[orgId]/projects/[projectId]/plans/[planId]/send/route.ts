import { requireAuth } from '@/server/auth/context';
import { ok, withApiRoute } from '@/server/http/response';
import { sendPlan, sendPlanSchema } from '@/server/services/plan.service';

type Params = { params: Promise<{ orgId: string; projectId: string; planId: string }> };

export const POST = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId, projectId, planId } = await params;
  const body = sendPlanSchema.parse(await req.json().catch(() => ({})));
  return ok(await sendPlan(ctx, orgId, projectId, planId, body), { requestId });
});
