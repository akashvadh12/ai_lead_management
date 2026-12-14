'use client';

import { AlertTriangle, Loader2, Play, RefreshCw, Sparkles } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { apiPost } from '@/lib/api/client';
import { parseTimestamp } from '@/lib/ai/chunking';
import { isAsksGenerating } from '@/lib/ai/client-asks-state';
import type { ClientAsk, ClientAsksData } from '@/lib/ai/types';

const RANK = { high: 0, medium: 1, low: 2 } as const;
const tone = (p: ClientAsk['priority']) => (p === 'high' ? 'danger' : p === 'medium' ? 'warning' : 'neutral');

function Part({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <div className="text-[11px] font-bold uppercase text-[var(--text-muted)]">{label}</div>
      <div className="mt-0.5 text-[13px] text-[var(--text-primary)]">{children}</div>
    </div>
  );
}

const bullets = (items: string[]) => (
  <ul className="list-disc space-y-0.5 pl-5">
    {items.map((x, i) => (
      <li key={i}>{x}</li>
    ))}
  </ul>
);

export function ClientAsksSection({
  orgId,
  meetingId,
  data: saved,
  canGenerate,
  onSeek,
  onUpdated,
}: {
  orgId: string;
  meetingId: string;
  data: ClientAsksData | undefined;
  canGenerate: boolean;
  /** Plays the recording from a second; absent when there is no audio. */
  onSeek?: (seconds: number) => void;
  onUpdated?: () => void;
}) {
  const [data, setData] = useState(saved);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setData(saved);
    setError(null);
  }, [saved, meetingId]);

  const asks = data?.asks ?? [];
  const working = busy || isAsksGenerating(data);
  const next = [...asks]
    .sort((a, b) => RANK[a.priority] - RANK[b.priority])
    .flatMap((a) => a.weShould.map((task) => ({ task, priority: a.priority, from: a.title })));
  const failed = !working && data && data.status !== 'ready';

  async function generate() {
    setBusy(true);
    setError(null);
    try {
      const res = await apiPost<{ clientAsks: ClientAsksData }>(
        `/organizations/${orgId}/meetings/${meetingId}/insights/client-asks`,
        {},
      );
      setData(res.clientAsks);
      onUpdated?.();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not create the cards.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3 rounded-xl border border-brand/25 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-bold uppercase text-brand">
          <Sparkles className="h-4 w-4" /> What the client asked for{asks.length ? ` (${asks.length})` : ''}
        </div>
        {canGenerate && (
          <Button size="sm" variant="outline" onClick={() => void generate()} disabled={working}>
            {working ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
            {asks.length ? 'Refresh cards' : 'Create cards'}
          </Button>
        )}
      </div>

      {working && (
        <p className="text-xs text-[var(--text-muted)]">
          Reading the whole meeting for client asks. This can take a few minutes.
        </p>
      )}
      {(error || failed) && (
        <p className="text-xs text-[#d42a4f]">{error || data?.error || 'The last run did not finish. Try again.'}</p>
      )}
      {data?.missed?.length ? (
        <p className="text-xs text-amber-700 dark:text-amber-300">
          Some of the meeting could not be read ({data.missed.join(', ')}). Refresh to try again.
        </p>
      ) : null}
      {!working && !asks.length && data?.status === 'ready' && (
        <p className="text-xs text-[var(--text-muted)]">No client asks were found in this meeting.</p>
      )}

      {next.length > 0 && (
        <div className="rounded-lg bg-[var(--bg-elevated)]/50 p-3">
          <Part label="What to do next">
            <ul className="space-y-1">
              {next.map((n, i) => (
                <li key={i} className="flex items-start gap-2">
                  <Badge tone={tone(n.priority)}>{n.priority}</Badge>
                  <span>
                    {n.task} <span className="text-xs text-[var(--text-muted)]">· {n.from}</span>
                  </span>
                </li>
              ))}
            </ul>
          </Part>
        </div>
      )}

      {asks.map((a) => {
        const seconds = parseTimestamp(a.time);
        return (
          <div key={a.id} className="space-y-2 rounded-lg border border-[var(--border-subtle)] p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-[var(--text-primary)]">{a.title}</span>
              <div className="flex gap-1.5">
                {a.worried && (
                  <Badge tone="danger">
                    <AlertTriangle className="mr-1 h-3 w-3" /> worried
                  </Badge>
                )}
                <Badge tone={a.status === 'confirmed' ? 'success' : 'warning'}>{a.status}</Badge>
                <Badge tone={tone(a.priority)}>{a.priority}</Badge>
              </div>
            </div>
            {a.quote && (
              <blockquote className="border-l-2 border-brand/50 pl-3 text-[13px] italic text-[var(--text-primary)]">
                “{a.quote}”
                <span className="ml-2 not-italic text-xs text-[var(--text-muted)]">{a.speaker}</span>
                {a.time &&
                  (onSeek && seconds != null ? (
                    <button
                      type="button"
                      onClick={() => onSeek(seconds)}
                      className="ml-2 inline-flex cursor-pointer items-center gap-1 font-mono text-xs not-italic text-brand hover:underline"
                    >
                      <Play className="h-3 w-3" /> {a.time}
                    </button>
                  ) : (
                    <span className="ml-2 font-mono text-xs not-italic text-[var(--text-muted)]">{a.time}</span>
                  ))}
              </blockquote>
            )}
            {a.worried && a.worryNote && <Part label="Concern">{a.worryNote}</Part>}
            {a.howItShouldWork.length > 0 && <Part label="How it should work">{bullets(a.howItShouldWork)}</Part>}
            {a.look && <Part label="How it should look">{a.look}</Part>}
            {a.weShould.length > 0 && <Part label="We should">{bullets(a.weShould)}</Part>}
            {a.unclear.length > 0 && <Part label="Still unclear">{bullets(a.unclear)}</Part>}
          </div>
        );
      })}
    </div>
  );
}
