import { requireAuth } from '@/server/auth/context';
import { ok, withApiRoute } from '@/server/http/response';
import { getDashboard } from '@/server/services/dashboard.service';
import { isEmailConfigured } from '@/server/email/provider';

type Params = { params: Promise<{ orgId: string }> };

export const GET = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId } = await params;
  const data = await getDashboard(ctx, orgId);
  return ok({ ...data, delivery: { emailConfigured: isEmailConfigured() } }, { requestId });
});
