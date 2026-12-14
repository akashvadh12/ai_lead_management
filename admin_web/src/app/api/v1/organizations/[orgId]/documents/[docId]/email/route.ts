import { requireAuth } from '@/server/auth/context';
import { ok, withApiRoute } from '@/server/http/response';
import { getPublicOrigin } from '@/server/storage/gcs';
import { emailDocument, emailDocumentSchema } from '@/server/services/pdf_document.service';

type Params = { params: Promise<{ orgId: string; docId: string }> };

export const runtime = 'nodejs';
export const maxDuration = 120;

/** Renders the PDF on the server and emails it as an attachment. */
export const POST = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId, docId } = await params;
  const body = emailDocumentSchema.parse(await req.json());
  return ok(await emailDocument(ctx, orgId, docId, body, getPublicOrigin(req)), { requestId });
});
