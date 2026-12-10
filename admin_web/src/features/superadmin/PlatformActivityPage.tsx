'use client';

import { Activity, RefreshCw, RotateCcw } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Select } from '@/components/ui/input';
import { PageLoader } from '@/components/ui/page-loader';
import { useToast } from '@/components/ui/toast';
import { apiGet } from '@/lib/api/client';
import { formatDate } from '@/lib/formatters';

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

export function PlatformActivityPage() {
  const { toast } = useToast();
  const [items, setItems] = useState<PlatformActivityItem[]>([]);
  const [orgs, setOrgs] = useState<OrgOption[]>([]);
  const [orgFilter, setOrgFilter] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ limit: '150' });
      if (orgFilter) qs.set('organizationId', orgFilter);
      if (search.trim()) qs.set('search', search.trim());

      const [actRes, orgRes] = await Promise.all([
        apiGet<{ items: PlatformActivityItem[] }>(`/superadmin/activity?${qs.toString()}`),
        apiGet<{ items: OrgOption[] }>('/superadmin/organizations?limit=200'),
      ]);
      setItems(actRes.items ?? []);
      setOrgs(orgRes.items ?? []);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to load platform activity', 'error');
    } finally {
      setLoading(false);
    }
  }, [orgFilter, search, toast]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Activity className="h-5 w-5 text-[#2563eb]" />
            <h1 className="text-2xl font-bold text-[var(--text-primary)]">Platform Audit Log</h1>
          </div>
          <p className="mt-0.5 text-sm text-[var(--text-muted)]">
            Live cross-organization trail of admin actions, permission edits, meetings, and workspace changes.
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={() => void load()} disabled={loading}>
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="w-full sm:w-72">
          <Input
            placeholder="Search summary, actor, or action…"
            aria-label="Search platform audit log"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="w-full sm:w-64">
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
        {(search || orgFilter) && (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setSearch('');
              setOrgFilter('');
            }}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Clear filters
          </Button>
        )}
      </div>

      {loading && items.length === 0 ? (
        <PageLoader sublabel="Loading cross-organization audit trail" />
      ) : (
      <Card>
        <CardHeader>
          <CardTitle>Recent Events ({items.length})</CardTitle>
        </CardHeader>
        <CardContent className="divide-y divide-[var(--border-subtle)]">
          {items.map((item) => (
            <div key={item.id} className="flex flex-wrap items-start justify-between gap-3 py-3 text-sm">
              <div className="min-w-0 space-y-1">
                <div className="font-medium text-[var(--text-primary)]">{item.summary || item.action}</div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
                  <Badge tone="brand">{item.organizationName}</Badge>
                  <Badge tone="neutral">{item.action}</Badge>
                  <span>by {item.actorName}</span>
                </div>
              </div>
              <div className="shrink-0 text-xs text-[var(--text-muted)]">
                {formatDate(item.createdAt)}
              </div>
            </div>
          ))}
          {!loading && items.length === 0 && (
            <p className="py-8 text-center text-sm text-[var(--text-muted)]">
              No audit events match your filters.
            </p>
          )}
        </CardContent>
      </Card>
      )}
    </div>
  );
}
