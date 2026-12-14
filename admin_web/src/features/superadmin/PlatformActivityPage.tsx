'use client';

import { Activity, Download, RefreshCw, RotateCcw } from 'lucide-react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';

import { EmptyState, PageHeading, Panel, PanelTitle } from '@/components/briefly/ui';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { apiGet, apiRequest } from '@/lib/api/client';
import { formatDate } from '@/lib/formatters';
import { cn } from '@/lib/utils';
import { ErrorBanner, PaginationFooter, TableSkeleton } from './SuperadminShared';

interface PlatformActivityItem {
  id: string;
  organizationId: string;
  organizationName: string;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  actorUid: string;
  actorName: string;
  createdAt: string;
}

interface OrgOption {
  id: string;
  name: string;
}

const ACTION_FILTERS = [
  { value: '', label: 'All actions' },
  { value: 'organization.', label: 'Organization lifecycle' },
  { value: 'superadmin.', label: 'Superadmin privileges' },
  { value: 'user.', label: 'User accounts' },
  { value: 'member.', label: 'Org memberships' },
  { value: 'role.', label: 'Role permissions' },
  { value: 'inspection.', label: 'Workspace inspections' },
  { value: 'meeting.', label: 'Recordings & AI' },
];

function downloadFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function PlatformActivityPage() {
  const { toast } = useToast();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [items, setItems] = useState<PlatformActivityItem[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [orgs, setOrgs] = useState<OrgOption[]>([]);
  const [orgFilter, setOrgFilter] = useState(() => searchParams.get('org') ?? '');
  const [actionFilter, setActionFilter] = useState(() => searchParams.get('action') ?? '');
  const [searchInput, setSearchInput] = useState(() => searchParams.get('q') ?? '');
  const [debouncedSearch, setDebouncedSearch] = useState(() => searchParams.get('q') ?? '');
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);

  // Debounce search input 280ms
  useEffect(() => {
    const id = window.setTimeout(() => setDebouncedSearch(searchInput.trim()), 280);
    return () => window.clearTimeout(id);
  }, [searchInput]);

  // Sync filters to URL
  useEffect(() => {
    const params = new URLSearchParams();
    if (debouncedSearch) params.set('q', debouncedSearch);
    if (orgFilter) params.set('org', orgFilter);
    if (actionFilter) params.set('action', actionFilter);
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }, [debouncedSearch, orgFilter, actionFilter, pathname, router]);

  // One-time bootstrap fetch for org dropdown
  useEffect(() => {
    void apiGet<{ items: OrgOption[] }>('/superadmin/organizations?limit=200')
      .then((res) => setOrgs(res.items ?? []))
      .catch(() => undefined);
  }, []);

  const buildUrl = useCallback(
    (cursor?: string | null) => {
      const qs = new URLSearchParams({ limit: '75' });
      if (orgFilter) qs.set('organizationId', orgFilter);
      if (actionFilter) qs.set('action', actionFilter);
      if (debouncedSearch) qs.set('search', debouncedSearch);
      if (cursor) qs.set('cursor', cursor);
      return `/superadmin/activity?${qs.toString()}`;
    },
    [orgFilter, actionFilter, debouncedSearch],
  );

  const load = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ items: PlatformActivityItem[] }>(buildUrl(), {
        signal: controller.signal,
      });
      setItems(res.data.items ?? []);
      setNextCursor(res.meta.nextCursor ?? null);
    } catch (err) {
      if ((err as Error).name === 'AbortError') return;
      setError(err instanceof Error ? err.message : 'Failed to load platform audit log');
    } finally {
      if (abortRef.current === controller) setLoading(false);
    }
  }, [buildUrl]);

  const loadMore = useCallback(async () => {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const res = await apiRequest<{ items: PlatformActivityItem[] }>(buildUrl(nextCursor));
      setItems((prev) => {
        const seen = new Set(prev.map((i) => i.id));
        const extra = (res.data.items ?? []).filter((i) => !seen.has(i.id));
        return [...prev, ...extra];
      });
      setNextCursor(res.meta.nextCursor ?? null);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to load more events', 'error');
    } finally {
      setLoadingMore(false);
    }
  }, [nextCursor, loadingMore, buildUrl, toast]);

  useEffect(() => {
    void load();
    return () => abortRef.current?.abort();
  }, [load]);

  function exportCsv() {
    const header = ['Timestamp', 'Organization', 'Action', 'Entity Type', 'Entity ID', 'Actor', 'Summary'];
    const esc = (v: string) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = items.map((i) =>
      [i.createdAt, i.organizationName, i.action, i.entityType, i.entityId, i.actorName, i.summary]
        .map(esc)
        .join(','),
    );
    downloadFile(
      `briefly-audit-log-${new Date().toISOString().slice(0, 10)}.csv`,
      [header.join(','), ...rows].join('\n'),
      'text/csv;charset=utf-8',
    );
    toast(`Exported ${items.length} audit events to CSV`, 'success');
  }

  function exportJson() {
    downloadFile(
      `briefly-audit-log-${new Date().toISOString().slice(0, 10)}.json`,
      JSON.stringify(items, null, 2),
      'application/json;charset=utf-8',
    );
    toast(`Exported ${items.length} audit events to JSON`, 'success');
  }

  const hasFilters = Boolean(searchInput.trim() || orgFilter || actionFilter);

  return (
    <div className="space-y-5">
      <PageHeading
        title="Audit Activity"
        subtitle="Cross-organization audit trail of superadmin mutations, role edits, inspections, and workspace events."
        actions={
          <>
            <Button size="sm" variant="outline" disabled={items.length === 0} onClick={exportCsv}>
              <Download className="h-3.5 w-3.5" />
              CSV
            </Button>
            <Button size="sm" variant="outline" disabled={items.length === 0} onClick={exportJson}>
              <Download className="h-3.5 w-3.5" />
              JSON
            </Button>
            <Button size="sm" variant="outline" onClick={() => void load()} disabled={loading}>
              <RefreshCw className={cn('h-3.5 w-3.5', loading && 'animate-spin')} />
              Refresh
            </Button>
          </>
        }
      />

      {error ? (
        <ErrorBanner title="Failed to load audit trail" message={error} onRetry={() => void load()} />
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
        <div className="w-full sm:w-72">
          <Input
            placeholder="Search summary, actor, or action…"
            aria-label="Search platform audit log"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
        </div>
        <div className="w-full sm:w-56">
          <Select
            aria-label="Filter by organization"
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
        </div>
        <div className="w-full sm:w-48">
          <Select
            aria-label="Filter by action type"
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
          >
            {ACTION_FILTERS.map((f) => (
              <option key={f.value} value={f.value}>
                {f.label}
              </option>
            ))}
          </Select>
        </div>
        {hasFilters && (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setSearchInput('');
              setDebouncedSearch('');
              setOrgFilter('');
              setActionFilter('');
            }}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Clear filters
          </Button>
        )}
      </div>

      {loading && items.length === 0 ? (
        <TableSkeleton rows={7} cols={3} />
      ) : !error && items.length === 0 ? (
        <EmptyState
          title={hasFilters ? 'No audit events match your filters' : 'No audit events recorded yet'}
          body={
            hasFilters
              ? 'Try widening your organization, action, or search filters.'
              : 'Platform actions, role updates, and workspace inspections will appear here automatically.'
          }
          action={
            hasFilters ? (
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setSearchInput('');
                  setDebouncedSearch('');
                  setOrgFilter('');
                  setActionFilter('');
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
              <span className="text-xs font-medium text-[var(--text-muted)] tabular-nums">
                {items.length} shown{nextCursor ? ' · more available' : ''}
              </span>
            }
          >
            <span className="inline-flex items-center gap-2">
              <Activity className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
              Recent Events
            </span>
          </PanelTitle>

          <div className="divide-y divide-[var(--border-subtle)]">
            {items.map((item) => (
              <div key={item.id} className="flex flex-wrap items-start justify-between gap-3 py-3 text-sm">
                <div className="min-w-0 space-y-1">
                  <div className="font-medium text-[var(--text-primary)]">{item.summary || item.action}</div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
                    <button
                      type="button"
                      onClick={() => setOrgFilter(item.organizationId)}
                      title="Filter audit log to this organization"
                      className="cursor-pointer"
                    >
                      <Badge tone="brand">{item.organizationName}</Badge>
                    </button>
                    <Badge
                      tone={
                        item.action.includes('suspended') || item.action.includes('revoked') || item.action.includes('disabled')
                          ? 'danger'
                          : item.action.includes('inspection')
                            ? 'warning'
                            : 'neutral'
                      }
                    >
                      {item.action}
                    </Badge>
                    <span>by {item.actorName}</span>
                    {item.entityType ? (
                      <span className="font-mono text-[11px] opacity-75">
                        {item.entityType}
                        {item.entityId ? `:${item.entityId.slice(0, 8)}` : ''}
                      </span>
                    ) : null}
                  </div>
                </div>
                <div className="shrink-0 text-xs text-[var(--text-muted)] tabular-nums">
                  {formatDate(item.createdAt)}
                </div>
              </div>
            ))}
          </div>

          <PaginationFooter
            count={items.length}
            label="events"
            hasMore={Boolean(nextCursor)}
            loadingMore={loadingMore}
            onLoadMore={() => void loadMore()}
          />
        </Panel>
      )}
    </div>
  );
}
