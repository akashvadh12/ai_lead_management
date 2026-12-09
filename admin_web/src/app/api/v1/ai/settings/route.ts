import { requireAuth } from '@/server/auth/context';
import { ok, withApiRoute } from '@/server/http/response';
import {
  getAiSettingsMasked,
  updateAiSettingsPreferences,
  updateAiSettingsSchema,
} from '@/server/services/ai.service';

export const GET = withApiRoute(async (req, _ctx, requestId) => {
  const ctx = await requireAuth(req);
  const settings = await getAiSettingsMasked(ctx);
  return ok(settings, { requestId });
});

export const PATCH = withApiRoute(async (req, _ctx, requestId) => {
  const ctx = await requireAuth(req);
  const body = updateAiSettingsSchema.parse(await req.json());
  const settings = await updateAiSettingsPreferences(ctx, body);
  return ok(settings, { requestId });
});
