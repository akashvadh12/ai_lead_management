import { requireAuth } from '@/server/auth/context';
import { ok, withApiRoute } from '@/server/http/response';
import {
  createOrganization,
  createOrganizationSchema,
  listMyOrganizations,
} from '@/server/services/organization.service';

export const GET = withApiRoute(async (req, _ctx, requestId) => {
  const ctx = await requireAuth(req);
  const items = await listMyOrganizations(ctx);
  return ok({ items }, { requestId });
});

export const POST = withApiRoute(async (req, _ctx, requestId) => {
  const ctx = await requireAuth(req);
  const body = createOrganizationSchema.parse(await req.json());
  const org = await createOrganization(ctx, body);
  return ok(org, { requestId }, { status: 201 });
});
