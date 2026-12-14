import { requireAuth } from '@/server/auth/context';
import { assertCsrfOrigin, ok, withApiRoute } from '@/server/http/response';
import {
  getSuperadminOrgAccess,
  superadminUpdateOrgAccessSchema,
  updateSuperadminOrgAccess,
} from '@/server/services/superadmin.service';

type Params = { params: Promise<{ orgId: string }> };

export const GET = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId } = await params;
  const data = await getSuperadminOrgAccess(ctx, orgId);
  return ok(data, { requestId });
});

export const PATCH = withApiRoute<Params>(async (req, { params }, requestId) => {
  assertCsrfOrigin(req);
  const ctx = await requireAuth(req);
  const { orgId } = await params;
  const body = superadminUpdateOrgAccessSchema.parse(await req.json());
  const data = await updateSuperadminOrgAccess(ctx, orgId, body);
  return ok(data, { requestId });
});
