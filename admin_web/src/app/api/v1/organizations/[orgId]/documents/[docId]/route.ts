import { requireAuth } from '@/server/auth/context';
import { ok, withApiRoute } from '@/server/http/response';
import { getDocument, saveDocument, saveDocumentSchema } from '@/server/services/pdf_document.service';

type Params = { params: Promise<{ orgId: string; docId: string }> };

export const GET = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId, docId } = await params;
  return ok(await getDocument(ctx, orgId, docId), { requestId });
});

/** Saves with optimistic locking: 409 when `baseRevision` is not the stored revision. */
export const PUT = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId, docId } = await params;
  const body = saveDocumentSchema.parse(await req.json());
  return ok(await saveDocument(ctx, orgId, docId, body), { requestId });
});
