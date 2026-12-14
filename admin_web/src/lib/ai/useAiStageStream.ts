'use client';

import { useEffect, useState } from 'react';
import { auth } from '@/app/firebase';
import type { AiStageView } from '@/components/ai/AiStageStepper';

/**
 * Subscribes to the real-time SSE AI stage stream (`/api/v1/organizations/:orgId/ai/stage-stream`)
 * using `fetch` + `ReadableStream` so Firebase Bearer auth works cleanly.
 * Automatically falls back silently when disabled or if the stream closes.
 */
export function useAiStageStream(opts: {
  orgId: string;
  pipeline: 'meeting' | 'plan';
  entityId: string;
  enabled: boolean;
}): AiStageView | null {
  const [stage, setStage] = useState<AiStageView | null>(null);

  useEffect(() => {
    if (!opts.enabled || !opts.orgId || !opts.entityId) {
      setStage(null);
      return;
    }

    const controller = new AbortController();
    let cancelled = false;

    (async () => {
      try {
        const token = await auth.currentUser?.getIdToken();
        if (cancelled) return;
        const url = `/api/v1/organizations/${encodeURIComponent(opts.orgId)}/ai/stage-stream?pipeline=${opts.pipeline}&entityId=${encodeURIComponent(opts.entityId)}`;
        const res = await fetch(url, {
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
          signal: controller.signal,
          cache: 'no-store',
        });
        if (!res.ok || !res.body) return;

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (!cancelled) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const frames = buffer.split('\n\n');
          buffer = frames.pop() ?? '';
          for (const frame of frames) {
            const dataLine = frame
              .split('\n')
              .find((l) => l.startsWith('data: '));
            if (!dataLine) continue;
            try {
              const parsed = JSON.parse(dataLine.slice(6)) as AiStageView;
              if (!cancelled) setStage(parsed);
            } catch {
              // Ignore malformed frame.
            }
          }
        }
      } catch {
        // Stream aborted or unavailable; polling remains as automatic fallback.
      }
    })();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [opts.enabled, opts.orgId, opts.pipeline, opts.entityId]);

  return stage;
}
