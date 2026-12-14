import { requireAuth } from '@/server/auth/context';
import { ok, withApiRoute } from '@/server/http/response';
import { getPublicOrigin } from '@/server/storage/gcs';
import { assetUploadSchema, createDocumentAssetUpload } from '@/server/services/pdf_document.service';

type Params = { params: Promise<{ orgId: string; docId: string }> };

/** Registers an image and returns a signed upload URL (`documents/<doc>/assets/<id>`). */
export const POST = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId, docId } = await params;
  const body = assetUploadSchema.parse(await req.json());
  return ok(await createDocumentAssetUpload(ctx, orgId, docId, body, getPublicOrigin(req)), { requestId });
});
