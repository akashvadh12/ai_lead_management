import { requireAuth } from '@/server/auth/context';
import { ok, withApiRoute } from '@/server/http/response';
import { deleteDocumentTemplate, getDocumentTemplate, updateDocumentTemplate, updateTemplateSchema } from '@/server/services/pdf_document.service';

type Params = { params: Promise<{ orgId: string; templateId: string }> };

export const GET = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId, templateId } = await params;
  return ok(await getDocumentTemplate(ctx, orgId, templateId), { requestId });
});

/** Rename, describe, change the audience or make it the default for new documents. */
export const PATCH = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId, templateId } = await params;
  const body = updateTemplateSchema.parse(await req.json());
  return ok(await updateDocumentTemplate(ctx, orgId, templateId, body), { requestId });
});

export const DELETE = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId, templateId } = await params;
  return ok(await deleteDocumentTemplate(ctx, orgId, templateId), { requestId });
});
