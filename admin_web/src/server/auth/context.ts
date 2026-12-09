import 'server-only';
import { cookies } from 'next/headers';
import type { NextRequest } from 'next/server';
import { adminAuth, gqlRead } from '../firebase/admin.ts';
import { ApiError, assertCsrfOrigin } from '../http/response.ts';

export const SESSION_COOKIE_NAME = '__session';
export const SESSION_EXPIRES_IN_MS = 5 * 24 * 60 * 60 * 1000;

export interface AuthContext {
  uid: string;
  email: string;
  name: string;
  superadmin: boolean;
  authSource: 'session_cookie' | 'bearer_token';
}

function toAuthContext(
  decoded: {
    uid: string;
    email?: string;
    name?: string;
    superadmin?: unknown;
  },
  authSource: 'session_cookie' | 'bearer_token',
): AuthContext {
  return {
    uid: decoded.uid,
    email: (decoded.email || '').toLowerCase(),
    name: decoded.name || decoded.email?.split('@')[0] || 'User',
    superadmin: decoded.superadmin === true,
    authSource,
  };
}

export async function getAuthContextFromRequest(
  req: NextRequest,
  opts: { checkRevoked?: boolean } = {},
): Promise<AuthContext | null> {
  const authHeader = req.headers.get('authorization');
  if (authHeader?.toLowerCase().startsWith('bearer ')) {
    const token = authHeader.slice(7).trim();
    if (!token) throw new ApiError(401, 'UNAUTHENTICATED', 'Empty Bearer token.');
    try {
      const decoded = await adminAuth.verifyIdToken(token, Boolean(opts.checkRevoked));
      return toAuthContext(decoded, 'bearer_token');
    } catch {
      throw new ApiError(401, 'UNAUTHENTICATED', 'Invalid or expired Firebase ID token.');
    }
  }

  const sessionCookie = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (!sessionCookie) return null;

  assertCsrfOrigin(req);
  try {
    const decoded = await adminAuth.verifySessionCookie(sessionCookie, Boolean(opts.checkRevoked));
    return toAuthContext(decoded, 'session_cookie');
  } catch {
    throw new ApiError(401, 'UNAUTHENTICATED', 'Session expired or revoked. Please sign in again.');
  }
}

export async function getAuthContextFromCookies(): Promise<AuthContext | null> {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!sessionCookie) return null;
  try {
    const decoded = await adminAuth.verifySessionCookie(sessionCookie, true);
    return toAuthContext(decoded, 'session_cookie');
  } catch {
    return null;
  }
}

export async function requireAuth(
  req: NextRequest,
  opts: { checkRevoked?: boolean } = {},
): Promise<AuthContext> {
  const ctx = await getAuthContextFromRequest(req, opts);
  if (!ctx) {
    throw new ApiError(401, 'UNAUTHENTICATED', 'Authentication required.');
  }
  return ctx;
}

export async function requireSuperadmin(ctx: AuthContext): Promise<AuthContext> {
  if (!ctx.superadmin) {
    throw new ApiError(403, 'FORBIDDEN', 'Superadmin privileges are required.');
  }
  const res = await gqlRead<{ platformAdmin: { active: boolean } | null }>(
    `query CheckSuperadmin($uid: String!) {
      platformAdmin(key: { uid: $uid }) {
        active
      }
    }`,
    { uid: ctx.uid },
  );
  if (res.platformAdmin && res.platformAdmin.active === false) {
    throw new ApiError(403, 'FORBIDDEN', 'Superadmin access has been revoked.');
  }
  return ctx;
}
