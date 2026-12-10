import { requireAuth } from '@/server/auth/context';
import { ok, withApiRoute } from '@/server/http/response';
import { generatePlanSchema, generateProjectPlan, listProjectPlans } from '@/server/services/plan.service';

type Params = { params: Promise<{ orgId: string; projectId: string }> };

export const maxDuration = 300;

/** All plan versions for the project, newest first. */
export const GET = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId, projectId } = await params;
  return ok(await listProjectPlans(ctx, orgId, projectId), { requestId });
});

/** Generate a new plan version with AI from the project's session analyses. */
export const POST = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId, projectId } = await params;
  const body = generatePlanSchema.parse(await req.json().catch(() => ({})));
  const plan = await generateProjectPlan(ctx, orgId, projectId, body);
  return ok(plan, { requestId }, { status: 201 });
});
