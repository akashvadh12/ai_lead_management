import { requireAuth } from '@/server/auth/context';
import { ok, withApiRoute } from '@/server/http/response';
import { listTeamAndInvitations } from '@/server/services/team.service';

type Params = { params: Promise<{ orgId: string }> };

export const GET = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId } = await params;
  const data = await listTeamAndInvitations(ctx, orgId);
  return ok(data, { requestId });
});
