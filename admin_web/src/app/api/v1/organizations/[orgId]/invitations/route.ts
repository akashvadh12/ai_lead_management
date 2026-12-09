import { requireAuth } from '@/server/auth/context';
import { ok, withApiRoute } from '@/server/http/response';
import { inviteMember, inviteMemberSchema } from '@/server/services/team.service';

type Params = { params: Promise<{ orgId: string }> };

export const POST = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId } = await params;
  const body = inviteMemberSchema.parse(await req.json());
  const invite = await inviteMember(ctx, orgId, body);
  return ok(invite, { requestId }, { status: 201 });
});
