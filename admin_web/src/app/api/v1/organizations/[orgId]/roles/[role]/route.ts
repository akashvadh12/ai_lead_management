import { requireAuth } from '@/server/auth/context';
import { ok, withApiRoute } from '@/server/http/response';
import {
  updateRolePermissions,
  updateRolePermissionsSchema,
} from '@/server/services/team.service';

type Params = { params: Promise<{ orgId: string; role: string }> };

export const PATCH = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId, role } = await params;
  const body = updateRolePermissionsSchema.parse(await req.json());
  const result = await updateRolePermissions(ctx, orgId, role, body);
  return ok(result, { requestId });
});
