import { requireAuth } from '@/server/auth/context';
import { ok, withApiRoute } from '@/server/http/response';
import {
  superadminManageUser,
  superadminManageUserSchema,
} from '@/server/services/superadmin.service';

type Params = { params: Promise<{ uid: string }> };

export const PATCH = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { uid } = await params;
  const body = superadminManageUserSchema.parse(await req.json());
  const result = await superadminManageUser(ctx, uid, body);
  return ok(result, { requestId });
});
