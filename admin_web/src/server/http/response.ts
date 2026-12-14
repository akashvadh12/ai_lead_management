import { NextResponse, type NextRequest } from 'next/server';
import { ZodError } from 'zod';
import { ApiError, assertCsrfOrigin, type ErrorCode } from './errors.ts';

export { ApiError, assertCsrfOrigin, type ErrorCode };

export interface ApiMeta {
  requestId: string;
  nextCursor?: string | null;
  total?: number;
}

export function ok<T>(data: T, meta?: Partial<ApiMeta>, init?: ResponseInit): NextResponse {
  const requestId = meta?.requestId ?? crypto.randomUUID();
  return NextResponse.json(
    {
      ok: true,
      data,
      meta: {
        requestId,
        ...(meta?.nextCursor !== undefined ? { nextCursor: meta.nextCursor } : {}),
        ...(meta?.total !== undefined ? { total: meta.total } : {}),
      },
    },
    init,
  );
}

export function fail(
  status: number,
  code: ErrorCode,
  message: string,
  meta?: { requestId?: string; details?: unknown },
): NextResponse {
  return NextResponse.json(
    {
      ok: false,
      error: {
        code,
        message,
        ...(meta?.details !== undefined ? { details: meta.details } : {}),
      },
      meta: { requestId: meta?.requestId ?? crypto.randomUUID() },
    },
    { status },
  );
}

export function errorToResponse(err: unknown, requestId: string): NextResponse {
  if (err instanceof ApiError) {
    if (err.status >= 500) {
      console.error('API route error', {
        requestId,
        status: err.status,
        code: err.code,
        message: err.message,
      });
    }
    return fail(err.status, err.code, err.message, { requestId, details: err.details });
  }
  if (err instanceof ZodError) {
    return fail(400, 'VALIDATION_ERROR', 'Invalid request payload.', {
      requestId,
      details: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    });
  }
  const rawMessage = err instanceof Error ? err.message : '';
  if (rawMessage.includes('Could not load the default credentials')) {
    if (process.env.NODE_ENV !== 'production') {
      console.error('Firebase Admin credentials are unavailable', { requestId });
    }
    return fail(
      503,
      'SERVICE_UNAVAILABLE',
      'The API server is missing Google Application Default Credentials for Firebase SQL Connect.',
      { requestId },
    );
  }
  // Logged in production too (name and message only): without it a failing route leaves no trace in the host's logs.
  console.error('Unhandled API route error', {
    requestId,
    name: err instanceof Error ? err.name : 'UnknownError',
    message: (rawMessage || 'Unexpected server error.').slice(0, 500),
  });
  return fail(500, 'INTERNAL_ERROR', 'An unexpected server error occurred.', { requestId });
}

export type RouteHandlerFn<TContext = unknown> = (
  req: NextRequest,
  context: TContext,
  requestId: string,
) => Promise<NextResponse>;

export function withApiRoute<TContext = unknown>(handler: RouteHandlerFn<TContext>) {
  return async (req: NextRequest, context: TContext): Promise<NextResponse> => {
    const requestId = req.headers.get('x-request-id') || crypto.randomUUID();
    try {
      return await handler(req, context, requestId);
    } catch (err) {
      return errorToResponse(err, requestId);
    }
  };
}
