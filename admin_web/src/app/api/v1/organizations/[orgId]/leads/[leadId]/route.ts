import { requireAuth } from '@/server/auth/context';
import { ok, withApiRoute } from '@/server/http/response';
import {
  deleteLeadCascade,
  getLeadDetail,
  updateLead,
  updateLeadSchema,
} from '@/server/services/lead.service';

type Params = { params: Promise<{ orgId: string; leadId: string }> };

export const GET = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId, leadId } = await params;
  const lead = await getLeadDetail(ctx, orgId, leadId);
  return ok(lead, { requestId });
});

export const PATCH = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId, leadId } = await params;
  const body = updateLeadSchema.parse(await req.json());
  const lead = await updateLead(ctx, orgId, leadId, body);
  return ok(lead, { requestId });
});

export const DELETE = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { orgId, leadId } = await params;
  const result = await deleteLeadCascade(ctx, orgId, leadId);
  return ok(result, { requestId });
});
