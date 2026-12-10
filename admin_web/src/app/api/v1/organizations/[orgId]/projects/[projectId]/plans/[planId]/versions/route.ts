import { requireAuth } from '@/server/auth/context';
import { ok, withApiRoute } from '@/server/http/response';
import { listProjectPlans } from '@/server/services/plan.service';

type Params = { params: Promise<{ orgId: string; projectId: string; planId: string }> };

/** Version history for the project's plan (every version, newest first). */
export const GET = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId, projectId } = await params;
  return ok(await listProjectPlans(ctx, orgId, projectId), { requestId });
});
