import type { NextRequest } from 'next/server';
import { requireAuth } from '@/server/auth/context';
import { requireOrgMembership } from '@/server/authorization/tenant';
import { getStageRun, subscribeStageRun } from '@/server/ai/langchain/stage-tracker';
import { ApiError } from '@/server/http/errors';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

type Params = { params: Promise<{ orgId: string }> };

/**
 * Real-time SSE stream of live LangGraph AI stage updates (`pipeline=meeting|plan`, `entityId=<id>`).
 * Sends the current snapshot immediately and pushes every stage transition with 0ms polling delay.
 */
export async function GET(req: NextRequest, { params }: Params): Promise<Response> {
  try {
    const ctx = await requireAuth(req);
    const { orgId } = await params;
    await requireOrgMembership(ctx, orgId);

    const url = new URL(req.url);
    const pipeline = url.searchParams.get('pipeline');
    const entityId = (url.searchParams.get('entityId') ?? '').trim();
    if ((pipeline !== 'meeting' && pipeline !== 'plan') || !entityId) {
      throw new ApiError(400, 'BAD_REQUEST', 'pipeline (meeting|plan) and entityId are required.');
    }

    const encoder = new TextEncoder();
    let cleanup: (() => void) | null = null;

    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        const send = (payload: unknown) => {
          try {
            controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
          } catch {
            // Stream closed.
          }
        };

        const current = getStageRun(pipeline, entityId);
        if (current) send(current);

        const unsub = subscribeStageRun(pipeline, entityId, (next) => {
          send(next);
          if (!next.active) {
            setTimeout(() => {
              cleanup?.();
              try {
                controller.close();
              } catch {
                // Already closed.
              }
            }, 250);
          }
        });

        const ping = setInterval(() => {
          try {
            controller.enqueue(encoder.encode(`: keepalive\n\n`));
          } catch {
            cleanup?.();
          }
        }, 15_000);

        cleanup = () => {
          clearInterval(ping);
          unsub();
          cleanup = null;
        };

        req.signal.addEventListener('abort', () => {
          cleanup?.();
          try {
            controller.close();
          } catch {
            // Already closed.
          }
        });
      },
      cancel() {
        cleanup?.();
      },
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no',
      },
    });
  } catch (err) {
    const status = err instanceof ApiError ? err.status : 500;
    const message = err instanceof Error ? err.message : 'Unable to open AI stage stream.';
    return Response.json({ ok: false, error: { message } }, { status });
  }
}
