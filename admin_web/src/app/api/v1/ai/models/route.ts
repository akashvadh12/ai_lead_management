import { requireAuth } from '@/server/auth/context';
import { ok, withApiRoute } from '@/server/http/response';
import { probeModelsSchema, probeProviderModels } from '@/server/services/ai.service';

export const POST = withApiRoute(async (req, _ctx, requestId) => {
  const ctx = await requireAuth(req);
  const body = probeModelsSchema.parse(await req.json());
  const result = await probeProviderModels(ctx, body);
  return ok(result, { requestId });
});
