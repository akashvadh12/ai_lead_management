import 'server-only';
import { cookies } from 'next/headers';
import type { NextRequest } from 'next/server';
import { adminAuth, gqlRead } from '../firebase/admin.ts';
import { ApiError, assertCsrfOrigin } from '../http/response.ts';

export const SESSION_COOKIE_NAME = '__session';
export const SESSION_EXPIRES_IN_MS = 5 * 24 * 60 * 60 * 1000;

const invalidFirebaseTokenCodes = new Set([
  'auth/argument-error',
  'auth/invalid-id-token',
  'auth/id-token-expired',
  'auth/id-token-revoked',
  'auth/user-disabled',
  'auth/invalid-session-cookie',
  'auth/session-cookie-expired',
  'auth/session-cookie-revoked',
]);

function authVerificationError(error: unknown, message: string): ApiError {
  const code = (error as { code?: unknown })?.code;
  if (typeof code === 'string' && invalidFirebaseTokenCodes.has(code)) {
    return new ApiError(401, 'UNAUTHENTICATED', message);
  }
  return new ApiError(503, 'SERVICE_UNAVAILABLE', 'Firebase authentication is temporarily unavailable.');
}

export interface AuthContext {
  uid: string;
  email: string;
  name: string;
  emailVerified?: boolean;
  authTime?: number;
  superadmin: boolean;
  authSource: 'session_cookie' | 'bearer_token';
}

function toAuthContext(
  decoded: {
    uid: string;
    email?: string;
    name?: string;
    email_verified?: boolean;
    auth_time?: number;
    superadmin?: unknown;
  },
  authSource: 'session_cookie' | 'bearer_token',
): AuthContext {
  return {
    uid: decoded.uid,
    email: (decoded.email || '').toLowerCase(),
    name: decoded.name || decoded.email?.split('@')[0] || 'User',
    emailVerified: decoded.email_verified === true,
    authTime: typeof decoded.auth_time === 'number' ? decoded.auth_time : undefined,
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
    } catch (error) {
      console.warn('Firebase bearer token verification failed', {
        projectId: adminAuth.app.options.projectId,
        code: (error as { code?: string })?.code,
      });
      throw authVerificationError(error, 'Invalid or expired Firebase ID token.');
    }
  }

  const sessionCookie = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (!sessionCookie) return null;

  assertCsrfOrigin(req);
  try {
    const decoded = await adminAuth.verifySessionCookie(sessionCookie, Boolean(opts.checkRevoked));
    return toAuthContext(decoded, 'session_cookie');
  } catch (error) {
    if (process.env.NODE_ENV !== 'production') {
      try {
        const decoded = await adminAuth.verifyIdToken(sessionCookie, Boolean(opts.checkRevoked));
        return toAuthContext(decoded, 'session_cookie');
      } catch {
        // Fall through to standard session cookie error handling
      }
    }
    console.warn('Firebase session cookie verification failed', {
      projectId: adminAuth.app.options.projectId,
      code: (error as { code?: string })?.code,
    });
    throw authVerificationError(error, 'Session expired or revoked. Please sign in again.');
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
    if (process.env.NODE_ENV !== 'production') {
      try {
        const decoded = await adminAuth.verifyIdToken(sessionCookie);
        return toAuthContext(decoded, 'session_cookie');
      } catch {
        return null;
      }
    }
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

const SUPERADMIN_CACHE_TTL_MS = 15_000;
const superadminCache = new Map<string, { allowed: boolean; expiresAt: number }>();

export function invalidateSuperadminCache(uid?: string): void {
  if (uid) superadminCache.delete(uid);
  else superadminCache.clear();
}

export async function requireSuperadmin(ctx: AuthContext): Promise<AuthContext> {
  const now = Date.now();
  const cached = superadminCache.get(ctx.uid);
  if (cached && now < cached.expiresAt) {
    if (!cached.allowed) {
      throw new ApiError(403, 'FORBIDDEN', 'Superadmin privileges are required.');
    }
    return { ...ctx, superadmin: true };
  }

  const res = await gqlRead<{
    userProfile: { isPlatformAdmin: boolean; status: string } | null;
  }>(
    `query CheckSuperadmin($uid: String!) {
      userProfile(key: { uid: $uid }) {
        isPlatformAdmin
        status
      }
    }`,
    { uid: ctx.uid },
  );
  if (res.userProfile) {
    const allowed = Boolean(res.userProfile.isPlatformAdmin && res.userProfile.status === 'active');
    superadminCache.set(ctx.uid, { allowed, expiresAt: now + SUPERADMIN_CACHE_TTL_MS });
    if (!allowed) {
      throw new ApiError(403, 'FORBIDDEN', 'Superadmin privileges are required.');
    }
    return { ...ctx, superadmin: true };
  }
  superadminCache.set(ctx.uid, { allowed: ctx.superadmin, expiresAt: now + SUPERADMIN_CACHE_TTL_MS });
  if (!ctx.superadmin) {
    throw new ApiError(403, 'FORBIDDEN', 'Superadmin privileges are required.');
  }
  return ctx;
}
