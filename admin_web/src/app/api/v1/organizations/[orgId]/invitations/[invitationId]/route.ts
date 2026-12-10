import { requireAuth } from '@/server/auth/context';
import { ok, withApiRoute } from '@/server/http/response';
import { revokeInvitation } from '@/server/services/team.service';

type Params = { params: Promise<{ orgId: string; invitationId: string }> };

export const DELETE = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId, invitationId } = await params;
  const result = await revokeInvitation(ctx, orgId, invitationId);
  return ok(result, { requestId });
});
