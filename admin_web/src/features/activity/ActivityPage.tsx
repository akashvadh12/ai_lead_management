'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';

import { RotateCcw } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Select } from '@/components/ui/input';
import { useOrg } from '@/features/organizations/useOrg';
import { apiGet } from '@/lib/api/client';
import { formatDate } from '@/lib/formatters';
import { subscribeSql } from '@/lib/sqlSync';

interface ActivityRow {
  id: string;
  action: string;
  actorName: string;
  entityType: string;
  summary: string;
  createdAt?: string | null;
}

export function ActivityPage() {
  const { activeOrgId } = useOrg();
  const [logs, setLogs] = useState<ActivityRow[]>([]);
  const [search, setSearch] = useState('');
  const [entityFilter, setEntityFilter] = useState('all');

  const load = useCallback(async () => {
    if (!activeOrgId) {
      setLogs([]);
      return;
    }
    try {
      const res = await apiGet<{ items: ActivityRow[] }>(
        `/organizations/${activeOrgId}/activity?limit=100`,
      );
      setLogs(
        (res.items ?? []).map((a) => ({
          id: a.id,
          action: a.action,
          actorName: a.actorName || 'System',
          entityType: a.entityType || 'organization',
          summary: a.summary,
          createdAt: a.createdAt,
        })),
      );
    } catch {
      setLogs([]);
    }
  }, [activeOrgId]);

  useEffect(() => {
    void load();
    return subscribeSql('activity', () => void load());
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((log) => {
      if (entityFilter !== 'all' && log.entityType !== entityFilter) return false;
      if (!q) return true;
      return (
        log.summary.toLowerCase().includes(q) ||
        log.actorName.toLowerCase().includes(q) ||
        log.action.toLowerCase().includes(q)
      );
    });
  }, [logs, search, entityFilter]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-[var(--text-primary)]">Activity Log</h1>
        <p className="text-sm text-[var(--text-muted)]">
          Server-recorded audit trail of leads, projects, team, and organization events.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="w-full sm:w-72">
          <Input
            placeholder="Search actor, summary, action…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Select className="w-44" value={entityFilter} onChange={(e) => setEntityFilter(e.target.value)}>
          <option value="all">All entity types</option>
          <option value="organization">Organization</option>
          <option value="member">Member</option>
          <option value="invitation">Invitation</option>
          <option value="lead">Lead</option>
          <option value="project">Project</option>
        </Select>
        {(search || entityFilter !== 'all') && (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setSearch('');
              setEntityFilter('all');
            }}
          >
            <RotateCcw className="h-3.5 w-3.5" /> Clear filters
          </Button>
        )}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Recent Events ({filtered.length})</CardTitle>
        </CardHeader>
        <CardContent className="divide-y divide-[var(--border-subtle)]">
          {filtered.map((log) => (
            <div key={log.id} className="flex items-start justify-between gap-4 py-3 text-sm">
              <div className="min-w-0">
                <div className="font-medium text-[var(--text-primary)]">{log.summary || log.action}</div>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
                  <span>{log.actorName}</span>
                  <Badge tone="neutral">{log.entityType}</Badge>
                  <span className="font-mono text-[11px]">{log.action}</span>
                </div>
              </div>
              <div className="shrink-0 text-xs text-[var(--text-muted)]">{formatDate(log.createdAt)}</div>
            </div>
          ))}
          {filtered.length === 0 && (
            <p className="py-8 text-center text-sm text-[var(--text-muted)]">No matching activity events.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
