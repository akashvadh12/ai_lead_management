import { requireAuth } from '@/server/auth/context';
import { fail, ok, withApiRoute } from '@/server/http/response';
import { transcribeAudioSchema, transcribeAudioServer } from '@/server/services/ai.service';

export const runtime = 'nodejs';
export const maxDuration = 300;

export const POST = withApiRoute(async (req, _ctx, requestId) => {
  const ctx = await requireAuth(req);
  const form = await req.formData();
  const file = form.get('audio');
  if (!(file instanceof File)) {
    return fail(400, 'BAD_REQUEST', 'Audio file is required.', { requestId });
  }
  const input = transcribeAudioSchema.parse({ language: form.get('language') || 'auto' });
  const buffer = Buffer.from(await file.arrayBuffer());
  const result = await transcribeAudioServer(
    ctx,
    input,
    buffer,
    file.name || 'recording.audio',
    file.type || 'application/octet-stream',
  );
  return ok(result, { requestId });
});
