import { requireAuth } from '@/server/auth/context';
import { ok, withApiRoute } from '@/server/http/response';
import { revokeDocumentShareLink } from '@/server/services/pdf_document.service';

type Params = { params: Promise<{ orgId: string; docId: string; linkId: string }> };

/** Revokes a share link (it stops working at once). */
export const DELETE = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId, docId, linkId } = await params;
  return ok(await revokeDocumentShareLink(ctx, orgId, docId, linkId), { requestId });
});
