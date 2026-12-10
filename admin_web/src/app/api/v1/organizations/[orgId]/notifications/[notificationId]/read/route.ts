import { requireAuth } from '@/server/auth/context';
import { ok, withApiRoute } from '@/server/http/response';
import { requireOrgMembership } from '@/server/authorization/tenant';
import { markNotificationRead } from '@/server/services/delivery.service';

type Params = { params: Promise<{ orgId: string; notificationId: string }> };

export const POST = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId, notificationId } = await params;
  await requireOrgMembership(ctx, orgId);
  return ok(await markNotificationRead(orgId, ctx.uid, notificationId), { requestId });
});
