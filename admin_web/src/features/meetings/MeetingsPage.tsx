'use client';

import { FolderInput, Mic, Plus, RotateCcw, Volume2 } from 'lucide-react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { StatusDot } from '@/components/briefly/ui';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Select } from '@/components/ui/input';
import { Drawer } from '@/components/ui/modal';
import { PageLoader } from '@/components/ui/page-loader';
import { useAuth } from '@/features/auth/useAuth';
import { MoveSessionDialog } from '@/features/briefly/MoveSessionDialog';
import { SessionPanel } from '@/features/briefly/SessionPanel';
import { useOrg } from '@/features/organizations/useOrg';
import { apiGet } from '@/lib/api/client';
import type { SessionRecord } from '@/lib/briefly/api';
import { formatDate, formatDuration } from '@/lib/formatters';
import { subscribeSql } from '@/lib/sqlSync';
import { AudioRecorderModal } from './AudioRecorderModal';
import type { MeetingDetailModel } from './MeetingStudioDrawer';

export function MeetingsPage() {
  const { user } = useAuth();
  const { activeOrgId, can } = useOrg();
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname() || '/meetings';

  const [meetings, setMeetings] = useState<MeetingDetailModel[]>([]);
  const [loading, setLoading] = useState(true);
  const [projectTeams, setProjectTeams] = useState<Record<string, string[]>>({});
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selected, setSelected] = useState<MeetingDetailModel | null>(null);
  const [moving, setMoving] = useState<MeetingDetailModel | null>(null);
  const [captureOpen, setCaptureOpen] = useState(() => searchParams?.get('capture') === '1');

  const canViewAll = can('meetings.view') && can('projects.view');
  const canMoveAny = can('meetings.record');

  const load = useCallback(async () => {
    if (!activeOrgId || !user) {
      setMeetings([]);
      setSelected(null);
      setLoading(false);
      return;
    }
    setLoading(true);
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
    } catch {
      setMeetings([]);
      setSelected(null);
    } finally {
      setLoading(false);
    }
  }, [activeOrgId, user, canViewAll, searchParams]);

  useEffect(() => {
    setMeetings([]);
    setSelected(null);
    setProjectTeams({});
    if (!activeOrgId || !user) return;
    apiGet<{ items: Array<{ id: string; assignedTeam?: string[] }> }>(
      `/organizations/${activeOrgId}/projects?limit=200`,
    )
      .then((res) => {
        const map: Record<string, string[]> = {};
        for (const p of res.items ?? []) {
          map[p.id] = p.assignedTeam ?? [];
        }
        setProjectTeams(map);
      })
      .catch(() => setProjectTeams({}));
  }, [activeOrgId, user]);

  useEffect(() => {
    void load();
    return subscribeSql('meetings', () => void load());
  }, [load]);

  const selectedTeamUids = useMemo(
    () => (selected?.projectId ? (projectTeams[selected.projectId] ?? []) : []),
    [selected?.projectId, projectTeams],
  );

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

  const hasFilters = Boolean(search.trim()) || statusFilter !== 'all';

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
          <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">Sessions</h1>
          <p className="text-sm text-[var(--text-muted)]">
            Recorded meetings: play audio, generate multi-language transcripts and analyses, export reports, and share.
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
            placeholder="Search session, project, author…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Select className="w-44" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="all">All statuses</option>
          <option value="recorded">Audio only</option>
          <option value="transcribed">Transcribed</option>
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
              setStatusFilter('all');
            }}
          >
            <RotateCcw className="h-3.5 w-3.5" /> Clear filters
          </Button>
        )}
      </div>

      {loading && meetings.length === 0 ? (
        <PageLoader sublabel="Loading recorded sessions and transcripts" />
      ) : (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Mic className="h-4 w-4 text-[#2563eb]" />
            Sessions ({filtered.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[var(--border-subtle)] text-xs text-[var(--text-muted)] uppercase">
              <tr>
                <th className="py-2 pr-4">Title</th>
                <th className="py-2 pr-4">Project</th>
                <th className="py-2 pr-4">Source</th>
                <th className="py-2 pr-4">Audio</th>
                <th className="py-2 pr-4">Duration</th>
                <th className="py-2 pr-4">Status</th>
                <th className="py-2 pr-4">Recorded</th>
                <th className="w-10 py-2" aria-label="Actions" />
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {filtered.map((m) => (
                <tr
                  key={m.id}
                  onClick={() => setSelected(m)}
                  className="cursor-pointer transition-colors hover:bg-[var(--bg-elevated)]/50"
                >
                  <td className="py-3 pr-4">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelected(m);
                      }}
                      className="cursor-pointer text-left font-semibold text-[var(--text-primary)] hover:text-[#2563eb] hover:underline"
                    >
                      {m.title}
                    </button>
                  </td>
                  <td className="py-3 pr-4 text-[var(--text-muted)]">{m.projectName || '—'}</td>
                  <td className="py-3 pr-4 capitalize text-[var(--text-muted)]">{m.source}</td>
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
                  <td className="py-3 pr-4 text-xs text-[var(--text-muted)]">{formatDate(m.createdAt)}</td>
                  <td className="py-3 text-right">
                    {(canMoveAny || m.createdBy === user?.uid) && (
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label={'Move ' + m.title + ' to project'}
                        title="Move to project"
                        onClick={(e) => {
                          e.stopPropagation();
                          setMoving(m);
                        }}
                      >
                        <FolderInput className="h-4 w-4" />
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-[var(--text-muted)]">
                    {hasFilters ? 'No sessions match your current filters.' : 'No sessions recorded yet.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>
      )}

      <AudioRecorderModal open={captureOpen} onClose={closeModal} />
      {moving && activeOrgId && (
        <MoveSessionDialog
          open
          onClose={() => setMoving(null)}
          orgId={activeOrgId}
          session={moving as unknown as SessionRecord}
          onMoved={(next) => {
            const model = next as unknown as MeetingDetailModel;
            setMeetings((ms) => ms.map((m) => (m.id === model.id ? model : m)));
            setSelected((prev) => (prev?.id === model.id ? model : prev));
          }}
        />
      )}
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
      >
        {selected && activeOrgId && (
          <SessionPanel
            key={selected.id}
            orgId={activeOrgId}
            session={selected as unknown as SessionRecord}
            teamUids={selectedTeamUids}
            onChanged={(next) => {
              const model = next as unknown as MeetingDetailModel;
              setMeetings((ms) => ms.map((m) => (m.id === model.id ? model : m)));
              setSelected(model);
            }}
            onDeleted={(deletedId) => {
              setMeetings((ms) => ms.filter((m) => m.id !== deletedId));
              setSelected(null);
            }}
          />
        )}
      </Drawer>
    </div>
  );
}
