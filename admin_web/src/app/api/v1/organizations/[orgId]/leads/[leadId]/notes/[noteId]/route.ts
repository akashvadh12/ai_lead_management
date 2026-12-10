import { requireAuth } from '@/server/auth/context';
import { ok, withApiRoute } from '@/server/http/response';
import { deleteLeadNote } from '@/server/services/lead.service';

type Params = { params: Promise<{ orgId: string; leadId: string; noteId: string }> };

export const DELETE = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId, leadId, noteId } = await params;
  const result = await deleteLeadNote(ctx, orgId, leadId, noteId);
  return ok(result, { requestId });
});
