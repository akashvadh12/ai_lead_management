import { requireAuth } from '@/server/auth/context';
import { ok, withApiRoute } from '@/server/http/response';
import { createDocumentTemplate, createTemplateSchema, listDocumentTemplates } from '@/server/services/pdf_document.service';

type Params = { params: Promise<{ orgId: string }> };

/** The organisation's PDF templates plus the built-in ones. */
export const GET = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId } = await params;
  return ok(await listDocumentTemplates(ctx, orgId), { requestId });
});

/** Saves a document (`content`) as a template. */
export const POST = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId } = await params;
  const body = createTemplateSchema.parse(await req.json());
  return ok(await createDocumentTemplate(ctx, orgId, body), { requestId });
});
