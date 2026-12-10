'use client';

import { AudioLines, Plus, RefreshCw, RotateCcw, Volume2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Select } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { PageLoader } from '@/components/ui/page-loader';
import { useToast } from '@/components/ui/toast';
import { AudioRecorderModal } from '@/features/meetings/AudioRecorderModal';
import { MeetingStudioDrawer, type MeetingDetailModel } from '@/features/meetings/MeetingStudioDrawer';
import { apiGet } from '@/lib/api/client';
import { formatDuration } from '@/lib/formatters';

interface OrgChoice {
  id: string;
  name: string;
}

export function PlatformRecordingsPage() {
  const { toast } = useToast();

  const [meetings, setMeetings] = useState<MeetingDetailModel[]>([]);
  const [orgs, setOrgs] = useState<OrgChoice[]>([]);
  const [orgFilter, setOrgFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [selected, setSelected] = useState<MeetingDetailModel | null>(null);
  const [pickOrgOpen, setPickOrgOpen] = useState(false);
  const [captureOrgId, setCaptureOrgId] = useState('');
  const [captureOpen, setCaptureOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ limit: '200' });
      if (orgFilter) qs.set('organizationId', orgFilter);
      if (statusFilter) qs.set('status', statusFilter);

      const [mRes, oRes] = await Promise.all([
        apiGet<{ items: MeetingDetailModel[] }>(`/superadmin/meetings?${qs.toString()}`),
        apiGet<{ items: OrgChoice[] }>('/superadmin/organizations?limit=200'),
      ]);
      const items = mRes.items ?? [];
      const orgItems = oRes.items ?? [];
      setMeetings(items);
      setOrgs(orgItems);
      if (orgItems[0]) {
        setCaptureOrgId((prev) => prev || orgItems[0].id);
      }
      setSelected((prev) => (prev ? (items.find((m) => m.id === prev.id) ?? null) : null));
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to load recordings', 'error');
    } finally {
      setLoading(false);
    }
  }, [orgFilter, statusFilter, toast]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return meetings;
    return meetings.filter(
      (m) =>
        m.title.toLowerCase().includes(q) ||
        (m.organizationName ?? '').toLowerCase().includes(q) ||
        (m.projectName ?? '').toLowerCase().includes(q) ||
        (m.createdByName ?? '').toLowerCase().includes(q),
    );
  }, [meetings, search]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">
            All Recordings &amp; AI Transcriptions
          </h1>
          <p className="text-sm text-[var(--text-muted)]">
            Recordings from every organization, with cloud audio playback and on-demand transcription and analysis.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" onClick={() => void load()} disabled={loading}>
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          {orgs.length > 0 && (
            <Button size="sm" onClick={() => setPickOrgOpen(true)}>
              <Plus className="h-3.5 w-3.5" />
              Record / Transcribe for Org
            </Button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="w-full sm:w-72">
          <Input
            placeholder="Search title, org, project, author…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Select className="w-52" value={orgFilter} onChange={(e) => setOrgFilter(e.target.value)}>
          <option value="">All organizations</option>
          {orgs.map((o) => (
            <option key={o.id} value={o.id}>
              {o.name}
            </option>
          ))}
        </Select>
        <Select className="w-40" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="">All statuses</option>
          <option value="recorded">Audio only</option>
          <option value="processing">Processing</option>
          <option value="completed">Completed</option>
          <option value="failed">Failed</option>
        </Select>
        {(search || orgFilter || statusFilter) && (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setSearch('');
              setOrgFilter('');
              setStatusFilter('');
            }}
          >
            <RotateCcw className="h-3.5 w-3.5" /> Clear filters
          </Button>
        )}
      </div>

      {loading && meetings.length === 0 ? (
        <PageLoader sublabel="Loading platform recordings and transcripts" />
      ) : (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AudioLines className="h-4 w-4 text-brand" />
            Platform Meetings ({filtered.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[var(--border-subtle)] text-xs uppercase text-[var(--text-muted)]">
              <tr>
                <th className="py-2 pr-4">Meeting</th>
                <th className="py-2 pr-4">Organization</th>
                <th className="py-2 pr-4">Project</th>
                <th className="py-2 pr-4">Audio</th>
                <th className="py-2 pr-4">Duration</th>
                <th className="py-2 pr-4">Status</th>
                <th className="py-2">Created</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {filtered.map((m) => (
                <tr
                  key={`${m.organizationId}-${m.id}`}
                  onClick={() => setSelected(m)}
                  className="cursor-pointer hover:bg-[var(--bg-elevated)]/50"
                >
                  <td className="py-3 pr-4">
                    <button
                      type="button"
                      onClick={() => setSelected(m)}
                      className="cursor-pointer text-left font-semibold text-[var(--text-primary)] hover:text-[#2563eb] hover:underline"
                    >
                      {m.title}
                    </button>
                    <div className="text-xs text-[var(--text-muted)]">{m.createdByName || m.source}</div>
                  </td>
                  <td className="py-3 pr-4 text-[var(--text-primary)]">{m.organizationName || m.organizationId}</td>
                  <td className="py-3 pr-4 text-[var(--text-muted)]">{m.projectName || '—'}</td>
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
                    <Badge tone={m.status === 'completed' ? 'success' : m.status === 'failed' ? 'danger' : 'brand'}>
                      {m.status}
                    </Badge>
                  </td>
                  <td className="py-3 text-xs text-[var(--text-muted)]">
                    {typeof m.createdAt === 'string' ? new Date(m.createdAt).toLocaleString() : '—'}
                  </td>
                </tr>
              ))}
              {!loading && filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-[var(--text-muted)]">
                    No recordings or meetings found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>
      )}

      <Modal
        open={pickOrgOpen}
        onClose={() => setPickOrgOpen(false)}
        title="Choose Target Organization"
        subtitle="Select which organization this recording and transcript belong to."
      >
        <div className="space-y-4">
          <Select value={captureOrgId} onChange={(e) => setCaptureOrgId(e.target.value)}>
            {orgs.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </Select>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setPickOrgOpen(false)}>
              Cancel
            </Button>
            <Button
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
