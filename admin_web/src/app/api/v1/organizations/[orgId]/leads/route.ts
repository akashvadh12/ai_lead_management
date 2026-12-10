import { requireAuth } from '@/server/auth/context';
import { ok, withApiRoute } from '@/server/http/response';
import { createLead, createLeadSchema, listLeads } from '@/server/services/lead.service';

type Params = { params: Promise<{ orgId: string }> };

export const GET = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId } = await params;
  const sp = req.nextUrl.searchParams;
  const archived = sp.get('archived') === 'true';
  const limit = sp.get('limit') ? Number(sp.get('limit')) : undefined;
  const offset = sp.get('cursor') ? Number(sp.get('cursor')) : undefined;
  const status = sp.get('status') || undefined;
  const priority = sp.get('priority') || undefined;

  const result = await listLeads(ctx, orgId, { archived, limit, offset, status, priority });
  return ok({ items: result.items }, { requestId, nextCursor: result.nextCursor });
});

export const POST = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId } = await params;
  const body = createLeadSchema.parse(await req.json());
  const lead = await createLead(ctx, orgId, body);
  return ok(lead, { requestId }, { status: 201 });
});
