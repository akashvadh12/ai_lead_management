'use client';

import { ExternalLink, RefreshCw, Sparkles } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { EmptyState, Panel, PanelTitle } from '@/components/briefly/ui';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { apiGet } from '@/lib/api/client';

interface AiRunRecord {
  pipeline: 'meeting' | 'plan';
  entityId: string;
  status: 'running' | 'completed' | 'failed';
  headline: string;
  model?: string;
  confidence?: number;
  verified?: boolean;
  traceId?: string;
  traceUrl?: string;
  durationMs: number;
  error?: string;
  startedAt: string;
  updatedAt: string;
}

interface TelemetryPayload {
  langfuseEnabled: boolean;
  summary: {
    totalRuns: number;
    activeRuns: number;
    failedRuns: number;
    avgDurationMs: number;
    avgConfidence: number | null;
  };
  recentRuns: AiRunRecord[];
}

export function SuperadminAiTelemetryCard() {
  const [data, setData] = useState<TelemetryPayload | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiGet<TelemetryPayload>('/superadmin/ai-telemetry', { fresh: true });
      setData(res);
    } catch {
      // Non-fatal in dashboard.
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <Panel>
      <PanelTitle
        right={
          <div className="flex items-center gap-2">
            <Badge tone={data?.langfuseEnabled ? 'success' : 'neutral'}>
              {data?.langfuseEnabled ? 'Langfuse connected' : 'Langfuse local mode'}
            </Badge>
            <Button size="sm" variant="ghost" onClick={load} disabled={loading}>
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            </Button>
          </div>
        }
      >
        <span className="inline-flex items-center gap-1.5">
          <Sparkles className="h-4 w-4 text-[var(--accent)]" />
          LangGraph &amp; Langfuse AI Telemetry
        </span>
      </PanelTitle>

      {data ? (
        <div className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div className="rounded-lg border border-[var(--border-subtle)] px-3 py-2">
            <div className="text-[11px] text-[var(--text-muted)]">Recent runs</div>
            <div className="text-base font-semibold tabular-nums text-[var(--text-primary)]">
              {data.summary.totalRuns}
              {data.summary.activeRuns > 0 ? (
                <span className="ml-1.5 text-xs font-medium text-[var(--accent)]">
                  ({data.summary.activeRuns} live)
                </span>
              ) : null}
            </div>
          </div>
          <div className="rounded-lg border border-[var(--border-subtle)] px-3 py-2">
            <div className="text-[11px] text-[var(--text-muted)]">Avg latency</div>
            <div className="text-base font-semibold tabular-nums text-[var(--text-primary)]">
              {data.summary.avgDurationMs > 0
                ? `${(data.summary.avgDurationMs / 1000).toFixed(1)}s`
                : '—'}
            </div>
          </div>
          <div className="rounded-lg border border-[var(--border-subtle)] px-3 py-2">
            <div className="text-[11px] text-[var(--text-muted)]">Avg confidence</div>
            <div className="text-base font-semibold tabular-nums text-[var(--text-primary)]">
              {data.summary.avgConfidence !== null ? `${data.summary.avgConfidence}%` : '—'}
            </div>
          </div>
          <div className="rounded-lg border border-[var(--border-subtle)] px-3 py-2">
            <div className="text-[11px] text-[var(--text-muted)]">Failures</div>
            <div className="text-base font-semibold tabular-nums text-[var(--text-primary)]">
              {data.summary.failedRuns}
            </div>
          </div>
        </div>
      ) : null}

      {!data || data.recentRuns.length === 0 ? (
        <EmptyState
          title="No LangGraph runs recorded yet"
          body="Meeting analyses and project plan runs will stream live telemetry and Langfuse trace links here."
        />
      ) : (
        <div className="divide-y divide-[var(--border-subtle)]">
          {data.recentRuns.map((run) => (
            <div
              key={`${run.pipeline}-${run.entityId}-${run.startedAt}`}
              className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge tone="neutral">{run.pipeline}</Badge>
                  <span className="truncate font-medium text-[var(--text-primary)]">
                    {run.headline}
                  </span>
                </div>
                <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-[var(--text-muted)]">
                  {run.model ? <span>{run.model}</span> : null}
                  <span className="tabular-nums">{(run.durationMs / 1000).toFixed(1)}s</span>
                  {typeof run.confidence === 'number' ? (
                    <span className="tabular-nums">Confidence {run.confidence}%</span>
                  ) : null}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Badge
                  tone={
                    run.status === 'completed'
                      ? 'success'
                      : run.status === 'failed'
                        ? 'danger'
                        : 'warning'
                  }
                >
                  {run.status}
                </Badge>
                {run.traceUrl ? (
                  <a
                    href={run.traceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-[var(--accent)] hover:underline"
                  >
                    Trace <ExternalLink className="h-3 w-3" />
                  </a>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      )}
    </Panel>
  );
}
