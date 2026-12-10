import { requireAuth } from '@/server/auth/context';
import { ok, withApiRoute } from '@/server/http/response';
import { deleteAiAnalysis } from '@/server/services/project.service';

type Params = { params: Promise<{ orgId: string; projectId: string; analysisId: string }> };

export const DELETE = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId, projectId, analysisId } = await params;
  const result = await deleteAiAnalysis(ctx, orgId, projectId, analysisId);
  return ok(result, { requestId });
});
