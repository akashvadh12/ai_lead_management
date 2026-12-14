import { requireAuth } from '@/server/auth/context';
import { ApiError } from '@/server/http/errors';
import { ok, withApiRoute } from '@/server/http/response';
import { deleteAccount, deleteAccountSchema } from '@/server/services/account.service';

export const POST = withApiRoute(async (req, _ctx, requestId) => {
  const ctx = await requireAuth(req, { checkRevoked: true });
  const now = Math.floor(Date.now() / 1000);
  if (!ctx.authTime || now - ctx.authTime > 5 * 60) {
    throw new ApiError(401, 'UNAUTHENTICATED', 'Reauthenticate before deleting your account.');
  }
  const input = deleteAccountSchema.parse(await req.json());
  const result = await deleteAccount(ctx, input);
  return ok(result, { requestId });
});
