import { requireAuth } from '@/server/auth/context';
import { ok, withApiRoute } from '@/server/http/response';
import {
  getOrganizationDetail,
  updateOrganization,
  updateOrganizationSchema,
} from '@/server/services/organization.service';

type Params = { params: Promise<{ orgId: string }> };

export const GET = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId } = await params;
  const org = await getOrganizationDetail(ctx, orgId);
  return ok(org, { requestId });
});

export const PATCH = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId } = await params;
  const body = updateOrganizationSchema.parse(await req.json());
  const org = await updateOrganization(ctx, orgId, body);
  return ok(org, { requestId });
});
