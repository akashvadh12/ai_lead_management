import { requireAuth } from '@/server/auth/context';
import { assertCsrfOrigin, ok, withApiRoute } from '@/server/http/response';
import { superadminLogInspection } from '@/server/services/superadmin.service';

type Params = { params: Promise<{ orgId: string }> };

export const POST = withApiRoute<Params>(async (req, { params }, requestId) => {
  assertCsrfOrigin(req);
  const ctx = await requireAuth(req);
  const { orgId } = await params;
  const data = await superadminLogInspection(ctx, orgId);
  return ok(data, { requestId });
});
