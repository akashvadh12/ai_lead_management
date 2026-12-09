import { requireAuth } from '@/server/auth/context';
import { ok, withApiRoute } from '@/server/http/response';
import {
  removeMember,
  updateMemberRoleOrStatus,
  updateMemberSchema,
} from '@/server/services/team.service';

type Params = { params: Promise<{ orgId: string; uid: string }> };

export const PATCH = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId, uid } = await params;
  const body = updateMemberSchema.parse(await req.json());
  const updated = await updateMemberRoleOrStatus(ctx, orgId, uid, body);
  return ok(updated, { requestId });
});

export const DELETE = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId, uid } = await params;
  const result = await removeMember(ctx, orgId, uid);
  return ok(result, { requestId });
});
