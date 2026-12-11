'use client';

import {
  AlertTriangle,
  ArrowUpDown,
  AudioLines,
  Plus,
  RefreshCw,
  RotateCcw,
  Volume2,
} from 'lucide-react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';

import {
  EmptyState,
  PageHeading,
  Panel,
  PanelTitle,
  StatusDot,
  formatDate,
} from '@/components/briefly/ui';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { useToast } from '@/components/ui/toast';
import { AudioRecorderModal } from '@/features/meetings/AudioRecorderModal';
import { MeetingStudioDrawer, type MeetingDetailModel } from '@/features/meetings/MeetingStudioDrawer';
import { apiGet, apiPost, apiRequest } from '@/lib/api/client';
import { formatDuration } from '@/lib/formatters';
import { cn } from '@/lib/utils';
import { ErrorBanner, PaginationFooter, TableSkeleton } from './SuperadminShared';

interface OrgChoice {
  id: string;
  name: string;
}

type SortKey = 'createdAt' | 'title' | 'durationSeconds';

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  let idx = 0;
  let val = bytes;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx += 1;
  }
  return `${val.toFixed(idx === 0 ? 0 : 1)} ${units[idx]}`;
}

export function PlatformRecordingsPage() {
  const { toast } = useToast();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const pickerId = useId();

  const [meetings, setMeetings] = useState<MeetingDetailModel[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [orgs, setOrgs] = useState<OrgChoice[]>([]);
  const [orgFilter, setOrgFilter] = useState(() => searchParams.get('org') ?? '');
  const [statusFilter, setStatusFilter] = useState(() => searchParams.get('status') ?? '');
  const [search, setSearch] = useState(() => searchParams.get('q') ?? '');
  const [sortKey, setSortKey] = useState<SortKey>(
    () => (searchParams.get('sort') as SortKey) || 'createdAt',
  );
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>(
    () => (searchParams.get('dir') === 'asc' ? 'asc' : 'desc'),
  );
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [retryingFailed, setRetryingFailed] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [selected, setSelected] = useState<MeetingDetailModel | null>(null);
  const [pickOrgOpen, setPickOrgOpen] = useState(false);
  const [captureOrgId, setCaptureOrgId] = useState('');
  const [captureOpen, setCaptureOpen] = useState(false);

  const abortRef = useRef<AbortController | null>(null);

  // Sync filters to URL
  useEffect(() => {
    const params = new URLSearchParams();
    if (search.trim()) params.set('q', search.trim());
    if (orgFilter) params.set('org', orgFilter);
    if (statusFilter) params.set('status', statusFilter);
    if (sortKey !== 'createdAt') params.set('sort', sortKey);
    if (sortDir !== 'desc') params.set('dir', sortDir);
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }, [search, orgFilter, statusFilter, sortKey, sortDir, pathname, router]);

  // One-time bootstrap for org list
  useEffect(() => {
    void apiGet<{ items: OrgChoice[] }>('/superadmin/organizations?limit=200')
      .then((res) => {
        const orgItems = res.items ?? [];
        setOrgs(orgItems);
        if (orgItems[0]) setCaptureOrgId((prev) => prev || orgItems[0]!.id);
      })
      .catch(() => undefined);
  }, []);

  const buildUrl = useCallback(
    (cursor?: string | null) => {
      const qs = new URLSearchParams({ limit: '75' });
      if (orgFilter) qs.set('organizationId', orgFilter);
      if (statusFilter) qs.set('status', statusFilter);
      if (cursor) qs.set('cursor', cursor);
      return `/superadmin/meetings?${qs.toString()}`;
    },
    [orgFilter, statusFilter],
  );

  const load = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ items: MeetingDetailModel[] }>(buildUrl(), {
        signal: controller.signal,
      });
      const items = res.data.items ?? [];
      setMeetings(items);
      setNextCursor(res.meta.nextCursor ?? null);
      setSelected((prev) => (prev ? (items.find((m) => m.id === prev.id) ?? null) : null));
    } catch (err) {
      if ((err as Error).name === 'AbortError') return;
      setError(err instanceof Error ? err.message : 'Failed to load recordings');
    } finally {
      if (abortRef.current === controller) setLoading(false);
    }
  }, [buildUrl]);

  const loadMore = useCallback(async () => {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const res = await apiRequest<{ items: MeetingDetailModel[] }>(buildUrl(nextCursor));
      setMeetings((prev) => {
        const seen = new Set(prev.map((m) => `${m.organizationId}:${m.id}`));
        const extra = (res.data.items ?? []).filter((m) => !seen.has(`${m.organizationId}:${m.id}`));
        return [...prev, ...extra];
      });
      setNextCursor(res.meta.nextCursor ?? null);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to load more recordings', 'error');
    } finally {
      setLoadingMore(false);
    }
  }, [nextCursor, loadingMore, buildUrl, toast]);

  useEffect(() => {
    void load();
    return () => abortRef.current?.abort();
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = meetings.filter((m) => {
      if (!q) return true;
      return (
        m.title.toLowerCase().includes(q) ||
        (m.organizationName ?? '').toLowerCase().includes(q) ||
        (m.projectName ?? '').toLowerCase().includes(q) ||
        (m.createdByName ?? '').toLowerCase().includes(q)
      );
    });
    const dir = sortDir === 'asc' ? 1 : -1;
    return [...list].sort((a, b) => {
      if (sortKey === 'title') return a.title.localeCompare(b.title) * dir;
      if (sortKey === 'durationSeconds') return ((a.durationSeconds ?? 0) - (b.durationSeconds ?? 0)) * dir;
      const ta = typeof a.createdAt === 'string' ? new Date(a.createdAt).getTime() : 0;
      const tb = typeof b.createdAt === 'string' ? new Date(b.createdAt).getTime() : 0;
      return (ta - tb) * dir;
    });
  }, [meetings, search, sortKey, sortDir]);

  const failedVisible = useMemo(() => filtered.filter((m) => m.status === 'failed'), [filtered]);

  const totalAudioBytes = useMemo(
    () =>
      filtered.reduce((sum, m) => {
        const bytes = (m as MeetingDetailModel & { audioBytes?: number }).audioBytes ?? 0;
        return sum + (Number.isFinite(bytes) ? bytes : 0);
      }, 0),
    [filtered],
  );

  function toggleSort(key: SortKey) {
    if (sortKey === key) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortKey(key);
      setSortDir(key === 'title' ? 'asc' : 'desc');
    }
  }

  function handleRecordClick() {
    if (orgFilter) {
      setCaptureOrgId(orgFilter);
      setCaptureOpen(true);
    } else if (orgs.length === 1) {
      setCaptureOrgId(orgs[0]!.id);
      setCaptureOpen(true);
    } else {
      setPickOrgOpen(true);
    }
  }

  async function handleBulkRetryFailed() {
    if (failedVisible.length === 0 || retryingFailed) return;
    setRetryingFailed(true);
    let succeeded = 0;
    let failed = 0;
    for (const m of failedVisible) {
      try {
        await apiPost(`/organizations/${m.organizationId}/meetings/${m.id}/process`, {});
        succeeded += 1;
      } catch {
        failed += 1;
      }
    }
    toast(
      `Retried ${succeeded} failed recording${succeeded === 1 ? '' : 's'}${failed > 0 ? ` (${failed} still failed)` : ''}`,
      failed > 0 ? 'error' : 'success',
    );
    setRetryingFailed(false);
    await load();
  }

  const hasFilters = Boolean(search.trim() || orgFilter || statusFilter);

  return (
    <div className="space-y-5">
      <PageHeading
        title="Recordings"
        subtitle="Cross-organization audio archive, AI transcription pipeline status, and on-demand processing."
        actions={
          <>
            {failedVisible.length > 0 ? (
              <Button
                size="sm"
                variant="outline"
                disabled={retryingFailed}
                onClick={() => void handleBulkRetryFailed()}
              >
                <RotateCcw className={cn('h-3.5 w-3.5', retryingFailed && 'animate-spin')} />
                {retryingFailed ? 'Retrying…' : `Retry ${failedVisible.length} Failed`}
              </Button>
            ) : null}
            <Button size="sm" variant="outline" onClick={() => void load()} disabled={loading}>
              <RefreshCw className={cn('h-3.5 w-3.5', loading && 'animate-spin')} />
              Refresh
            </Button>
            {orgs.length > 0 && (
              <Button size="sm" variant="solid" onClick={handleRecordClick}>
                <Plus className="h-3.5 w-3.5" />
                Record / Transcribe
              </Button>
            )}
          </>
        }
      />

      {error ? (
        <ErrorBanner title="Failed to load platform recordings" message={error} onRetry={() => void load()} />
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
        <div className="w-full sm:w-72">
          <Input
            aria-label="Search recordings"
            placeholder="Search title, org, project, author…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Select
          aria-label="Filter by organization"
          className="w-52"
          value={orgFilter}
          onChange={(e) => setOrgFilter(e.target.value)}
        >
          <option value="">All organizations</option>
          {orgs.map((o) => (
            <option key={o.id} value={o.id}>
              {o.name}
            </option>
          ))}
        </Select>
        <Select
          aria-label="Filter by transcription status"
          className="w-40"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="">All statuses</option>
          <option value="recorded">Audio only</option>
          <option value="processing">Processing</option>
          <option value="completed">Completed</option>
          <option value="failed">Failed</option>
        </Select>
        {hasFilters && (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setSearch('');
              setOrgFilter('');
              setStatusFilter('');
            }}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Clear filters
          </Button>
        )}
      </div>

      {loading && meetings.length === 0 ? (
        <TableSkeleton rows={6} cols={7} />
      ) : !error && filtered.length === 0 ? (
        <EmptyState
          title={hasFilters ? 'No recordings match your filters' : 'No recordings across the platform yet'}
          body={
            hasFilters
              ? 'Try clearing your search, organization, or status filters.'
              : 'Recordings uploaded or captured in any organization will appear here.'
          }
          action={
            hasFilters ? (
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setSearch('');
                  setOrgFilter('');
                  setStatusFilter('');
                }}
              >
                Clear filters
              </Button>
            ) : undefined
          }
        />
      ) : (
        <Panel>
          <PanelTitle
            right={
              <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-[var(--text-muted)] tabular-nums">
                {totalAudioBytes > 0 ? <span>Audio storage: {formatBytes(totalAudioBytes)}</span> : null}
                <span>
                  {filtered.length} shown{nextCursor ? ' · more available' : ''}
                </span>
              </div>
            }
          >
            <span className="inline-flex items-center gap-2">
              <AudioLines className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
              Platform Recordings
            </span>
          </PanelTitle>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[var(--border-subtle)] text-xs uppercase text-[var(--text-muted)]">
                <tr>
                  <th className="py-2.5 pr-4">
                    <button
                      type="button"
                      onClick={() => toggleSort('title')}
                      className="inline-flex cursor-pointer items-center gap-1 hover:text-[var(--text-primary)]"
                    >
                      Recording <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="py-2.5 pr-4">Organization</th>
                  <th className="py-2.5 pr-4">Project</th>
                  <th className="py-2.5 pr-4">Audio</th>
                  <th className="py-2.5 pr-4">
                    <button
                      type="button"
                      onClick={() => toggleSort('durationSeconds')}
                      className="inline-flex cursor-pointer items-center gap-1 hover:text-[var(--text-primary)]"
                    >
                      Duration <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5">
                    <button
                      type="button"
                      onClick={() => toggleSort('createdAt')}
                      className="inline-flex cursor-pointer items-center gap-1 hover:text-[var(--text-primary)]"
                    >
                      Created <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {filtered.map((m) => {
                  const errMsg = (m as MeetingDetailModel & { errorMessage?: string }).errorMessage;
                  return (
                    <tr key={`${m.organizationId}-${m.id}`} className="hover:bg-[var(--bg-elevated)]/40">
                      <td className="py-3 pr-4">
                        <button
                          type="button"
                          onClick={() => setSelected(m)}
                          className="max-w-[260px] cursor-pointer truncate text-left font-semibold text-[var(--text-primary)] hover:text-[var(--accent)] hover:underline"
                        >
                          {m.title}
                        </button>
                        <div className="text-xs text-[var(--text-muted)]">{m.createdByName || m.source}</div>
                        {m.status === 'failed' && errMsg ? (
                          <div className="mt-1 flex items-center gap-1 text-[11px] text-red-600 dark:text-red-400">
                            <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
                            <span className="max-w-[260px] truncate" title={errMsg}>
                              {errMsg}
                            </span>
                          </div>
                        ) : null}
                      </td>
                      <td className="py-3 pr-4 max-w-[180px] truncate text-[var(--text-primary)]">
                        {m.organizationName || m.organizationId}
                      </td>
                      <td className="py-3 pr-4 max-w-[160px] truncate text-[var(--text-muted)]">
                        {m.projectName || '—'}
                      </td>
                      <td className="py-3 pr-4">
                        {m.audioStoragePath ? (
                          <Badge tone="info">
                            <Volume2 className="h-3 w-3" /> Cloud
                          </Badge>
                        ) : (
                          <span className="text-xs text-[var(--text-muted)]">—</span>
                        )}
                      </td>
                      <td className="py-3 pr-4 font-mono text-xs text-[var(--text-muted)] tabular-nums">
                        {formatDuration(m.durationSeconds)}
                      </td>
                      <td className="py-3 pr-4">
                        <StatusDot status={m.status} />
                      </td>
                      <td className="py-3 text-xs text-[var(--text-muted)] tabular-nums">
                        {formatDate(typeof m.createdAt === 'string' ? m.createdAt : null)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <PaginationFooter
            count={filtered.length}
            label="recordings"
            hasMore={Boolean(nextCursor)}
            loadingMore={loadingMore}
            onLoadMore={() => void loadMore()}
          />
        </Panel>
      )}

      <Modal
        open={pickOrgOpen}
        onClose={() => setPickOrgOpen(false)}
        title="Choose Target Organization"
        subtitle="Select which organization this recording and transcript belong to."
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <div className="space-y-1">
            <label htmlFor={pickerId} className="text-xs font-medium text-[var(--text-muted)]">
              Organization
            </label>
            <Select id={pickerId} value={captureOrgId} onChange={(e) => setCaptureOrgId(e.target.value)}>
              {orgs.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setPickOrgOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="solid"
              disabled={!captureOrgId}
              onClick={() => {
                setPickOrgOpen(false);
                setCaptureOpen(true);
              }}
            >
              Continue to Studio
            </Button>
          </div>
        </div>
      </Modal>

      <AudioRecorderModal
        open={captureOpen}
        onClose={() => setCaptureOpen(false)}
        targetOrgId={captureOrgId}
        onCreated={() => void load()}
      />

      <MeetingStudioDrawer meeting={selected} onClose={() => setSelected(null)} onChanged={() => void load()} />
    </div>
  );
}
