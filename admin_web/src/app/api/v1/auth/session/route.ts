import { NextResponse } from 'next/server';
import { z } from 'zod';
import { SESSION_COOKIE_NAME, SESSION_EXPIRES_IN_MS, getAuthContextFromRequest } from '@/server/auth/context';
import { adminAuth, ensureUserProfileRow } from '@/server/firebase/admin';
import { ApiError, assertCsrfOrigin, ok, withApiRoute } from '@/server/http/response';

const sessionSchema = z.object({
  idToken: z.string().min(20),
});

export const POST = withApiRoute(async (req, _ctx, requestId) => {
  assertCsrfOrigin(req);
  const body = sessionSchema.parse(await req.json());

  let decoded;
  try {
    // The client just obtained this ID token from Firebase Auth. Signature and
    // expiry checks are sufficient here; revocation checks require a server
    // credential lookup and must not turn missing ADC into a false 401.
    decoded = await adminAuth.verifyIdToken(body.idToken);
  } catch {
    throw new ApiError(401, 'UNAUTHENTICATED', 'Invalid Firebase ID token.');
  }

  await ensureUserProfileRow(decoded.uid, { email: decoded.email, name: decoded.name });

  let sessionCookie: string;
  let maxAgeSec = Math.floor(SESSION_EXPIRES_IN_MS / 1000);
  try {
    sessionCookie = await adminAuth.createSessionCookie(body.idToken, {
      expiresIn: SESSION_EXPIRES_IN_MS,
    });
  } catch (err) {
    // In local dev with gcloud user ADC (authorized_user) instead of a service
    // account key, Identity Toolkit rejects createSessionCookie. Fall back to
    // storing the verified ID token itself (1h TTL) in non-production only.
    if (process.env.NODE_ENV !== 'production') {
      console.warn(
        'createSessionCookie failed in dev (likely user ADC without service account); falling back to verified ID token cookie.',
        (err as { message?: string })?.message ?? err,
      );
      sessionCookie = body.idToken;
      maxAgeSec = 60 * 60;
    } else {
      throw err;
    }
  }

  const res = ok(
    {
      uid: decoded.uid,
      email: decoded.email || '',
      superadmin: decoded.superadmin === true,
    },
    { requestId },
  );
  res.cookies.set(SESSION_COOKIE_NAME, sessionCookie, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production' && req.nextUrl.protocol === 'https:',
    sameSite: 'lax',
    path: '/',
    maxAge: maxAgeSec,
  });
  return res;
});

export const DELETE = withApiRoute(async (req, _ctx, requestId) => {
  assertCsrfOrigin(req);
  const revoke = req.nextUrl.searchParams.get('revoke') === 'true';
  if (revoke) {
    const authCtx = await getAuthContextFromRequest(req).catch(() => null);
    if (authCtx) {
      await adminAuth.revokeRefreshTokens(authCtx.uid);
    }
  }
  const res: NextResponse = ok({ signedOut: true }, { requestId });
  res.cookies.set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
  return res;
});
