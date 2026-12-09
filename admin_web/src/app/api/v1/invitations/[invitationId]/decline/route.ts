import { requireAuth } from '@/server/auth/context';
import { ok, withApiRoute } from '@/server/http/response';
import { declineInvitation } from '@/server/services/team.service';

type Params = { params: Promise<{ invitationId: string }> };

export const POST = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { invitationId } = await params;
  const result = await declineInvitation(ctx, invitationId);
  return ok(result, { requestId });
});
