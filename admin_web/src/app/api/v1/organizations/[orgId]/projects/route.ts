import { requireAuth } from '@/server/auth/context';
import { ok, withApiRoute } from '@/server/http/response';
import { createProject, createProjectSchema, listProjects } from '@/server/services/project.service';

type Params = { params: Promise<{ orgId: string }> };

export const GET = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId } = await params;
  const sp = req.nextUrl.searchParams;
  const leadId = sp.get('leadId') || undefined;
  const limit = sp.get('limit') ? Number(sp.get('limit')) : undefined;
  const offset = sp.get('cursor') ? Number(sp.get('cursor')) : undefined;

  const result = await listProjects(ctx, orgId, { leadId, limit, offset });
  return ok({ items: result.items }, { requestId, nextCursor: result.nextCursor });
});

export const POST = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId } = await params;
  const body = createProjectSchema.parse(await req.json());
  const project = await createProject(ctx, orgId, body);
  return ok(project, { requestId }, { status: 201 });
});
