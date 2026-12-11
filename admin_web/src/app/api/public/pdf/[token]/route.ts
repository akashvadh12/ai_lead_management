import { ok, withApiRoute } from '@/server/http/response';
import { getPublicOrigin } from '@/server/storage/gcs';
import { getSharedDocument } from '@/server/services/pdf_document.service';

type Params = { params: Promise<{ token: string }> };

/** Read-only shared document (printable HTML). Counts a view. */
export const GET = withApiRoute<Params>(async (req, { params }, requestId) => {
  const { token } = await params;
  const res = ok(await getSharedDocument(token, getPublicOrigin(req), { countView: true }), { requestId });
  res.headers.set('Cache-Control', 'private, no-store');
  res.headers.set('X-Robots-Tag', 'noindex, nofollow');
  return res;
});
