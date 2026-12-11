/**
 * Langfuse observability wrapper for LangGraph & LangChain AI pipelines.
 *
 * Automatically traces every meeting analysis, self-review, gap discovery,
 * and project plan run when `LANGFUSE_PUBLIC_KEY` and `LANGFUSE_SECRET_KEY`
 * are set in the environment. Gracefully no-ops when not configured.
 */
import { randomUUID } from 'node:crypto';
import { Langfuse } from 'langfuse';

export interface AiTraceHandle {
  enabled: boolean;
  traceId: string;
  traceUrl?: string;
  generation: (opts: {
    name: string;
    model: string;
    input?: unknown;
    output?: unknown;
    level?: 'DEFAULT' | 'DEBUG' | 'WARNING' | 'ERROR';
    statusMessage?: string;
    startTime?: Date;
    endTime?: Date;
  }) => void;
  span: (opts: {
    name: string;
    input?: unknown;
    output?: unknown;
    level?: 'DEFAULT' | 'DEBUG' | 'WARNING' | 'ERROR';
    statusMessage?: string;
  }) => void;
  score: (opts: { name: string; value: number; comment?: string }) => void;
  flush: () => Promise<void>;
}

const g = globalThis as unknown as { __brieflyLangfuse?: Langfuse | null };

export function isLangfuseEnabled(): boolean {
  return Boolean(process.env.LANGFUSE_PUBLIC_KEY?.trim() && process.env.LANGFUSE_SECRET_KEY?.trim());
}

function getClient(): Langfuse | null {
  if (!isLangfuseEnabled()) return null;
  if (g.__brieflyLangfuse) return g.__brieflyLangfuse;
  const baseUrl = (process.env.LANGFUSE_BASE_URL || process.env.LANGFUSE_HOST || 'https://cloud.langfuse.com')
    .trim()
    .replace(/\/$/, '');
  g.__brieflyLangfuse = new Langfuse({
    publicKey: process.env.LANGFUSE_PUBLIC_KEY!.trim(),
    secretKey: process.env.LANGFUSE_SECRET_KEY!.trim(),
    baseUrl,
  });
  return g.__brieflyLangfuse;
}

export function startAiTrace(opts: {
  name: string;
  entityId: string;
  pipeline: 'meeting' | 'plan' | 'insights' | 'document_chat';
  metadata?: Record<string, unknown>;
}): AiTraceHandle {
  const traceId = randomUUID();
  const client = getClient();
  if (!client) {
    return {
      enabled: false,
      traceId,
      generation: () => undefined,
      span: () => undefined,
      score: () => undefined,
      flush: async () => undefined,
    };
  }

  const baseUrl = (process.env.LANGFUSE_BASE_URL || process.env.LANGFUSE_HOST || 'https://cloud.langfuse.com')
    .trim()
    .replace(/\/$/, '');
  const trace = client.trace({
    id: traceId,
    name: opts.name,
    sessionId: opts.entityId,
    tags: ['briefly-ai', 'langgraph', opts.pipeline],
    metadata: {
      entityId: opts.entityId,
      pipeline: opts.pipeline,
      ...(opts.metadata ?? {}),
    },
  });

  return {
    enabled: true,
    traceId,
    traceUrl: `${baseUrl}/trace/${traceId}`,
    generation: (gen) => {
      try {
        trace.generation({
          name: gen.name,
          model: gen.model,
          input: gen.input,
          output: gen.output,
          level: gen.level,
          statusMessage: gen.statusMessage,
          startTime: gen.startTime,
          endTime: gen.endTime ?? new Date(),
        });
      } catch {
        // Telemetry must never break AI execution.
      }
    },
    span: (sp) => {
      try {
        trace.span({
          name: sp.name,
          input: sp.input,
          output: sp.output,
          level: sp.level,
          statusMessage: sp.statusMessage,
        });
      } catch {
        // Telemetry must never break AI execution.
      }
    },
    score: (sc) => {
      try {
        client.score({
          traceId,
          name: sc.name,
          value: sc.value,
          comment: sc.comment,
        });
      } catch {
        // Non-fatal.
      }
    },
    flush: async () => {
      try {
        await client.flushAsync();
      } catch {
        // Non-fatal.
      }
    },
  };
}
