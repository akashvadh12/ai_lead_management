import { requireAuth } from '@/server/auth/context';
import { ok, withApiRoute } from '@/server/http/response';
import { addLeadNote, createLeadNoteSchema } from '@/server/services/lead.service';

type Params = { params: Promise<{ orgId: string; leadId: string }> };

export const POST = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId, leadId } = await params;
  const body = createLeadNoteSchema.parse(await req.json());
  const note = await addLeadNote(ctx, orgId, leadId, body);
  return ok(note, { requestId }, { status: 201 });
});
