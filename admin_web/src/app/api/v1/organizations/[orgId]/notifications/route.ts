import { requireAuth } from '@/server/auth/context';
import { ok, withApiRoute } from '@/server/http/response';
import { requireOrgMembership } from '@/server/authorization/tenant';
import { listMyNotifications } from '@/server/services/delivery.service';

type Params = { params: Promise<{ orgId: string }> };

export const GET = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId } = await params;
  await requireOrgMembership(ctx, orgId);
  return ok(await listMyNotifications(orgId, ctx.uid), { requestId });
});
