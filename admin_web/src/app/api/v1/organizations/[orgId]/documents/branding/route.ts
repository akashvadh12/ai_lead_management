import { requireAuth } from '@/server/auth/context';
import { ok, withApiRoute } from '@/server/http/response';
import { getDocumentBranding, saveDocumentBranding } from '@/server/services/pdf_document.service';

type Params = { params: Promise<{ orgId: string }> };

/** Organisation branding for PDF documents (logo, colours, font, name). */
export const GET = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId } = await params;
  return ok(await getDocumentBranding(ctx, orgId), { requestId });
});

/** Saves the branding (needs organization.manage). */
export const PUT = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId } = await params;
  return ok(await saveDocumentBranding(ctx, orgId, await req.json()), { requestId });
});
