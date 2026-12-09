import { requireAuth } from '@/server/auth/context';
import { ok, withApiRoute } from '@/server/http/response';
import {
  deleteProjectCascade,
  getProjectDetail,
  updateProject,
  updateProjectSchema,
} from '@/server/services/project.service';

type Params = { params: Promise<{ orgId: string; projectId: string }> };

export const GET = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId, projectId } = await params;
  const project = await getProjectDetail(ctx, orgId, projectId);
  return ok(project, { requestId });
});

export const PATCH = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId, projectId } = await params;
  const body = updateProjectSchema.parse(await req.json());
  const project = await updateProject(ctx, orgId, projectId, body);
  return ok(project, { requestId });
});

export const DELETE = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId, projectId } = await params;
  const result = await deleteProjectCascade(ctx, orgId, projectId);
  return ok(result, { requestId });
});
