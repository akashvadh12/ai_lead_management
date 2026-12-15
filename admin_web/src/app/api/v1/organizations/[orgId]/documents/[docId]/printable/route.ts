import { requireAuth } from '@/server/auth/context';
import { ok, withApiRoute } from '@/server/http/response';
import { getPublicOrigin } from '@/server/storage/gcs';
import { getPrintableDocument } from '@/server/services/pdf_document.service';

type Params = { params: Promise<{ orgId: string; docId: string }> };

/**
 * Self-contained printable HTML of the saved document (for apps that make the PDF themselves).
 * The transcript is left out unless the caller opts in with `?includeTranscripts=true`.
 */
export const GET = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId, docId } = await params;
  const flag = new URL(req.url).searchParams.get('includeTranscripts');
  const includeTranscripts = flag === 'true' || flag === '1';
  const res = ok(await getPrintableDocument(ctx, orgId, docId, getPublicOrigin(req), { includeTranscripts }), { requestId });
  res.headers.set('Cache-Control', 'private, no-store');
  return res;
});
