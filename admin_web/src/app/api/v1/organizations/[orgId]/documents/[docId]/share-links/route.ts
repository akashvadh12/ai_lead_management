import { requireAuth } from '@/server/auth/context';
import { ok, withApiRoute } from '@/server/http/response';
import { getPublicOrigin } from '@/server/storage/gcs';
import { createDocumentShareLink, createShareLinkSchema, getDocumentSharing } from '@/server/services/pdf_document.service';

type Params = { params: Promise<{ orgId: string; docId: string }> };

/** Share links, approval state and permissions for the Share dialog. */
export const GET = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId, docId } = await params;
  const res = ok(await getDocumentSharing(ctx, orgId, docId), { requestId });
  res.headers.set('Cache-Control', 'private, no-store');
  return res;
});

/** Creates a read-only link. The token is returned once (only its hash is stored). */
export const POST = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId, docId } = await params;
  const body = createShareLinkSchema.parse(await req.json().catch(() => ({})));
  const res = ok(await createDocumentShareLink(ctx, orgId, docId, body, getPublicOrigin(req)), { requestId });
  res.headers.set('Cache-Control', 'private, no-store');
  return res;
});
