import { requireAuth } from '@/server/auth/context';
import { ok, withApiRoute } from '@/server/http/response';
import { listOrgMeetings } from '@/server/services/meeting.service';
import { getProjectDetail } from '@/server/services/project.service';

type Params = { params: Promise<{ orgId: string; projectId: string }> };

/** All recorded sessions (meetings) of a project. */
export const GET = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId, projectId } = await params;
  await getProjectDetail(ctx, orgId, projectId);
  const sp = req.nextUrl.searchParams;
  const result = await listOrgMeetings(ctx, orgId, {
    projectId,
    limit: sp.get('limit') ? Number(sp.get('limit')) : 200,
    offset: sp.get('cursor') ? Number(sp.get('cursor')) : undefined,
  });
  return ok({ items: result.items }, { requestId, nextCursor: result.nextCursor });
});
