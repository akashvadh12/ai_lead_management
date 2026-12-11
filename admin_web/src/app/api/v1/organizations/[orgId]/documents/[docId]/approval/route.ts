import { requireAuth } from '@/server/auth/context';
import { ok, withApiRoute } from '@/server/http/response';
import { approvalActionSchema, setDocumentApproval } from '@/server/services/pdf_document.service';

type Params = { params: Promise<{ orgId: string; docId: string }> };

/** { action: 'request' | 'approve' | 'reset' } for client documents that need approval. */
export const POST = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId, docId } = await params;
  const body = approvalActionSchema.parse(await req.json());
  return ok(await setDocumentApproval(ctx, orgId, docId, body), { requestId });
});
