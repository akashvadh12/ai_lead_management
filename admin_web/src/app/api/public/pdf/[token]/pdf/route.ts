import { NextResponse } from 'next/server';
import { withApiRoute } from '@/server/http/response';
import { getPublicOrigin } from '@/server/storage/gcs';
import { getSharedDocumentPdf } from '@/server/services/pdf_document.service';

type Params = { params: Promise<{ token: string }> };

export const runtime = 'nodejs';
export const maxDuration = 120;

/** The shared document as a PDF download (rendered on the server). */
export const GET = withApiRoute<Params>(async (req, { params }) => {
  const { token } = await params;
  const { pdf, fileName } = await getSharedDocumentPdf(token, getPublicOrigin(req));
  const ascii = fileName.replace(/[^\x20-\x7e]/g, '_').replace(/"/g, '');
  return new NextResponse(new Uint8Array(pdf), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(fileName)}`,
      'Cache-Control': 'private, no-store',
      'X-Robots-Tag': 'noindex, nofollow',
    },
  });
});
