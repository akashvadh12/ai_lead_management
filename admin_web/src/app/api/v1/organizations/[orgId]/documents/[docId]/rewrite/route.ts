import { requireAuth } from '@/server/auth/context';
import { ok, withApiRoute } from '@/server/http/response';
import { rewriteDocumentText, rewriteRequestSchema } from '@/server/services/pdf_document.service';

type Params = { params: Promise<{ orgId: string; docId: string }> };

export const maxDuration = 120;

/** AI rewrite of a passage: shorten, formal, expand, translate (en ↔ hi), bullets or a custom instruction. */
export const POST = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId, docId } = await params;
  const body = rewriteRequestSchema.parse(await req.json());
  return ok(await rewriteDocumentText(ctx, orgId, docId, body), { requestId });
});
