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
    return fail(err.status, err.code, err.message, { requestId, details: err.details });
  }
  if (err instanceof ZodError) {
    return fail(400, 'VALIDATION_ERROR', 'Invalid request payload.', {
      requestId,
      details: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    });
  }
  if (process.env.NODE_ENV !== 'production') {
    console.error('Unhandled API route error', {
      requestId,
      name: err instanceof Error ? err.name : 'UnknownError',
      message: err instanceof Error ? err.message : 'Unexpected server error.',
    });
  }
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
