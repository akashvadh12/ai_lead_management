import { requireAuth } from '@/server/auth/context';
import { ok, withApiRoute } from '@/server/http/response';
import { chatWithDocumentAssistant } from '@/server/services/document_assistant.service';

type Params = { params: Promise<{ orgId: string; docId: string }> };

/** LangGraph assistant + Gemini; needs the same ceiling as other long AI routes. */
export const maxDuration = 300;

export const POST = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId, docId } = await params;
  return ok(await chatWithDocumentAssistant(ctx, orgId, docId, await req.json()), { requestId });
});
