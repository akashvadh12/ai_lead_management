import { requireAuth } from '@/server/auth/context';
import { ok, withApiRoute } from '@/server/http/response';
import { saveDocumentEditToMemory } from '@/server/services/document_assistant.service';

type Params = { params: Promise<{ orgId: string; docId: string }> };

export const maxDuration = 120;


export const POST = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId, docId } = await params;
  return ok(await saveDocumentEditToMemory(ctx, orgId, docId, await req.json()), { requestId });
});
