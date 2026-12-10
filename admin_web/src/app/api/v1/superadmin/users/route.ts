import { requireAuth } from '@/server/auth/context';
import { ok, withApiRoute } from '@/server/http/response';
import {
  listSuperadminUsers,
  superadminCreateUser,
  superadminCreateUserSchema,
} from '@/server/services/superadmin.service';

export const GET = withApiRoute(async (req, _ctx, requestId) => {
  const ctx = await requireAuth(req);
  const sp = req.nextUrl.searchParams;
  const result = await listSuperadminUsers(ctx, {
    pageSize: sp.get('limit') ? Number(sp.get('limit')) : undefined,
    pageToken: sp.get('cursor') || undefined,
  });
  return ok({ items: result.items }, { requestId, nextCursor: result.nextCursor });
});

export const POST = withApiRoute(async (req, _ctx, requestId) => {
  const ctx = await requireAuth(req);
  const body = superadminCreateUserSchema.parse(await req.json());
  const created = await superadminCreateUser(ctx, body);
  return ok(created, { requestId }, { status: 201 });
});
