import { requireAuth } from '@/server/auth/context';
import { ok, withApiRoute } from '@/server/http/response';
import {
  createMobileVersion,
  createMobileVersionSchema,
  listMobileVersions,
} from '@/server/services/mobile_versions.service';

export const GET = withApiRoute(async (req, _ctx, requestId) => {
  const ctx = await requireAuth(req);
  const data = await listMobileVersions(ctx);
  return ok(data, { requestId });
});

export const POST = withApiRoute(async (req, _ctx, requestId) => {
  const ctx = await requireAuth(req);
  const body = createMobileVersionSchema.parse(await req.json());
  const created = await createMobileVersion(ctx, body);
  return ok(created, { requestId }, { status: 201 });
});
