import { ok, withApiRoute } from '@/server/http/response';
import {
  getPublicQaByToken,
  submitPublicQaByToken,
} from '@/server/services/meeting_insights.service';

type Params = { params: Promise<{ token: string }> };

export const GET = withApiRoute<Params>(async (_req, { params }, requestId) => {
  const { token } = await params;
  return ok(await getPublicQaByToken(token), { requestId });
});

export const POST = withApiRoute<Params>(async (req, { params }, requestId) => {
  const { token } = await params;
  const body = await req.json();
  return ok(await submitPublicQaByToken(token, body), { requestId });
});
