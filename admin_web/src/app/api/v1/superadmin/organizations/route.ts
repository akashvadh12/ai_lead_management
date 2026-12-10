import { requireAuth } from '@/server/auth/context';
import { ok, withApiRoute } from '@/server/http/response';
import {
  listSuperadminOrganizations,
  superadminCreateOrgSchema,
  superadminCreateOrganization,
} from '@/server/services/superadmin.service';

export const GET = withApiRoute(async (req, _ctx, requestId) => {
  const ctx = await requireAuth(req);
  const sp = req.nextUrl.searchParams;
  const result = await listSuperadminOrganizations(ctx, {
    limit: sp.get('limit') ? Number(sp.get('limit')) : undefined,
    offset: sp.get('cursor') ? Number(sp.get('cursor')) : undefined,
    status: sp.get('status') || undefined,
    plan: sp.get('plan') || undefined,
    search: sp.get('search') || undefined,
  });
  return ok({ items: result.items }, { requestId, nextCursor: result.nextCursor });
});

export const POST = withApiRoute(async (req, _ctx, requestId) => {
  const ctx = await requireAuth(req);
  const body = superadminCreateOrgSchema.parse(await req.json());
  const created = await superadminCreateOrganization(ctx, body);
  return ok(created, { requestId }, { status: 201 });
});
