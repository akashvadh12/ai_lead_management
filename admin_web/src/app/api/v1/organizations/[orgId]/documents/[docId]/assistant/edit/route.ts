import { requireAuth } from '@/server/auth/context';
import { ok, withApiRoute } from '@/server/http/response';
import { planDocumentEdit } from '@/server/services/document_assistant.service';

type Params = { params: Promise<{ orgId: string; docId: string }> };

/** Gemini edit plans often need >60s; match other long AI routes. */
export const maxDuration = 300;

/** Plans AI edit operations for a plain-language command; the editor applies them (one undo step). */
export const POST = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId, docId } = await params;
  return ok(await planDocumentEdit(ctx, orgId, docId, await req.json()), { requestId });
});
