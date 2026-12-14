import { requireAuth } from '@/server/auth/context';
import { ok, withApiRoute } from '@/server/http/response';
import { createDocumentSchema, findDocumentSchema, findDocuments, openOrCreateDocument } from '@/server/services/pdf_document.service';

type Params = { params: Promise<{ orgId: string }> };

/** Documents for a meeting / project / plan (?scopeKind=&scopeId=&audience=&language=). */
export const GET = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId } = await params;
  const q = findDocumentSchema.parse(Object.fromEntries(req.nextUrl.searchParams));
  return ok(await findDocuments(ctx, orgId, q), { requestId });
});

/** Opens the existing document for the scope/audience/language or creates it from `content`. */
export const POST = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId } = await params;
  const body = createDocumentSchema.parse(await req.json());
  return ok(await openOrCreateDocument(ctx, orgId, body), { requestId });
});
