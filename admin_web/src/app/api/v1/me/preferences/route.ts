import { requireAuth } from '@/server/auth/context';
import { ok, withApiRoute } from '@/server/http/response';
import { updateMyPreferences, updatePreferencesSchema } from '@/server/services/profile.service';

export const PATCH = withApiRoute(async (req, _ctx, requestId) => {
  const ctx = await requireAuth(req);
  const payload = updatePreferencesSchema.parse(await req.json());
  const me = await updateMyPreferences(ctx, payload);
  return ok(me, { requestId });
});
