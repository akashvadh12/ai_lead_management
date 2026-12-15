'use client';

import { Copy, Download, FileDown, Loader2, Sparkles, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Select } from '@/components/ui/input';
import { Drawer } from '@/components/ui/modal';
import { useToast } from '@/components/ui/toast';
import { useAuth } from '@/features/auth/useAuth';
import { useOrg } from '@/features/organizations/useOrg';
import { analyzeTranscriptWithAi, convertTranscriptLanguageWithAi } from '@/lib/ai/client';
import {
  MEETING_LANGUAGES,
  TRANSCRIPT_LANGUAGES,
  type MeetingAnalysisData,
  type MeetingLanguage,
  type TranscriptData,
} from '@/lib/ai/types';
import { apiDelete, apiGet, apiPatch, apiPost } from '@/lib/api/client';
import { formatDate, formatDuration } from '@/lib/formatters';
import { printMeetingPdf } from '@/lib/pdf/actions';
import { DOC_LANGUAGES, type DocLanguage } from '@/lib/pdf/labels';
import { isRealtimeConnected, notifySql, subscribeSql } from '@/lib/sqlSync';
import { EditPdfButton } from '@/features/documents/EditPdfButton';
import { openMeetingPdfDocument } from '@/features/documents/openers';
import { isAsksGenerating } from '@/lib/ai/client-asks-state';
import { AnalysisDetailSections } from './AnalysisDetailSections';
import { ClientAsksSection } from './ClientAsksSection';
import { LongMeetingProgress } from './LongMeetingProgress';
import { MeetingInsightsPanel } from './MeetingInsightsPanel';
import { SpeakerChatTranscript } from './SpeakerChatTranscript';
import {
  mergeSpeakers,
  normalizeTranscriptSpeakers,
  resolveSpeakerDisplayName,
  type SpeakerMap,
  type SpeakerMapEntry,
} from '@/lib/speakers';

export interface MeetingDetailModel {
  id: string;
  organizationId: string;
  organizationName?: string;
  title: string;
  status: string;
  source: string;
  language: MeetingLanguage;
  durationSeconds: number;
  leadId?: string | null;
  leadName?: string;
  projectId?: string | null;
  projectName?: string;
  analysisId?: string | null;
  summary: string;
  errorMessage?: string;
  provider?: string;
  transcriptionModel?: string | null;
  analysisModel?: string | null;
  audioStoragePath?: string | null;
  audioFileName?: string | null;
  audioMimeType?: string | null;
  audioBytes?: number | null;
  transcript?: TranscriptData | null;
  transcripts?: Partial<Record<MeetingLanguage, TranscriptData>> | null;
  pendingLanguages?: string[];
  translationErrors?: Record<string, string>;
  analysis?: MeetingAnalysisData | null;
  createdBy: string;
  createdByName?: string;
  createdAt?: Date | { toDate(): Date } | string | null;
  updatedAt?: string | null;
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function MeetingStudioDrawer({
  meeting,
  onClose,
  onChanged,
}: {
  meeting: MeetingDetailModel | null;
  onClose: () => void;
  onChanged?: () => void;
}) {
  const { user, isSuperadmin } = useAuth();
  const { can } = useOrg();
  const { toast } = useToast();

  const [tab, setTab] = useState<'insights' | 'transcript' | 'voice'>('insights');
  const [pdfLang, setPdfLang] = useState<DocLanguage>('en');
  const [pdfBusy, setPdfBusy] = useState(false);
  const [viewLang, setViewLang] = useState<MeetingLanguage>('en');
  const [targetLang, setTargetLang] = useState<MeetingLanguage>('auto');
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [busyMsg, setBusyMsg] = useState<string | null>(null);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const audioRef = useRef<HTMLAudioElement>(null);
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const [liveOverride, setLiveOverride] = useState<{ key: string; model: MeetingDetailModel } | null>(null);
  const propKey = meeting ? `${meeting.id}:${meeting.updatedAt ?? ''}` : '';
  const activeMeeting =
    liveOverride && meeting && liveOverride.key === propKey ? liveOverride.model : meeting;

  const onChangedRef = useRef(onChanged);
  useEffect(() => {
    onChangedRef.current = onChanged;
  }, [onChanged]);

  const activePendingKey = (activeMeeting?.pendingLanguages ?? []).join(',');
  const drawerInFlight =
    Boolean(activePendingKey) ||
    isAsksGenerating(activeMeeting?.analysis?.clientAsks) ||
    activeMeeting?.status === 'transcribing' ||
    activeMeeting?.status === 'analyzing' ||
    activeMeeting?.status === 'queued' ||
    activeMeeting?.status === 'processing';

  useEffect(() => {
    if (!open || !activeMeeting?.id || !activeMeeting.organizationId) return;
    const meetingId = activeMeeting.id;
    const orgId = activeMeeting.organizationId;
    let cancelled = false;

    const refreshDrawer = async () => {
      try {
        const fresh = await apiGet<MeetingDetailModel>(
          `/organizations/${orgId}/meetings/${meetingId}`,
        );
        if (cancelled) return;
        setLiveOverride({ key: propKey, model: fresh });
        if (!fresh.pendingLanguages?.length) {
          onChangedRef.current?.();
        }
      } catch {
        // Ignore transient fetch errors.
      }
    };

    const unsubMeet = subscribeSql('meetings', () => void refreshDrawer());
    const unsubAnalysis = subscribeSql('analyses', () => void refreshDrawer());

    if (!drawerInFlight) {
      return () => {
        cancelled = true;
        unsubMeet();
        unsubAnalysis();
      };
    }

    let attempts = 0;
    const timer = window.setInterval(() => {
      if (isRealtimeConnected()) return;
      if (++attempts > 25) {
        window.clearInterval(timer);
        return;
      }
      void refreshDrawer();
    }, 10_000);

    return () => {
      cancelled = true;
      unsubMeet();
      unsubAnalysis();
      window.clearInterval(timer);
    };
  }, [open, activeMeeting?.id, activeMeeting?.organizationId, drawerInFlight, propKey]);

  useEffect(() => {
    let cancelled = false;
    setAudioUrl(null);
    if (!activeMeeting?.audioStoragePath) return;
    apiGet<{ url: string }>(
      `/organizations/${activeMeeting.organizationId}/meetings/${activeMeeting.id}/recording/download-url`,
    )
      .then((res) => {
        if (!cancelled) setAudioUrl(res.url);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [activeMeeting?.id, activeMeeting?.organizationId, activeMeeting?.audioStoragePath]);

  if (!activeMeeting) return null;

  const canEdit = isSuperadmin || activeMeeting.createdBy === user?.uid || can('projects.manage');
  const canDownload = isSuperadmin || can('recordings.download') || activeMeeting.createdBy === user?.uid;
  const availableViewLang = activeMeeting.transcripts?.[viewLang]
    ? viewLang
    : (TRANSCRIPT_LANGUAGES.find((l) => activeMeeting.transcripts?.[l]) ?? viewLang);
  const shownTranscript: TranscriptData | null =
    activeMeeting.transcripts?.[availableViewLang] ?? activeMeeting.transcript ?? null;
  const voice = activeMeeting.transcript?.voiceAnalysis ?? shownTranscript?.voiceAnalysis;
  const analysis = activeMeeting.analysis ?? null;

  function playFrom(seconds: number) {
    const el = audioRef.current;
    if (!el) return;
    el.currentTime = seconds;
    void el.play();
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  async function handleTranscribeWithAi(langs: MeetingLanguage[]) {
    if (!activeMeeting || !user) return;
    try {
      if (activeMeeting.audioStoragePath) {
        const primary = langs[0] ?? 'auto';
        const extras = langs
          .filter((l): l is 'en' | 'hi' | 'hinglish' => l !== 'auto' && l !== primary)
          .slice(0, 3);

        setBusyMsg('Transcribing primary language & generating report…');
        const next = await apiPost<MeetingDetailModel>(
          `/organizations/${activeMeeting.organizationId}/meetings/${activeMeeting.id}/transcribe`,
          {
            language: primary,
            languages: extras.length > 0 ? extras : ['en', 'hi', 'hinglish'],
            analyze: true,
          },
        );
        if (!mountedRef.current) return;
        setLiveOverride({ key: propKey, model: next });
        notifySql('meetings', 'analyses');
        if (next.status === 'transcribing' || next.status === 'analyzing') {
          toast('Long recording: processing it in parts. Results appear as each part finishes.', 'info');
          onChanged?.();
          return;
        }
        toast(
          next.pendingLanguages?.length
            ? 'Report ready! Remaining languages are generating in background.'
            : 'Transcription & analysis completed!',
          'success',
        );
        onChanged?.();
        return;
      }

      if (!activeMeeting.transcript) {
        throw new Error('No audio recording or transcript is stored for this meeting.');
      }

      const target = langs[0] ?? 'en';
      let primaryTranscript = activeMeeting.transcript;
      if (target !== 'auto' && activeMeeting.transcript.segments?.length) {
        setBusyMsg(`Converting transcript to ${target}…`);
        const convertedSegments = await convertTranscriptLanguageWithAi({
          segments: activeMeeting.transcript.segments,
          targetLanguage: target,
        });
        primaryTranscript = {
          ...activeMeeting.transcript,
          language: target,
          segments: convertedSegments,
          fullText: convertedSegments.map((s) => `[${s.start}] ${s.speaker}: ${s.text}`).join('\n'),
        };
      }

      setBusyMsg('Extracting meeting insights…');
      const nextAnalysis = await analyzeTranscriptWithAi({
        transcript: primaryTranscript,
        language: target,
        context: activeMeeting.projectName
          ? { projectName: activeMeeting.projectName, leadName: activeMeeting.leadName }
          : undefined,
      });

      const updated = await apiPatch<MeetingDetailModel>(
        `/organizations/${activeMeeting.organizationId}/meetings/${activeMeeting.id}`,
        {
          status: 'completed',
          transcript: primaryTranscript,
          ...(target !== 'auto'
            ? { transcripts: { ...(activeMeeting.transcripts ?? {}), [target]: primaryTranscript } }
            : {}),
          analysis: nextAnalysis,
          summary: (nextAnalysis.summary ?? '').slice(0, 4000),
          errorMessage: '',
        },
      );
      if (!mountedRef.current) return;
      setLiveOverride({ key: propKey, model: updated });
      notifySql('meetings', 'analyses');
      toast('Transcription & analysis saved!', 'success');
      onChanged?.();
    } catch (err) {
      if (mountedRef.current) {
        toast(err instanceof Error ? err.message : 'AI processing failed', 'error');
      }
    } finally {
      if (mountedRef.current) setBusyMsg(null);
    }
  }

  async function handleGenerateMissingLanguage(target: 'en' | 'hi' | 'hinglish') {
    if (!activeMeeting) return;
    setBusyMsg(`Queuing ${target.toUpperCase()}…`);
    try {
      const next = await apiPost<MeetingDetailModel>(
        `/organizations/${activeMeeting.organizationId}/meetings/${activeMeeting.id}/transcribe`,
        { languages: [target], onlyMissing: true },
      );
      if (!mountedRef.current) return;
      setLiveOverride({ key: propKey, model: next });
      toast(`Generating ${target.toUpperCase()} in background…`, 'info');
    } catch (err) {
      if (mountedRef.current) {
        toast(err instanceof Error ? err.message : 'Could not translate language', 'error');
      }
    } finally {
      if (mountedRef.current) setBusyMsg(null);
    }
  }

  async function handleManageSpeakers() {
    if (!activeMeeting || !shownTranscript?.segments?.length) return;
    const base = normalizeTranscriptSpeakers({
      segments: shownTranscript.segments,
      speakers: shownTranscript.speakers,
      speakerMap: (shownTranscript.speakerMap ?? {}) as SpeakerMap,
    });
    const lines = base.speakers
      .map((id) => `${id}: ${resolveSpeakerDisplayName(base.speakerMap, id)}`)
      .join('\n');
    const speakerId = window.prompt(`Speaker id to assign (spk_1, spk_2, …)\n\n${lines}`);
    if (!speakerId || !base.speakerMap[speakerId]) return;
    const action = window.prompt('Type: me | custom | merge', 'me');
    if (!action) return;
    let nextMap = { ...base.speakerMap };
    let nextSegments = base.segments;
    let nextSpeakers = base.speakers;
    if (action === 'me' && user?.uid) {
      nextMap[speakerId] = {
        label: nextMap[speakerId]?.label ?? speakerId,
        displayName: user.displayName || user.email || 'Me',
        type: 'user',
        refId: user.uid,
      };
    } else if (action === 'merge') {
      const target = window.prompt('Merge into speaker id');
      if (!target || !nextMap[target]) return;
      const merged = mergeSpeakers(nextMap, nextSegments, speakerId, target);
      nextMap = merged.speakerMap;
      nextSegments = merged.segments;
      nextSpeakers = Array.from(new Set(nextSegments.map((s) => s.speaker).filter(Boolean)));
    } else if (action === 'custom') {
      const name = window.prompt('Display name');
      if (!name?.trim()) return;
      nextMap[speakerId] = {
        label: nextMap[speakerId]?.label ?? speakerId,
        displayName: name.trim(),
        type: 'custom',
        refId: null,
      };
    } else {
      return;
    }
    const nextTx: TranscriptData = {
      ...shownTranscript,
      speakers: nextSpeakers,
      segments: nextSegments as TranscriptData['segments'],
      speakerMap: nextMap as TranscriptData['speakerMap'],
      fullText: nextSegments
        .map((s) => `[${(s as { start?: string }).start ?? ''}] ${resolveSpeakerDisplayName(nextMap, s.speaker)}: ${(s as { text?: string }).text ?? ''}`)
        .join('\n'),
    };
    const transcripts = { ...(activeMeeting.transcripts ?? {}) };
    for (const key of Object.keys(transcripts)) {
      const row = transcripts[key as keyof typeof transcripts];
      if (row && typeof row === 'object') {
        transcripts[key as keyof typeof transcripts] = {
          ...row,
          speakerMap: nextMap as TranscriptData['speakerMap'],
        };
      }
    }
    if (availableViewLang && availableViewLang !== 'auto') {
      transcripts[availableViewLang] = nextTx;
    }
    setBusyMsg('Saving speakers…');
    try {
      const updated = await apiPatch<MeetingDetailModel>(
        `/organizations/${activeMeeting.organizationId}/meetings/${activeMeeting.id}`,
        {
          transcript: nextTx,
          transcripts,
        },
      );
      if (!mountedRef.current) return;
      setLiveOverride({ key: propKey, model: updated });
      notifySql('meetings');
      toast('Speakers updated', 'success');
      onChanged?.();
    } catch (err) {
      if (mountedRef.current) toast(err instanceof Error ? err.message : 'Save failed', 'error');
    } finally {
      if (mountedRef.current) setBusyMsg(null);
    }
  }

  async function handleDeleteConfirmed() {
    if (!activeMeeting) return;
    setDeleting(true);
    try {
      await apiDelete(`/organizations/${activeMeeting.organizationId}/meetings/${activeMeeting.id}`);
      notifySql('meetings');
      toast('Session deleted', 'success');
      setConfirmDeleteOpen(false);
      onChanged?.();
      onClose();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Delete failed', 'error');
    } finally {
      setDeleting(false);
    }
  }

  function exportMarkdown() {
    if (!activeMeeting) return;
    const lines = [
      `# ${activeMeeting.title}`,
      `- Status: ${activeMeeting.status}`,
      `- Project: ${activeMeeting.projectName || '—'}`,
      `- Created: ${formatDate(activeMeeting.createdAt)}`,
      '',
      '## Summary',
      analysis?.summary || activeMeeting.summary || '—',
      '',
      '## Decisions',
      ...(analysis?.decisions?.map((d) => `- ${d}`) ?? ['- None']),
      '',
      '## Action Items',
      ...(analysis?.actionItems?.map((a) => `- ${a.task}${a.owner ? ` (${a.owner})` : ''}`) ?? ['- None']),
      '',
      '## Transcript',
      shownTranscript?.fullText || '—',
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeMeeting.title.replace(/[^a-z0-9]+/gi, '_').toLowerCase()}.md`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function printPdfReport(language: DocLanguage, { includeTranscripts }: { includeTranscripts: boolean }) {
    if (!activeMeeting) return;
    setPdfBusy(true);
    try {
      await printMeetingPdf({
        language,
        title: activeMeeting.title,
        subtitle: [activeMeeting.projectName, formatDate(activeMeeting.createdAt)].filter(Boolean).join(' · '),
        analysis,
        summary: activeMeeting.summary,
        primaryTranscript: activeMeeting.transcript,
        transcripts: activeMeeting.transcripts,
        includeTranscripts,
      });
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not prepare the PDF.', 'error');
    } finally {
      setPdfBusy(false);
    }
  }

  return (
    <>
      <Drawer
        open={Boolean(activeMeeting)}
        onClose={onClose}
        title={activeMeeting.title}
        subtitle={`${activeMeeting.organizationName ? `${activeMeeting.organizationName} · ` : ''}${activeMeeting.projectName || 'Unlinked'} · ${formatDuration(activeMeeting.durationSeconds)}`}
        widthClass="max-w-3xl"
        headerActions={
          <div className="flex items-center gap-1.5">
            <Button size="sm" variant="outline" onClick={exportMarkdown} title="Export Markdown">
              <FileDown className="h-3.5 w-3.5" /> MD
            </Button>
            <Select
              className="h-8 w-28 text-xs"
              aria-label="PDF language"
              title="PDF language"
              value={pdfLang}
              onChange={(e) => setPdfLang(e.target.value as DocLanguage)}
            >
              {DOC_LANGUAGES.map((l) => (
                <option key={l.key} value={l.key}>
                  {l.label}
                </option>
              ))}
            </Select>
            <EditPdfButton
              orgId={activeMeeting.organizationId}
              full={{ run: printPdfReport, busy: pdfBusy, hasTranscript: Boolean(activeMeeting.transcript?.fullText || Object.keys(activeMeeting.transcripts ?? {}).length) }}
              scope={{ kind: 'meeting', id: activeMeeting.id }}
              disabled={!analysis}
              disabledReason="Analyse the session first"
              defaultLanguage={pdfLang}
              open={(audience, language) =>
                openMeetingPdfDocument({
                  orgId: activeMeeting.organizationId,
                  meetingId: activeMeeting.id,
                  projectId: activeMeeting.projectId,
                  audience,
                  language,
                  title: activeMeeting.title,
                  subtitle: [activeMeeting.projectName, formatDate(activeMeeting.createdAt)].filter(Boolean).join(' · '),
                  analysis,
                  summary: activeMeeting.summary,
                  primaryTranscript: activeMeeting.transcript,
                  transcripts: activeMeeting.transcripts,
                })
              }
            />
            {canEdit && (
              <Button
                size="sm"
                variant="destructive"
                aria-label="Delete session"
                onClick={() => setConfirmDeleteOpen(true)}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            )}
          </div>
        }
      >
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={activeMeeting.status === 'completed' ? 'success' : activeMeeting.status === 'failed' ? 'danger' : 'brand'}>
              {activeMeeting.status}
            </Badge>
            <Badge tone="neutral">{activeMeeting.source}</Badge>
            {activeMeeting.provider && <Badge tone="magenta">{activeMeeting.provider}</Badge>}
            {activeMeeting.analysisModel && <Badge tone="neutral">{activeMeeting.analysisModel}</Badge>}
            <span className="text-xs text-[var(--text-muted)]">
              by {activeMeeting.createdByName || 'Member'} · {formatDate(activeMeeting.createdAt)}
            </span>
          </div>

          {activeMeeting.errorMessage && (
            <div className="rounded-xl border border-[#d42a4f]/30 bg-[#fde3e8] px-4 py-3 text-xs text-[#8d142f] dark:bg-[#4f1625] dark:text-[#f89dad]">
              {activeMeeting.errorMessage}
            </div>
          )}

          <LongMeetingProgress
            orgId={activeMeeting.organizationId}
            meetingId={activeMeeting.id}
            status={activeMeeting.status}
            onFinished={() => {
              notifySql('meetings', 'analyses');
              onChanged?.();
            }}
          />

          {audioUrl && (
            <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 p-4">
              <div className="flex items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                <span className="font-semibold text-[var(--text-primary)]">
                  {activeMeeting.audioFileName || 'Meeting Audio Recording'}
                </span>
                {canDownload && (
                  <a
                    href={audioUrl}
                    download={activeMeeting.audioFileName || 'meeting-audio'}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-brand hover:underline"
                  >
                    <Download className="h-3.5 w-3.5" /> Download Audio
                  </a>
                )}
              </div>
              <audio ref={audioRef} controls src={audioUrl} className="w-full" />
            </div>
          )}

          {canEdit && (audioUrl || activeMeeting.transcript) && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brand/25 bg-brand/5 p-3.5">
              <div className="flex items-center gap-2">
                <Select
                  className="h-9 w-36 text-xs"
                  value={targetLang}
                  onChange={(e) => setTargetLang(e.target.value as MeetingLanguage)}
                >
                  {MEETING_LANGUAGES.map((l) => (
                    <option key={l.key} value={l.key}>
                      {l.label}
                    </option>
                  ))}
                </Select>
                <Button size="sm" disabled={Boolean(busyMsg)} onClick={() => void handleTranscribeWithAi([targetLang])}>
                  <Sparkles className="h-3.5 w-3.5" />
                  {busyMsg ? busyMsg : activeMeeting.analysis ? 'Re-transcribe' : 'Transcribe & Analyze'}
                </Button>
              </div>
              {audioUrl && (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={Boolean(busyMsg)}
                  onClick={() => void handleTranscribeWithAi(['en', 'hi', 'hinglish'])}
                >
                  All 3 Languages (EN/HI/Hinglish)
                </Button>
              )}
            </div>
          )}

          <div className="grid grid-cols-3 gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-1">
            {(['insights', 'transcript', 'voice'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className={`cursor-pointer rounded-lg py-1.5 text-xs font-semibold capitalize ${
                  tab === t ? 'brand-gradient text-white' : 'text-[var(--text-muted)]'
                }`}
              >
                {t === 'voice' ? 'Voice & Tone' : t}
              </button>
            ))}
          </div>

          {tab === 'insights' && (
            <div className="space-y-4 text-sm">
              {!analysis ? (
                <p className="py-6 text-center text-[var(--text-muted)]">
                  No AI insights yet. Click &ldquo;Transcribe &amp; Analyze&rdquo; above to generate them.
                </p>
              ) : (
                <>
                  <div className="rounded-xl border border-[var(--border-subtle)] p-4">
                    <div className="mb-1 text-xs font-bold uppercase text-brand">Executive Summary</div>
                    <p className="leading-relaxed text-[var(--text-primary)]">{analysis.summary}</p>
                  </div>

                  <ClientAsksSection
                    orgId={activeMeeting.organizationId}
                    meetingId={activeMeeting.id}
                    data={analysis.clientAsks}
                    canGenerate={canEdit && Boolean(activeMeeting.transcript)}
                    onSeek={audioUrl ? playFrom : undefined}
                    onUpdated={() => {
                      notifySql('meetings', 'analyses');
                      onChanged?.();
                    }}
                  />

                  {analysis.keyPoints?.length > 0 && (
                    <div className="rounded-xl border border-[var(--border-subtle)] p-4">
                      <div className="mb-2 text-xs font-bold uppercase text-[var(--text-muted)]">Key Points</div>
                      <ul className="list-disc space-y-1 pl-5 text-[var(--text-primary)]">
                        {analysis.keyPoints.map((kp, idx) => (
                          <li key={idx}>{kp}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {analysis.requirements?.length > 0 && (
                    <div className="space-y-2 rounded-xl border border-[var(--border-subtle)] p-4">
                      <div className="text-xs font-bold uppercase text-[var(--text-muted)]">
                        Requirements ({analysis.requirements.length})
                      </div>
                      {analysis.requirements.map((r, idx) => (
                        <div key={idx} className="rounded-lg bg-[var(--bg-elevated)]/50 p-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-semibold text-[var(--text-primary)]">{r.title}</span>
                            <div className="flex gap-1.5">
                              <Badge tone={r.status === 'confirmed' ? 'success' : 'warning'}>{r.status}</Badge>
                              <Badge tone="neutral">{r.category}</Badge>
                              {r.priority && <Badge tone="neutral">{r.priority} priority</Badge>}
                            </div>
                          </div>
                          {r.description && <p className="mt-1 text-xs text-[var(--text-muted)]">{r.description}</p>}
                        </div>
                      ))}
                    </div>
                  )}

                  {analysis.actionItems?.length > 0 && (
                    <div className="space-y-2 rounded-xl border border-[var(--border-subtle)] p-4">
                      <div className="text-xs font-bold uppercase text-[var(--text-muted)]">Action Items</div>
                      {analysis.actionItems.map((a, idx) => (
                        <div key={idx} className="flex items-center justify-between gap-3 text-sm">
                          <span className="text-[var(--text-primary)]">• {a.task}</span>
                          <span className="shrink-0 text-xs text-[var(--text-muted)]">
                            {[a.owner, a.dueDate].filter(Boolean).join(' · ')}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  {analysis.decisions?.length > 0 && (
                    <div className="rounded-xl border border-[var(--border-subtle)] p-4">
                      <div className="mb-2 text-xs font-bold uppercase text-[var(--text-muted)]">Decisions</div>
                      <ul className="list-disc space-y-1 pl-5">
                        {analysis.decisions.map((d, idx) => (
                          <li key={idx}>{d}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {analysis.pendingQuestions?.length > 0 && (
                    <div className="rounded-xl border border-[var(--border-subtle)] p-4">
                      <div className="mb-2 text-xs font-bold uppercase text-[var(--text-muted)]">Pending Questions</div>
                      <ul className="list-disc space-y-1 pl-5">
                        {analysis.pendingQuestions.map((q, idx) => (
                          <li key={idx}>{q}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <AnalysisDetailSections analysis={analysis} />

                  <MeetingInsightsPanel
                    key={activeMeeting.id}
                    orgId={activeMeeting.organizationId}
                    meetingId={activeMeeting.id}
                    analysis={analysis}
                    onUpdated={() => {
                      notifySql('meetings', 'analyses');
                      onChanged?.();
                    }}
                  />
                </>
              )}
            </div>
          )}

          {tab === 'transcript' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  {TRANSCRIPT_LANGUAGES.filter((l) => activeMeeting.transcripts?.[l]).map((l) => (
                    <Button
                      key={l}
                      size="sm"
                      variant={availableViewLang === l ? 'solid' : 'outline'}
                      onClick={() => setViewLang(l)}
                    >
                      {l.toUpperCase()}
                    </Button>
                  ))}
                  {(activeMeeting.pendingLanguages ?? []).map((l) => (
                    <span
                      key={`pending-${l}`}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-brand/25 bg-brand/5 px-2.5 py-1 text-xs font-medium text-brand"
                    >
                      <Loader2 className="h-3 w-3 animate-spin" />
                      {l.toUpperCase()} · Generating…
                    </span>
                  ))}
                  {canEdit &&
                    activeMeeting.transcript &&
                    TRANSCRIPT_LANGUAGES.filter(
                      (l) => !activeMeeting.transcripts?.[l] && !(activeMeeting.pendingLanguages ?? []).includes(l),
                    ).map((l) => (
                      <Button
                        key={`add-${l}`}
                        size="sm"
                        variant="outline"
                        disabled={Boolean(busyMsg)}
                        onClick={() => void handleGenerateMissingLanguage(l)}
                      >
                        + {l.toUpperCase()}
                      </Button>
                    ))}
                </div>
                <div className="flex gap-1.5">
                  {canEdit && shownTranscript?.segments?.length ? (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={Boolean(busyMsg)}
                      onClick={() => void handleManageSpeakers()}
                    >
                      Manage speakers
                    </Button>
                  ) : null}
                  {shownTranscript && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        void navigator.clipboard.writeText(shownTranscript.fullText);
                        toast('Transcript copied', 'success');
                      }}
                    >
                      <Copy className="h-3.5 w-3.5" /> Copy
                    </Button>
                  )}
                </div>
              </div>

              {!shownTranscript ? (
                <p className="py-6 text-center text-sm text-[var(--text-muted)]">No transcript generated yet.</p>
              ) : shownTranscript.segments?.length > 0 ? (
                <SpeakerChatTranscript
                  segments={shownTranscript.segments}
                  speakerMap={(shownTranscript.speakerMap ?? {}) as SpeakerMap}
                  currentUserId={user?.uid}
                  onSpeakerClick={canEdit ? () => void handleManageSpeakers() : undefined}
                />
              ) : (
                <pre className="whitespace-pre-wrap rounded-xl border border-[var(--border-subtle)] p-4 text-sm">
                  {shownTranscript.fullText}
                </pre>
              )}
            </div>
          )}

          {tab === 'voice' && (
            <div className="space-y-3 text-sm">
              {analysis?.sentiment && (
                <div className="rounded-xl border border-[var(--border-subtle)] p-4">
                  <div className="mb-1 text-xs font-bold uppercase text-brand">Client Sentiment</div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone="brand">{analysis.sentiment.overall}</Badge>
                    {analysis.sentiment.clientTone && (
                      <span className="text-xs text-[var(--text-muted)]">{analysis.sentiment.clientTone}</span>
                    )}
                  </div>
                  {analysis.sentiment.notes && (
                    <p className="mt-2 text-xs text-[var(--text-muted)]">{analysis.sentiment.notes}</p>
                  )}
                </div>
              )}
              {voice ? (
                <div className="space-y-3 rounded-xl border border-[var(--border-subtle)] p-4">
                  <div className="flex flex-wrap gap-2">
                    {voice.overallMood && <Badge tone="magenta">Mood: {voice.overallMood}</Badge>}
                    {voice.energy && <Badge tone="warning">Energy: {voice.energy}</Badge>}
                  </div>
                  {voice.speakers?.map((sp, idx) => (
                    <div key={idx} className="rounded-lg bg-[var(--bg-elevated)]/50 p-3">
                      <div className="flex items-center justify-between text-xs font-semibold">
                        <span className="text-[var(--text-primary)]">
                          {sp.speaker} {sp.role ? `(${sp.role})` : ''}
                        </span>
                        {sp.talkSharePercent != null && (
                          <span className="font-mono text-brand">{sp.talkSharePercent}% talk share</span>
                        )}
                      </div>
                      {sp.tone && <div className="mt-1 text-xs text-[var(--text-muted)]">Tone: {sp.tone}</div>}
                      {sp.notes && <div className="mt-0.5 text-xs text-[var(--text-muted)]">{sp.notes}</div>}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="py-6 text-center text-[var(--text-muted)]">
                  Voice analysis is available when audio is transcribed with Gemini.
                </p>
              )}
            </div>
          )}
        </div>
      </Drawer>

      <ConfirmDialog
        open={confirmDeleteOpen}
        onClose={() => setConfirmDeleteOpen(false)}
        title="Delete session?"
        description={`Permanently delete "${activeMeeting.title}" along with its recording, transcript, and analysis? This cannot be undone.`}
        confirmLabel="Delete session"
        busy={deleting}
        onConfirm={handleDeleteConfirmed}
      />
    </>
  );
}
