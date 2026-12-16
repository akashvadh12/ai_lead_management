import { requireAuth } from '@/server/auth/context';
import { ok, withApiRoute } from '@/server/http/response';
import { moveMeetingToProject } from '@/server/services/meeting.service';
import { moveMeetingSchema } from '@/server/services/meeting-move';

type Params = { params: Promise<{ orgId: string; meetingId: string }> };

/**
 * Moves a meeting into an existing project (`{ projectId }`), into a new one created on the spot
 * (`{ newProject: { name, leadId? } }`), or out of its project (`{ projectId: null }`).
 */
export const POST = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId, meetingId } = await params;
  const body = moveMeetingSchema.parse(await req.json());
  const meeting = await moveMeetingToProject(ctx, orgId, meetingId, body);
  return ok(meeting, { requestId });
});
