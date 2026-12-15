'use client';

import {
  Copy,
  Download,
  FileAudio,
  FileDown,
  FolderInput,
  Loader2,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { StatusDot } from '@/components/briefly/ui';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Select } from '@/components/ui/input';
import { SlidingTabs } from '@/components/ui/sliding-tabs';
import { useToast } from '@/components/ui/toast';
import { useAuth } from '@/features/auth/useAuth';
import { useOrg } from '@/features/organizations/useOrg';
import { isAsksGenerating } from '@/lib/ai/client-asks-state';
import type { MeetingAnalysisData } from '@/lib/ai/types';
import { apiDelete } from '@/lib/api/client';
import { brieflyApi, type SessionRecord } from '@/lib/briefly/api';
import { EditPdfButton } from '@/features/documents/EditPdfButton';
import { openMeetingPdfDocument } from '@/features/documents/openers';
import { AnalysisDetailSections } from '@/features/meetings/AnalysisDetailSections';
import { ClientAsksSection } from '@/features/meetings/ClientAsksSection';
import { LongMeetingProgress } from '@/features/meetings/LongMeetingProgress';
import { MeetingInsightsPanel } from '@/features/meetings/MeetingInsightsPanel';
import { formatDate, formatDuration } from '@/lib/formatters';
import { printMeetingPdf } from '@/lib/pdf/actions';
import { DOC_LANGUAGES, type DocLanguage } from '@/lib/pdf/labels';
import { isRealtimeConnected, notifySql, subscribeSql } from '@/lib/sqlSync';
import { cn } from '@/lib/utils';
import { MoveSessionDialog } from './MoveSessionDialog';
import { SendDialog } from './SendDialog';

const LANGS = [
  { key: 'auto', label: 'Auto detect' },
  { key: 'en', label: 'English' },
  { key: 'hi', label: 'Hindi' },
  { key: 'hinglish', label: 'Hinglish' },
];

interface VoiceSpeaker {
  speaker?: string;
  role?: string;
  tone?: string;
  talkSharePercent?: number;
  notes?: string;
}

interface VoiceAnalysisShape {
  overallMood?: string;
  energy?: string;
  speakers?: VoiceSpeaker[];
}

function List({ title, items }: { title: string; items: unknown }) {
  if (!Array.isArray(items) || !items.length) return null;
  return (
    <div className="rounded-xl border border-[var(--border-subtle)] p-4">
      <div className="mb-2 text-[11px] font-semibold tracking-wider text-[var(--text-muted)] uppercase">
        {title}
      </div>
      <ul className="space-y-1.5 text-[13px]">
        {items.map((x, i) => {
          const o = (x ?? {}) as Record<string, unknown>;
          const text = typeof x === 'string' ? x : String(o.title ?? o.task ?? JSON.stringify(x));
          const meta = typeof x === 'string' ? '' : [o.owner, o.dueDate, o.priority].filter(Boolean).join(' · ');
          const status = typeof x === 'string' ? '' : String(o.status ?? '');
          return (
            <li key={i} className="flex items-start gap-2">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#2563eb]" />
              <span className="min-w-0 flex-1">
                <span className="text-[var(--text-primary)]">{text}</span>
                {status && (
                  <Badge className="ml-1.5 align-middle" tone={status === 'confirmed' ? 'success' : 'warning'}>
                    {status}
                  </Badge>
                )}
                {meta ? <span className="text-[var(--text-muted)]"> — {meta}</span> : null}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Canonical session detail view: audio playback, multi-language transcripts, insights, voice & tone, export, and send. */
export function SessionPanel({
  orgId,
  session,
  teamUids,
  onChanged,
  onDeleted,
}: {
  orgId: string;
  session: SessionRecord;
  teamUids: string[];
  onChanged: (s: SessionRecord) => void;
  onDeleted?: (sessionId: string) => void;
}) {
  const { user, isSuperadmin } = useAuth();
  const { can } = useOrg();
  const { toast } = useToast();

  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState<null | 'transcribe' | 'transcribe_all' | 'analyze'>(null);
  const [language, setLanguage] = useState(session.language || 'auto');
  const [tab, setTab] = useState<'analysis' | 'transcript' | 'voice'>(session.analysis ? 'analysis' : 'transcript');
  const [tLang, setTLang] = useState<string>('primary');
  const [sendOpen, setSendOpen] = useState(false);
  const [pdfLang, setPdfLang] = useState<DocLanguage>('en');
  const [pdfBusy, setPdfBusy] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [moveOpen, setMoveOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const audioRef = useRef<HTMLAudioElement>(null);
  const onChangedRef = useRef(onChanged);
  useEffect(() => {
    onChangedRef.current = onChanged;
  }, [onChanged]);

  const pendingKey = (session.pendingLanguages ?? []).join(',');
  const inFlight =
    Boolean(pendingKey) ||
    isAsksGenerating((session.analysis as MeetingAnalysisData | null)?.clientAsks) ||
    session.status === 'transcribing' ||
    session.status === 'analyzing' ||
    session.status === 'queued' ||
    session.status === 'processing';

  useEffect(() => {
    let cancelled = false;
    const refreshSession = async () => {
      try {
        const fresh = await brieflyApi.session(orgId, session.id);
        if (cancelled) return;
        onChangedRef.current(fresh);
      } catch {
        // Ignore transient fetch errors; next signal or retry recovers.
      }
    };

    const unsubMeet = subscribeSql('meetings', () => void refreshSession());
    const unsubAnalysis = subscribeSql('analyses', () => void refreshSession());

    if (!inFlight) {
      return () => {
        cancelled = true;
        unsubMeet();
        unsubAnalysis();
      };
    }

    let attempts = 0;
    const timer = window.setInterval(() => {
      if (isRealtimeConnected()) return;
      // Long meetings can take a while: keep polling for the whole job (up to ~2 h).
      if (++attempts > 720) {
        window.clearInterval(timer);
        return;
      }
      void refreshSession();
    }, 10_000);

    return () => {
      cancelled = true;
      unsubMeet();
      unsubAnalysis();
      window.clearInterval(timer);
    };
  }, [orgId, session.id, inFlight]);

  const canProcess =
    isSuperadmin || session.createdBy === user?.uid || can('meetings.record') || can('projects.manage');
  const canDownload = isSuperadmin || session.createdBy === user?.uid || can('recordings.download');
  const canMove = isSuperadmin || session.createdBy === user?.uid || can('meetings.record');
  const canDelete = Boolean(onDeleted) && (isSuperadmin || session.createdBy === user?.uid || can('projects.manage'));

  useEffect(() => {
    let cancelled = false;
    setAudioUrl(null);
    if (session.audioStoragePath) {
      brieflyApi
        .audioUrl(orgId, session.id)
        .then((r) => !cancelled && setAudioUrl(r.url))
        .catch(() => undefined);
    }
    return () => {
      cancelled = true;
    };
  }, [orgId, session.id, session.audioStoragePath]);

  function playFrom(seconds: number) {
    const el = audioRef.current;
    if (!el) return;
    el.currentTime = seconds;
    void el.play();
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  function refresh() {
    void brieflyApi
      .session(orgId, session.id)
      .then((s) => onChangedRef.current(s))
      .catch(() => undefined);
  }

  async function run(kind: 'transcribe' | 'transcribe_all' | 'analyze') {
    setBusy(kind);
    try {
      const next =
        kind === 'transcribe_all'
          ? await brieflyApi.transcribe(orgId, session.id, {
              language: language === 'auto' ? 'auto' : language,
              languages: ['en', 'hi', 'hinglish'],
              analyze: true,
            })
          : kind === 'transcribe'
            ? await brieflyApi.transcribe(orgId, session.id, {
                language,
                languages: ['en', 'hi', 'hinglish'],
                analyze: !session.analysis,
              })
            : await brieflyApi.analyze(orgId, session.id);
      onChanged(next);
      setTab(next.analysis ? 'analysis' : 'transcript');
      if (kind !== 'analyze' && (next.status === 'transcribing' || next.status === 'analyzing')) {
        toast('Long recording: processing it in parts. Results appear below as each part finishes.', 'info');
        return;
      }
      const bgCount = next.pendingLanguages?.length ?? 0;
      toast(
        kind === 'analyze'
          ? 'Analysis generated'
          : bgCount > 0
            ? 'Report ready! Remaining languages are generating in the background.'
            : 'Transcript & analysis generated',
        'success',
      );
    } catch (e) {
      toast(e instanceof Error ? e.message : 'AI request failed', 'error');
    } finally {
      setBusy(null);
    }
  }

  async function generateSingleMissingLanguage(target: 'en' | 'hi' | 'hinglish') {
    setBusy('transcribe');
    try {
      const next = await brieflyApi.transcribe(orgId, session.id, {
        languages: [target],
        onlyMissing: true,
      });
      onChanged(next);
      toast(`Generating ${LANGS.find((x) => x.key === target)?.label ?? target} in background…`, 'info');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not start translation', 'error');
    } finally {
      setBusy(null);
    }
  }

  async function handleDelete() {
    setDeleting(true);
    try {
      await apiDelete(`/organizations/${orgId}/meetings/${session.id}`);
      notifySql('meetings', 'analyses');
      toast('Session deleted', 'success');
      setConfirmDeleteOpen(false);
      onDeleted?.(session.id);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Delete failed', 'error');
    } finally {
      setDeleting(false);
    }
  }

  const a = (session.analysis ?? {}) as Record<string, unknown>;
  const sentiment = a.sentiment as { overall?: string; clientTone?: string; notes?: string } | undefined;
  const transcriptLangs = Object.keys(session.transcripts ?? {});
  const shownTranscript =
    tLang !== 'primary' && session.transcripts?.[tLang]
      ? session.transcripts[tLang]
      : session.transcript;
  const voice = ((session.transcript as unknown as { voiceAnalysis?: VoiceAnalysisShape } | null)?.voiceAnalysis ??
    (shownTranscript as unknown as { voiceAnalysis?: VoiceAnalysisShape } | null)?.voiceAnalysis) as
    | VoiceAnalysisShape
    | undefined;

  function exportMarkdown() {
    const decisions = Array.isArray(a.decisions) ? a.decisions.map((d) => `- ${String(d)}`) : ['- None'];
    const actions = Array.isArray(a.actionItems)
      ? a.actionItems.map((item) => {
          const o = (item ?? {}) as Record<string, unknown>;
          return `- ${String(o.task ?? item)}${o.owner ? ` (${String(o.owner)})` : ''}`;
        })
      : ['- None'];
    const lines = [
      `# ${session.title}`,
      `- Status: ${session.status}`,
      `- Project: ${session.projectName || '—'}`,
      `- Recorded: ${formatDate(session.createdAt)}`,
      '',
      '## Summary',
      String(a.summary || session.summary || '—'),
      '',
      '## Decisions',
      ...decisions,
      '',
      '## Action Items',
      ...actions,
      '',
      '## Transcript',
      shownTranscript?.fullText || '—',
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${session.title.replace(/[^a-z0-9]+/gi, '_').toLowerCase()}.md`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function printPdfReport(language: DocLanguage, { includeTranscripts }: { includeTranscripts: boolean }) {
    setPdfBusy(true);
    try {
      await printMeetingPdf({
        language,
        title: session.title,
        subtitle: [session.projectName, formatDate(session.createdAt)].filter(Boolean).join(' · '),
        analysis: session.analysis as Record<string, unknown> | null,
        summary: session.summary,
        primaryTranscript: session.transcript,
        transcripts: session.transcripts,
        includeTranscripts,
      });
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not prepare the PDF.', 'error');
    } finally {
      setPdfBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[18px] font-semibold text-[var(--text-primary)]">{session.title}</div>
          <div className="mt-1 flex flex-wrap items-center gap-3 text-[12px] text-[var(--text-muted)]">
            <StatusDot status={session.status} />
            <span>{formatDate(session.createdAt)}</span>
            <span>{formatDuration(session.durationSeconds)}</span>
            <span>by {session.createdByName || 'member'}</span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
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
            orgId={orgId}
            full={{ run: printPdfReport, busy: pdfBusy, hasTranscript: Boolean(session.transcript?.fullText || Object.keys(session.transcripts ?? {}).length) }}
            scope={{ kind: 'meeting', id: session.id }}
            disabled={!session.analysis}
            disabledReason="Analyse the session first"
            defaultLanguage={pdfLang}
            open={(audience, language) =>
              openMeetingPdfDocument({
                orgId,
                meetingId: session.id,
                projectId: session.projectId,
                audience,
                language,
                title: session.title,
                subtitle: [session.projectName, formatDate(session.createdAt)].filter(Boolean).join(' · '),
                analysis: session.analysis as Record<string, unknown> | null,
                summary: session.summary,
                primaryTranscript: session.transcript,
                transcripts: session.transcripts,
              })
            }
          />
          <Button size="sm" variant="solid" disabled={!session.analysis} onClick={() => setSendOpen(true)}>
            <Send className="h-3.5 w-3.5" /> Send
          </Button>
          {canMove && (
            <Button size="sm" variant="outline" onClick={() => setMoveOpen(true)} title="Move to project">
              <FolderInput className="h-3.5 w-3.5" /> Move
            </Button>
          )}
          {canDelete && (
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
      </div>

      {canProcess && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/50 p-3">
          <Select className="h-9 w-36 text-xs" value={language} onChange={(e) => setLanguage(e.target.value)}>
            {LANGS.map((l) => (
              <option key={l.key} value={l.key}>
                {l.label}
              </option>
            ))}
          </Select>
          <Button
            size="sm"
            variant="outline"
            disabled={!session.audioStoragePath || busy !== null}
            onClick={() => void run('transcribe')}
          >
            {busy === 'transcribe' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
            {session.transcript ? 'Re-transcribe' : 'Transcribe'}
          </Button>
          {session.audioStoragePath && (
            <Button
              size="sm"
              variant="outline"
              disabled={busy !== null}
              onClick={() => void run('transcribe_all')}
            >
              {busy === 'transcribe_all' && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              All 3 Languages
            </Button>
          )}
          <Button size="sm" disabled={!session.transcript || busy !== null} onClick={() => void run('analyze')}>
            {busy === 'analyze' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
            {session.analysis ? 'Re-analyze' : 'Analyze'}
          </Button>
        </div>
      )}

      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 p-3">
        {session.audioStoragePath ? (
          audioUrl ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                <span className="truncate font-medium text-[var(--text-primary)]">
                  {session.audioFileName || 'Session audio recording'}
                </span>
                {canDownload && (
                  <a
                    href={audioUrl}
                    download={session.audioFileName || 'session-audio'}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex shrink-0 items-center gap-1 font-medium text-[#2563eb] hover:underline"
                  >
                    <Download className="h-3.5 w-3.5" /> Download
                  </a>
                )}
              </div>
              <audio ref={audioRef} controls src={audioUrl} className="w-full" preload="none" />
            </div>
          ) : (
            <div className="text-[13px] text-[var(--text-muted)]">Loading audio…</div>
          )
        ) : (
          <div className="flex items-center gap-2 text-[13px] text-[var(--text-muted)]">
            <FileAudio className="h-4 w-4" /> No audio uploaded for this session yet.
          </div>
        )}
      </div>

      {session.errorMessage ? (
        <div className="rounded-xl border border-[#d42a4f]/30 bg-[#fde3e8] px-4 py-2.5 text-[13px] text-[#8d142f] dark:bg-[#4f1625] dark:text-[#f89dad]">
          {session.errorMessage}
        </div>
      ) : null}

      <LongMeetingProgress
        orgId={orgId}
        meetingId={session.id}
        status={session.status}
        onFinished={() => void brieflyApi.session(orgId, session.id).then((s) => onChangedRef.current(s)).catch(() => undefined)}
      />

      <SlidingTabs
        ariaLabel="Session views"
        value={tab}
        onChange={setTab}
        items={[
          { id: 'analysis', label: 'Insights' },
          { id: 'transcript', label: 'Transcript' },
          { id: 'voice', label: 'Voice & Tone' },
        ]}
      />

      {tab === 'analysis' ? (
        session.analysis ? (
          <div className="space-y-4">
            {a.summary ? (
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/30 p-4">
                <div className="mb-1 text-[11px] font-semibold tracking-wider text-[#2563eb] uppercase">
                  Executive summary
                </div>
                <p className="text-[14px] leading-relaxed text-[var(--text-primary)]">{String(a.summary)}</p>
              </div>
            ) : null}
            <ClientAsksSection
              key={session.id}
              orgId={orgId}
              meetingId={session.id}
              data={(a as unknown as MeetingAnalysisData).clientAsks}
              canGenerate={canProcess && Boolean(session.transcript)}
              onSeek={audioUrl ? playFrom : undefined}
              onUpdated={refresh}
            />
            <div className="grid gap-4 md:grid-cols-2">
              <List title="Key points" items={a.keyPoints} />
              <List title="Requirements" items={a.requirements} />
              <List title="Decisions" items={a.decisions} />
              <List title="Action items" items={a.actionItems} />
              <List title="Open questions" items={a.pendingQuestions} />
            </div>
            <AnalysisDetailSections analysis={a as unknown as MeetingAnalysisData} />
            <MeetingInsightsPanel
              key={session.id}
              orgId={orgId}
              meetingId={session.id}
              analysis={a as unknown as MeetingAnalysisData}
              onUpdated={refresh}
            />
          </div>
        ) : (
          <div className="py-8 text-center text-[13px] text-[var(--text-muted)]">
            No analysis yet. Generate a transcript first, then run Analyze.
          </div>
        )
      ) : tab === 'transcript' ? (
        shownTranscript ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {['primary', ...transcriptLangs].map((l) => (
                  <button
                    key={l}
                    type="button"
                    onClick={() => setTLang(l)}
                    className={cn(
                      'cursor-pointer rounded-lg px-3 py-1 text-xs font-medium',
                      tLang === l
                        ? 'bg-[#2563eb] text-white'
                        : 'bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-primary)]',
                    )}
                  >
                    {l === 'primary' ? 'Original' : LANGS.find((x) => x.key === l)?.label ?? l.toUpperCase()}
                  </button>
                ))}
                {(session.pendingLanguages ?? []).map((l) => (
                  <span
                    key={`pending-${l}`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-brand/25 bg-brand/5 px-2.5 py-1 text-xs font-medium text-brand"
                  >
                    <Loader2 className="h-3 w-3 animate-spin" />
                    {LANGS.find((x) => x.key === l)?.label ?? l.toUpperCase()} · Generating…
                  </span>
                ))}
                {(['en', 'hi', 'hinglish'] as const)
                  .filter((l) => !transcriptLangs.includes(l) && !(session.pendingLanguages ?? []).includes(l))
                  .map((l) => (
                    <button
                      key={`missing-${l}`}
                      type="button"
                      disabled={busy !== null}
                      onClick={() => void generateSingleMissingLanguage(l)}
                      className="cursor-pointer rounded-lg border border-dashed border-[var(--border-strong)] px-2.5 py-1 text-xs font-medium text-[var(--text-muted)] hover:border-brand hover:text-brand disabled:opacity-50"
                      title={session.translationErrors?.[l] ? `Failed: ${session.translationErrors[l]}. Click to retry.` : `Generate ${l.toUpperCase()}`}
                    >
                      + {LANGS.find((x) => x.key === l)?.label ?? l.toUpperCase()}
                    </button>
                  ))}
              </div>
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
            </div>
            <div className="max-h-[420px] space-y-2 overflow-y-auto pr-1 text-[13px]">
              {(shownTranscript.segments ?? []).length ? (
                shownTranscript.segments!.map((seg, i) => (
                  <div key={i} className="flex gap-3 rounded-xl border border-[var(--border-subtle)] p-2.5">
                    <span className="w-12 shrink-0 font-mono text-[11px] text-[#2563eb]">{seg.start}</span>
                    <span>
                      <b className="font-semibold text-[var(--text-primary)]">{seg.speaker}:</b>{' '}
                      <span className="text-[var(--text-secondary)]">{seg.text}</span>
                    </span>
                  </div>
                ))
              ) : (
                <pre className="whitespace-pre-wrap rounded-xl border border-[var(--border-subtle)] p-4 font-sans">
                  {shownTranscript.fullText}
                </pre>
              )}
            </div>
          </div>
        ) : (
          <div className="py-8 text-center text-[13px] text-[var(--text-muted)]">No transcript yet.</div>
        )
      ) : (
        <div className="space-y-3 text-sm">
          {sentiment && (
            <div className="rounded-xl border border-[var(--border-subtle)] p-4">
              <div className="mb-1 text-[11px] font-semibold tracking-wider text-[#2563eb] uppercase">
                Client sentiment
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {sentiment.overall && <Badge tone="brand">{sentiment.overall}</Badge>}
                {sentiment.clientTone && (
                  <span className="text-xs text-[var(--text-muted)]">{sentiment.clientTone}</span>
                )}
              </div>
              {sentiment.notes && <p className="mt-2 text-xs text-[var(--text-muted)]">{sentiment.notes}</p>}
            </div>
          )}
          {voice ? (
            <div className="space-y-3 rounded-xl border border-[var(--border-subtle)] p-4">
              <div className="flex flex-wrap gap-2">
                {voice.overallMood && <Badge tone="brand">Mood: {voice.overallMood}</Badge>}
                {voice.energy && <Badge tone="warning">Energy: {voice.energy}</Badge>}
              </div>
              {voice.speakers?.map((sp, idx) => (
                <div key={idx} className="rounded-lg bg-[var(--bg-elevated)]/50 p-3">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-[var(--text-primary)]">
                      {sp.speaker} {sp.role ? `(${sp.role})` : ''}
                    </span>
                    {sp.talkSharePercent != null && (
                      <span className="font-mono text-[#2563eb]">{sp.talkSharePercent}% talk share</span>
                    )}
                  </div>
                  {sp.tone && <div className="mt-1 text-xs text-[var(--text-muted)]">Tone: {sp.tone}</div>}
                  {sp.notes && <div className="mt-0.5 text-xs text-[var(--text-muted)]">{sp.notes}</div>}
                </div>
              ))}
            </div>
          ) : !sentiment ? (
            <div className="py-8 text-center text-[13px] text-[var(--text-muted)]">
              Voice &amp; tone analysis is captured automatically when audio is transcribed with Gemini.
            </div>
          ) : null}
        </div>
      )}

      <SendDialog
        open={sendOpen}
        onClose={() => setSendOpen(false)}
        orgId={orgId}
        title="Send meeting analysis"
        defaultUids={teamUids}
        onSend={(input) => brieflyApi.sendAnalysis(orgId, session.id, input)}
      />

      {moveOpen && (
        <MoveSessionDialog
          open
          onClose={() => setMoveOpen(false)}
          orgId={orgId}
          session={session}
          onMoved={(next) => onChanged(next)}
        />
      )}
      <ConfirmDialog
        open={confirmDeleteOpen}
        onClose={() => setConfirmDeleteOpen(false)}
        title="Delete session?"
        description={`Permanently delete "${session.title}" along with its audio recording, transcript, and analysis? This cannot be undone.`}
        confirmLabel="Delete session"
        busy={deleting}
        onConfirm={handleDelete}
      />
    </div>
  );
}
