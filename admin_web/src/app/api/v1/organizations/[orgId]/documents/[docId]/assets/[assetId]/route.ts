import { NextResponse } from 'next/server';
import { requireAuth } from '@/server/auth/context';
import { ok, withApiRoute } from '@/server/http/response';
import { getPublicOrigin } from '@/server/storage/gcs';
import { putDocumentAssetContent, resolveDocumentAsset } from '@/server/services/pdf_document.service';

type Params = { params: Promise<{ orgId: string; docId: string; assetId: string }> };

/** The image: a redirect to a short-lived signed URL (or the bytes from the dev store). */
export const GET = withApiRoute<Params>(async (req, { params }) => {
  const ctx = await requireAuth(req);
  const { orgId, docId, assetId } = await params;
  const res = await resolveDocumentAsset(ctx, orgId, docId, assetId, getPublicOrigin(req));
  if ('redirect' in res) return NextResponse.redirect(res.redirect, 302);
  return new NextResponse(new Uint8Array(res.data), {
    headers: { 'Content-Type': res.contentType, 'Cache-Control': 'private, max-age=300', 'X-Content-Type-Options': 'nosniff' },
  });
});

/** Dev store only: receives the image bytes. */
export const PUT = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId, docId, assetId } = await params;
  const bytes = Buffer.from(await req.arrayBuffer());
  return ok(await putDocumentAssetContent(ctx, orgId, docId, assetId, bytes), { requestId });
});
