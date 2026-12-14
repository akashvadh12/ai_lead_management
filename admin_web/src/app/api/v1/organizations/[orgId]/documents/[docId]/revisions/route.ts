import { requireAuth } from '@/server/auth/context';
import { ok, withApiRoute } from '@/server/http/response';
import { listDocumentRevisions } from '@/server/services/pdf_document.service';

type Params = { params: Promise<{ orgId: string; docId: string }> };

export const GET = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId, docId } = await params;
  return ok(await listDocumentRevisions(ctx, orgId, docId), { requestId });
});
