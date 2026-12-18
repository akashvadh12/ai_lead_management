import { requireAuth } from '@/server/auth/context';
import { ok, withApiRoute } from '@/server/http/response';
import {
  deleteProviderKey,
  manageEncryptedProviderKeys,
  saveProviderKeySchema,
} from '@/server/services/ai.service';

type Params = { params: Promise<{ provider: string }> };

export const PUT = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { provider } = await params;
  const queryOrgId = req.nextUrl.searchParams.get('orgId')?.trim() || undefined;
  const body = saveProviderKeySchema.parse(await req.json());
  const orgId = ('orgId' in body && body.orgId ? body.orgId : queryOrgId) || undefined;
  const result = await manageEncryptedProviderKeys(ctx, provider, body, orgId);
  return ok(result, { requestId });
});

export const DELETE = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { provider } = await params;
  const orgId = req.nextUrl.searchParams.get('orgId')?.trim() || undefined;
  const result = await deleteProviderKey(ctx, provider, orgId);
  return ok(result, { requestId });
});
