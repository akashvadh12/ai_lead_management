import { requireAuth } from '@/server/auth/context';
import { ok, withApiRoute } from '@/server/http/response';
import {
  deleteMobileVersion,
  updateMobileVersion,
  updateMobileVersionSchema,
} from '@/server/services/mobile_versions.service';

type Params = { params: Promise<{ id: string }> };

export const PATCH = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { id } = await params;
  const body = updateMobileVersionSchema.parse(await req.json());
  const updated = await updateMobileVersion(ctx, id, body);
  return ok(updated, { requestId });
});

export const DELETE = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { id } = await params;
  const result = await deleteMobileVersion(ctx, id);
  return ok(result, { requestId });
});
