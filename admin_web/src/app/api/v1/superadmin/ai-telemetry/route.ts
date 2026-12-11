import { requireAuth, requireSuperadmin } from '@/server/auth/context';
import { ok, withApiRoute } from '@/server/http/response';
import { isLangfuseEnabled } from '@/server/ai/langchain/langfuse';
import { listRecentAiRuns } from '@/server/ai/langchain/stage-tracker';

export const GET = withApiRoute(async (req, _ctx, requestId) => {
  const ctx = await requireAuth(req);
  await requireSuperadmin(ctx);

  const recentRuns = listRecentAiRuns();
  const completed = recentRuns.filter((r) => r.status === 'completed');
  const activeRuns = recentRuns.filter((r) => r.status === 'running').length;
  const failedRuns = recentRuns.filter((r) => r.status === 'failed').length;
  const avgDurationMs = completed.length
    ? Math.round(completed.reduce((sum, r) => sum + r.durationMs, 0) / completed.length)
    : 0;
  const withConfidence = recentRuns.filter((r) => typeof r.confidence === 'number');
  const avgConfidence = withConfidence.length
    ? Math.round(
        withConfidence.reduce((sum, r) => sum + (r.confidence ?? 0), 0) / withConfidence.length,
      )
    : null;

  return ok(
    {
      langfuseEnabled: isLangfuseEnabled(),
      summary: {
        totalRuns: recentRuns.length,
        activeRuns,
        failedRuns,
        avgDurationMs,
        avgConfidence,
      },
      recentRuns: recentRuns.slice(0, 15),
    },
    { requestId },
  );
});
