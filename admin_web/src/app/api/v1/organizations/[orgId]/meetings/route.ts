import { requireAuth } from '@/server/auth/context';
import { ok, withApiRoute } from '@/server/http/response';
import {
  createMeeting,
  createMeetingSchema,
  listOrgMeetings,
} from '@/server/services/meeting.service';

type Params = { params: Promise<{ orgId: string }> };

export const GET = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId } = await params;
  const sp = req.nextUrl.searchParams;
  const limit = sp.get('limit') ? Number(sp.get('limit')) : undefined;
  const offset = sp.get('cursor') ? Number(sp.get('cursor')) : undefined;
  const projectId = sp.get('projectId') || undefined;
  const result = await listOrgMeetings(ctx, orgId, { limit, offset, projectId });
  return ok({ items: result.items }, { requestId, nextCursor: result.nextCursor });
});

export const POST = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId } = await params;
  const body = createMeetingSchema.parse(await req.json());
  const meeting = await createMeeting(ctx, orgId, body);
  return ok(meeting, { requestId }, { status: 201 });
});
