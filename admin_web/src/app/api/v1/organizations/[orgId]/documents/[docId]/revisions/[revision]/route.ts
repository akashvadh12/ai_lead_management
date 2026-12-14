import { requireAuth } from '@/server/auth/context';
import { ApiError } from '@/server/http/errors';
import { ok, withApiRoute } from '@/server/http/response';
import { getDocumentRevision, labelDocumentRevision, labelRevisionSchema, restoreDocumentRevision } from '@/server/services/pdf_document.service';

type Params = { params: Promise<{ orgId: string; docId: string; revision: string }> };

function revisionNumber(raw: string): number {
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 1) throw new ApiError(400, 'VALIDATION_ERROR', 'Invalid revision.');
  return n;
}

export const GET = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId, docId, revision } = await params;
  return ok(await getDocumentRevision(ctx, orgId, docId, revisionNumber(revision)), { requestId });
});

/** Restores this revision as a new revision (history is never rewritten). */
export const POST = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId, docId, revision } = await params;
  return ok(await restoreDocumentRevision(ctx, orgId, docId, revisionNumber(revision)), { requestId });
});

/** Names this version (`{ label }`; null or "" removes the name). */
export const PATCH = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId, docId, revision } = await params;
  const body = labelRevisionSchema.parse(await req.json());
  return ok(await labelDocumentRevision(ctx, orgId, docId, revisionNumber(revision), body), { requestId });
});
