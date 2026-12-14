export type ErrorCode =
  | 'UNAUTHENTICATED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'VALIDATION_ERROR'
  | 'CONFLICT'
  | 'RATE_LIMITED'
  | 'BAD_REQUEST'
  | 'SERVICE_UNAVAILABLE'
  | 'ACCOUNT_DELETE_INCOMPLETE'
  | 'INTERNAL_ERROR';

export class ApiError extends Error {
  readonly status: number;
  readonly code: ErrorCode;
  readonly details?: unknown;

  constructor(status: number, code: ErrorCode, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function assertCsrfOrigin(req: Pick<Request, 'method' | 'headers'>): void {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return;

  const origin = req.headers.get('origin');
  const host = req.headers.get('x-forwarded-host') || req.headers.get('host');
  if (!origin) {
    const referer = req.headers.get('referer');
    if (!referer) return;
    let refHost = '';
    try {
      refHost = new URL(referer).host;
    } catch {
      throw new ApiError(403, 'FORBIDDEN', 'Invalid Referer header.');
    }
    if (host && refHost !== host) {
      throw new ApiError(403, 'FORBIDDEN', 'Cross-origin request blocked.');
    }
    return;
  }

  let originHost = '';
  try {
    originHost = new URL(origin).host;
  } catch {
    throw new ApiError(403, 'FORBIDDEN', 'Invalid Origin header.');
  }

  const extraAllowed = (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (host && originHost === host) return;
  if (extraAllowed.includes(origin) || extraAllowed.includes(originHost)) return;
  throw new ApiError(403, 'FORBIDDEN', `Origin ${originHost} is not allowed for cookie-authenticated mutations.`);
}
