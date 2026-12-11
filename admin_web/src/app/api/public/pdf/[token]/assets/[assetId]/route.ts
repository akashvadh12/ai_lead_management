import { NextResponse } from 'next/server';
import { withApiRoute } from '@/server/http/response';
import { getPublicOrigin } from '@/server/storage/gcs';
import { resolveSharedAsset } from '@/server/services/pdf_document.service';

type Params = { params: Promise<{ token: string; assetId: string }> };

/** An image of a shared document, only while the link is valid. */
export const GET = withApiRoute<Params>(async (req, { params }) => {
  const { token, assetId } = await params;
  const res = await resolveSharedAsset(token, assetId, getPublicOrigin(req));
  if ('redirect' in res) return NextResponse.redirect(res.redirect, 302);
  return new NextResponse(new Uint8Array(res.data), {
    headers: { 'Content-Type': res.contentType, 'Cache-Control': 'private, max-age=300', 'X-Content-Type-Options': 'nosniff' },
  });
});
