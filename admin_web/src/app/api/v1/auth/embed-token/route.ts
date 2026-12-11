import { requireAuth } from '@/server/auth/context';
import { adminAuth } from '@/server/firebase/admin';
import { ApiError, ok, withApiRoute } from '@/server/http/response';

/**
 * Embedded editor sign-in (Flutter WebView): exchanges the app's Firebase ID token (Bearer
 * header only, so it cannot be triggered cross-site with cookies) for a one-hour Firebase custom
 * token. The WebView opens `/embed/auth#token=…&next=…`; the token stays in the URL fragment
 * (never sent to a server), is used once with signInWithCustomToken and then removed from the
 * address bar, and the normal `/api/v1/auth/session` call sets the httpOnly session cookie.
 */
export const POST = withApiRoute(async (req, _ctx, requestId) => {
  if (!req.headers.get('authorization')?.toLowerCase().startsWith('bearer ')) {
    throw new ApiError(401, 'UNAUTHENTICATED', 'A Firebase ID token (Authorization: Bearer) is required.');
  }
  const ctx = await requireAuth(req);
  let customToken: string;
  try {
    customToken = await adminAuth.createCustomToken(ctx.uid, { briefly_embed: true });
  } catch (err) {
    console.warn('createCustomToken failed (the server credentials cannot sign tokens)', (err as { code?: string; message?: string })?.code ?? (err as Error)?.message);
    throw new ApiError(503, 'SERVICE_UNAVAILABLE', 'The editor cannot sign you in right now. Ask an admin to allow the server to create sign-in tokens.');
  }
  const res = ok({ customToken, expiresInSec: 3600 }, { requestId });
  res.headers.set('Cache-Control', 'no-store');
  return res;
});
