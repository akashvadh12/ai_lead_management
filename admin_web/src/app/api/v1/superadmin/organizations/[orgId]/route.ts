import { requireAuth } from '@/server/auth/context';
import { ok, withApiRoute } from '@/server/http/response';
import {
  superadminUpdateOrgSchema,
  superadminUpdateOrganization,
} from '@/server/services/superadmin.service';

type Params = { params: Promise<{ orgId: string }> };

export const PATCH = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId } = await params;
  const body = superadminUpdateOrgSchema.parse(await req.json());
  const updated = await superadminUpdateOrganization(ctx, orgId, body);
  return ok(updated, { requestId });
});
