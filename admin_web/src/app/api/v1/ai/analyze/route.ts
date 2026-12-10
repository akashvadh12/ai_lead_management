import { requireAuth } from '@/server/auth/context';
import { ok, withApiRoute } from '@/server/http/response';
import { analyzeAiSchema, runServerAiAnalyze } from '@/server/services/ai.service';

export const POST = withApiRoute(async (req, _ctx, requestId) => {
  const ctx = await requireAuth(req);
  const body = analyzeAiSchema.parse(await req.json());
  const result = await runServerAiAnalyze(ctx, body);
  return ok(result, { requestId });
});
