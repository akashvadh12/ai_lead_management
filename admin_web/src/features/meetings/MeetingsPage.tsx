import { Mic, Plus, Volume2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

import { dataConnect } from '@/app/firebase';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Select } from '@/components/ui/input';
import { listOrgMeetings } from '@/dataconnect-generated';
import { useAuth } from '@/features/auth/useAuth';
import { useOrg } from '@/features/organizations/useOrg';
import type { MeetingLanguage } from '@/lib/ai/types';
import { formatDate, formatDuration } from '@/lib/formatters';
import { subscribeSql } from '@/lib/sqlSync';
import { AudioRecorderModal } from './AudioRecorderModal';
import { MeetingStudioDrawer, type MeetingDetailModel } from './MeetingStudioDrawer';

function parseJson<T>(raw: string | null | undefined): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function MeetingsPage() {
  const { user } = useAuth();
  const { activeOrgId, can } = useOrg();
  const [searchParams, setSearchParams] = useSearchParams();

  const [meetings, setMeetings] = useState<MeetingDetailModel[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selected, setSelected] = useState<MeetingDetailModel | null>(null);
  const [captureOpen, setCaptureOpen] = useState(() => searchParams.get('capture') === '1');

  const canViewAll = can('meetings.view') && can('projects.view');

  const load = useCallback(async () => {
    if (!activeOrgId || !user) return;
    try {
      const res = await listOrgMeetings(dataConnect, { organizationId: activeOrgId });
      const next: MeetingDetailModel[] = res.data.meetings
        .filter((m) => canViewAll || m.createdBy === user.uid)
        .map((m) => ({
          id: m.id,
          organizationId: m.organizationId,
          title: m.title,
          status: m.status,
          source: m.source,
          language: (m.language as MeetingLanguage) ?? 'auto',
          durationSeconds: m.durationSeconds,
          leadId: m.leadId ?? null,
          leadName: m.leadName,
          projectId: m.projectId ?? null,
          projectName: m.projectName,
          analysisId: m.analysisId ?? null,
          summary: m.summary,
          errorMessage: m.errorMessage,
          provider: m.provider,
          transcriptionModel: m.transcriptionModel ?? null,
          analysisModel: m.analysisModel ?? null,
          audioStoragePath: m.audioStoragePath ?? null,
          audioFileName: m.audioFileName ?? null,
          audioMimeType: m.audioMimeType ?? null,
          audioBytes: m.audioBytes ?? null,
          transcript: parseJson(m.transcriptJson),
          transcripts: parseJson(m.transcriptsJson),
          analysis: parseJson(m.analysisJson),
          createdBy: m.createdBy,
          createdByName: m.createdByName,
          createdAt: m.createdAt,
        }));
      setMeetings(next);
      const urlId = searchParams.get('id');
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
    if (searchParams.has('capture')) {
      searchParams.delete('capture');
      setSearchParams(searchParams, { replace: true });
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">Meetings &amp; AI Studio</h1>
          <p className="text-sm text-[var(--text-muted)]">
            Browser recording, Firebase Storage audio sync, multi-language transcripts, and BYOK insights.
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
                      <Badge tone="info">
                        <Volume2 className="h-3 w-3" /> Cloud
                      </Badge>
                    ) : (
                      <span className="text-xs text-[var(--text-muted)]">—</span>
                    )}
                  </td>
                  <td className="py-3 pr-4 font-mono text-xs text-[var(--text-muted)]">
                    {formatDuration(m.durationSeconds)}
                  </td>
                  <td className="py-3 pr-4">
                    <Badge
                      tone={
                        m.status === 'completed'
                          ? 'success'
                          : m.status === 'failed'
                            ? 'danger'
                            : m.status === 'processing'
                              ? 'warning'
                              : 'brand'
                      }
                    >
                      {m.status}
                    </Badge>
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
      <MeetingStudioDrawer
        meeting={selected}
        onClose={() => {
          setSelected(null);
          if (searchParams.has('id')) {
            searchParams.delete('id');
            setSearchParams(searchParams, { replace: true });
          }
        }}
      />
    </div>
  );
}
