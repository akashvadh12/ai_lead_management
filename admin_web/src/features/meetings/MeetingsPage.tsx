'use client';

import { Mic, Plus, Volume2, Wand2 } from 'lucide-react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { StatusDot } from '@/components/briefly/ui';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Select } from '@/components/ui/input';
import { Drawer } from '@/components/ui/modal';
import { SessionPanel } from '@/features/briefly/SessionPanel';
import type { SessionRecord } from '@/lib/briefly/api';
import { useAuth } from '@/features/auth/useAuth';
import { useOrg } from '@/features/organizations/useOrg';
import { apiGet } from '@/lib/api/client';
import { formatDate, formatDuration } from '@/lib/formatters';
import { subscribeSql } from '@/lib/sqlSync';
import { AudioRecorderModal } from './AudioRecorderModal';
import { MeetingStudioDrawer, type MeetingDetailModel } from './MeetingStudioDrawer';

export function MeetingsPage() {
  const { user } = useAuth();
  const { activeOrgId, can } = useOrg();
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname() || '/meetings';

  const [meetings, setMeetings] = useState<MeetingDetailModel[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selected, setSelected] = useState<MeetingDetailModel | null>(null);
  const [studio, setStudio] = useState<MeetingDetailModel | null>(null);
  const [captureOpen, setCaptureOpen] = useState(() => searchParams?.get('capture') === '1');

  const canViewAll = can('meetings.view') && can('projects.view');

  const load = useCallback(async () => {
    if (!activeOrgId || !user) return;
    try {
      const res = await apiGet<{ items: MeetingDetailModel[] }>(
        `/organizations/${activeOrgId}/meetings?limit=200`,
      );
      const next = (res.items ?? []).filter((m) => canViewAll || m.createdBy === user.uid);
      setMeetings(next);
      const urlId = searchParams?.get('id') ?? searchParams?.get('session');
      setSelected((prev) => {
        const targetId = prev?.id ?? urlId;
        return targetId ? (next.find((m) => m.id === targetId) ?? null) : null;
      });
    } catch {}
  }, [activeOrgId, user, canViewAll, searchParams]);

  useEffect(() => {
    void load();
    return subscribeSql('meetings', () => void load());
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return meetings.filter((m) => {
      if (statusFilter !== 'all' && m.status !== statusFilter) return false;
      if (!q) return true;
      return (
        m.title.toLowerCase().includes(q) ||
        (m.projectName ?? '').toLowerCase().includes(q) ||
        (m.createdByName ?? '').toLowerCase().includes(q)
      );
    });
  }, [meetings, search, statusFilter]);

  function closeModal() {
    setCaptureOpen(false);
    if (searchParams?.get('capture')) {
      router.replace(pathname);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[34px] leading-tight font-medium tracking-tight text-[var(--text-primary)]">Sessions</h1>
          <p className="text-sm text-[var(--text-muted)]">
            Every recorded meeting: play audio, generate transcripts and analyses, and send them to the team.
          </p>
        </div>
        {can('meetings.record') && (
          <Button size="sm" onClick={() => setCaptureOpen(true)}>
            <Plus className="h-3.5 w-3.5" />
            Record / Upload / Paste
          </Button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="w-full sm:w-72">
          <Input
            placeholder="Search meeting, project, author…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Select className="w-40" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="all">All statuses</option>
          <option value="recorded">Audio only</option>
          <option value="processing">Processing</option>
          <option value="completed">Completed</option>
          <option value="failed">Failed</option>
        </Select>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Mic className="h-4 w-4 text-brand" />
            Meetings ({filtered.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[var(--border-subtle)] text-xs uppercase text-[var(--text-muted)]">
              <tr>
                <th className="py-2 pr-4">Title</th>
                <th className="py-2 pr-4">Project</th>
                <th className="py-2 pr-4">Source</th>
                <th className="py-2 pr-4">Audio</th>
                <th className="py-2 pr-4">Duration</th>
                <th className="py-2 pr-4">Status</th>
                <th className="py-2">Recorded</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {filtered.map((m) => (
                <tr
                  key={m.id}
                  onClick={() => setSelected(m)}
                  className="cursor-pointer transition-colors hover:bg-[var(--bg-elevated)]/50"
                >
                  <td className="py-3 pr-4 font-semibold text-[var(--text-primary)]">{m.title}</td>
                  <td className="py-3 pr-4 text-[var(--text-muted)]">{m.projectName || '—'}</td>
                  <td className="py-3 pr-4 text-[var(--text-muted)]">{m.source}</td>
                  <td className="py-3 pr-4">
                    {m.audioStoragePath ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-0.5 text-xs text-blue-700 dark:bg-blue-950/40 dark:text-blue-300">
                        <Volume2 className="h-3 w-3" /> Cloud
                      </span>
                    ) : (
                      <span className="text-xs text-[var(--text-muted)]">—</span>
                    )}
                  </td>
                  <td className="py-3 pr-4 font-mono text-xs text-[var(--text-muted)]">
                    {formatDuration(m.durationSeconds)}
                  </td>
                  <td className="py-3 pr-4">
                    <StatusDot status={m.status} />
                  </td>
                  <td className="py-3 text-xs text-[var(--text-muted)]">{formatDate(m.createdAt)}</td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-[var(--text-muted)]">
                    No meetings recorded yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <AudioRecorderModal open={captureOpen} onClose={closeModal} />
      <Drawer
        open={Boolean(selected)}
        onClose={() => {
          setSelected(null);
          if (searchParams?.get('id') || searchParams?.get('session')) {
            router.replace(pathname);
          }
        }}
        title={selected?.projectName ? `Session · ${selected.projectName}` : 'Session'}
        widthClass="max-w-3xl"
        headerActions={
          selected ? (
            <Button size="sm" variant="outline" onClick={() => setStudio(selected)}>
              <Wand2 className="h-3.5 w-3.5" /> Studio
            </Button>
          ) : null
        }
      >
        {selected && activeOrgId && (
          <SessionPanel
            key={selected.id}
            orgId={activeOrgId}
            session={selected as unknown as SessionRecord}
            teamUids={[]}
            onChanged={(next) => {
              const model = next as unknown as MeetingDetailModel;
              setMeetings((ms) => ms.map((m) => (m.id === model.id ? model : m)));
              setSelected(model);
            }}
          />
        )}
      </Drawer>
      <MeetingStudioDrawer meeting={studio} onClose={() => setStudio(null)} onChanged={() => void load()} />
    </div>
  );
}
