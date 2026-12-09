import { requireAuth } from '@/server/auth/context';
import { ok, withApiRoute } from '@/server/http/response';
import {
  deleteProviderKey,
  saveEncryptedProviderKey,
  saveProviderKeySchema,
} from '@/server/services/ai.service';

type Params = { params: Promise<{ provider: string }> };

export const PUT = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { provider } = await params;
  const body = saveProviderKeySchema.parse(await req.json());
  const result = await saveEncryptedProviderKey(ctx, provider, body.apiKey);
  return ok(result, { requestId });
});

export const DELETE = withApiRoute<Params>(async (req, { params }, requestId) => {
  const ctx = await requireAuth(req);
  const { provider } = await params;
  const result = await deleteProviderKey(ctx, provider);
  return ok(result, { requestId });
});
