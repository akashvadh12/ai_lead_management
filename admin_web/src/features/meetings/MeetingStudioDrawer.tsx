import { deleteObject, getDownloadURL, ref } from 'firebase/storage';
import { Copy, Download, FileDown, Printer, Sparkles, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';

import { dataConnect, storage } from '@/app/firebase';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/input';
import { Drawer } from '@/components/ui/modal';
import { useToast } from '@/components/ui/toast';
import { createAiAnalysis, deleteMeeting, updateMeeting } from '@/dataconnect-generated';
import { useAuth } from '@/features/auth/useAuth';
import { useOrg } from '@/features/organizations/useOrg';
import { analyzeTranscriptWithAi, transcribeAudioWithAi } from '@/lib/ai/client';
import { loadAiSettings } from '@/lib/ai/settings';
import {
  MEETING_LANGUAGES,
  TRANSCRIPT_LANGUAGES,
  type MeetingAnalysisData,
  type MeetingLanguage,
  type TranscriptData,
} from '@/lib/ai/types';
import { formatDate, formatDuration } from '@/lib/formatters';
import { notifySql } from '@/lib/sqlSync';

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
  analysis?: MeetingAnalysisData | null;
  createdBy: string;
  createdByName?: string;
  createdAt?: Date | { toDate(): Date } | string | null;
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
  const { member, can } = useOrg();
  const { toast } = useToast();

  const [tab, setTab] = useState<'insights' | 'transcript' | 'voice'>('insights');
  const [viewLang, setViewLang] = useState<MeetingLanguage>('en');
  const [targetLang, setTargetLang] = useState<MeetingLanguage>('auto');
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [busyMsg, setBusyMsg] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setAudioUrl(null);
    if (!meeting?.audioStoragePath) return;
    getDownloadURL(ref(storage, meeting.audioStoragePath))
      .then((url) => {
        if (!cancelled) setAudioUrl(url);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [meeting?.id, meeting?.audioStoragePath]);

  if (!meeting) return null;

  const canEdit = isSuperadmin || meeting.createdBy === user?.uid || can('projects.manage');
  const canDownload = isSuperadmin || can('recordings.download') || meeting.createdBy === user?.uid;
  const shownTranscript: TranscriptData | null =
    meeting.transcripts?.[viewLang] ?? meeting.transcript ?? null;
  const voice = meeting.transcript?.voiceAnalysis ?? shownTranscript?.voiceAnalysis;
  const analysis = meeting.analysis ?? null;

  async function handleTranscribeWithAi(langs: MeetingLanguage[]) {
    if (!meeting || !user) return;
    const settings = loadAiSettings();
    const userName = member?.name || user.displayName || user.email || 'Member';
    try {
      setBusyMsg('Downloading recording from Storage…');
      if (!audioUrl && !meeting.transcript) {
        throw new Error('No audio recording or transcript is stored for this meeting.');
      }

      let primaryTranscript = meeting.transcript ?? null;
      const mergedTranscripts: Partial<Record<MeetingLanguage, TranscriptData>> = {
        ...(meeting.transcripts ?? {}),
      };

      if (audioUrl) {
        const res = await fetch(audioUrl);
        if (!res.ok) throw new Error('Could not download audio from Firebase Storage.');
        const blob = await res.blob();
        for (const l of langs) {
          setBusyMsg(`Transcribing (${l}) with ${settings.provider}…`);
          const t = await transcribeAudioWithAi({
            settings,
            audioBlob: blob,
            fileName: meeting.audioFileName || 'audio.webm',
            mimeType: meeting.audioMimeType || blob.type || 'audio/webm',
            language: l,
            onProgress: (m) => setBusyMsg(m),
          });
          if (l === 'auto') {
            primaryTranscript = t;
          } else {
            mergedTranscripts[l] = t;
          }
        }
        if (!primaryTranscript) {
          primaryTranscript = mergedTranscripts.en ?? Object.values(mergedTranscripts)[0] ?? null;
        }
      }

      if (!primaryTranscript) throw new Error('No transcript produced.');

      let nextAnalysis = meeting.analysis ?? null;
      let analysisId = meeting.analysisId ?? null;
      if (!nextAnalysis) {
        setBusyMsg('Extracting meeting intelligence…');
        nextAnalysis = await analyzeTranscriptWithAi({
          settings,
          transcript: primaryTranscript,
          language: langs[0] ?? meeting.language,
          context: meeting.projectName
            ? { projectName: meeting.projectName, leadName: meeting.leadName }
            : undefined,
        });
        if (meeting.leadId && meeting.projectId && !analysisId) {
          const aRes = await createAiAnalysis(dataConnect, {
            organizationId: meeting.organizationId,
            leadId: meeting.leadId,
            projectId: meeting.projectId,
            title: meeting.title,
            sourceType: meeting.source === 'text' ? 'text' : 'audio',
            sourceFileName: meeting.audioFileName ?? '',
            language: langs[0] ?? meeting.language,
            provider: settings.provider,
            transcriptionModel: settings.transcriptionModel,
            analysisModel: settings.analysisModel,
            transcriptJson: JSON.stringify(primaryTranscript),
            analysisJson: JSON.stringify(nextAnalysis),
            createdByName: userName,
          });
          analysisId = aRes.data.aiAnalysis_insert.id;
        }
      }

      const transcriptsToSave: Partial<Record<'en' | 'hi' | 'hinglish', TranscriptData>> = {};
      for (const k of TRANSCRIPT_LANGUAGES) {
        if (mergedTranscripts[k]) transcriptsToSave[k] = mergedTranscripts[k];
      }

      await updateMeeting(dataConnect, {
        id: meeting.id,
        status: 'completed',
        transcriptJson: JSON.stringify(primaryTranscript),
        ...(Object.keys(transcriptsToSave).length > 0
          ? { transcriptsJson: JSON.stringify(transcriptsToSave) }
          : {}),
        analysisJson: JSON.stringify(nextAnalysis),
        summary: (nextAnalysis?.summary ?? '').slice(0, 4000),
        errorMessage: '',
        analysisId,
        provider: settings.provider,
        transcriptionModel: settings.transcriptionModel,
        analysisModel: settings.analysisModel,
      });
      notifySql('meetings', 'analyses');
      toast('Transcription & analysis saved!', 'success');
      onChanged?.();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'AI processing failed', 'error');
    } finally {
      setBusyMsg(null);
    }
  }

  async function handleDelete() {
    if (!meeting) return;
    if (!window.confirm(`Delete meeting "${meeting.title}" permanently?`)) return;
    try {
      await deleteMeeting(dataConnect, { id: meeting.id });
      if (meeting.audioStoragePath) {
        await deleteObject(ref(storage, meeting.audioStoragePath)).catch(() => {});
      }
      notifySql('meetings');
      toast('Meeting deleted', 'success');
      onChanged?.();
      onClose();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Delete failed', 'error');
    }
  }

  function exportMarkdown() {
    if (!meeting) return;
    const lines = [
      `# ${meeting.title}`,
      `- Status: ${meeting.status}`,
      `- Project: ${meeting.projectName || '—'}`,
      `- Created: ${formatDate(meeting.createdAt)}`,
      '',
      '## Summary',
      analysis?.summary || meeting.summary || '—',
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
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${meeting.title.replace(/[^a-z0-9]+/gi, '_').toLowerCase()}.md`;
    a.click();
  }

  function printPdfReport() {
    if (!meeting) return;
    const win = window.open('', '_blank', 'width=900,height=700');
    if (!win) return;
    win.document.write(`
      <html><head><title>${meeting.title}</title>
      <style>body{font-family:system-ui,sans-serif;padding:32px;line-height:1.5;color:#1b1428}h1{color:#6a2de0}pre{white-space:pre-wrap;background:#f4f1fa;padding:16px;border-radius:8px}</style>
      </head><body>
      <h1>${meeting.title}</h1>
      <p><strong>Project:</strong> ${meeting.projectName || '—'} · <strong>Date:</strong> ${formatDate(meeting.createdAt)}</p>
      <h2>Summary</h2><p>${analysis?.summary || meeting.summary || '—'}</p>
      <h2>Requirements</h2><ul>${(analysis?.requirements ?? []).map((r) => `<li><strong>[${r.status}]</strong> ${r.title}</li>`).join('')}</ul>
      <h2>Action Items</h2><ul>${(analysis?.actionItems ?? []).map((a) => `<li>${a.task} ${a.owner ? `(${a.owner})` : ''}</li>`).join('')}</ul>
      <h2>Transcript</h2><pre>${shownTranscript?.fullText || '—'}</pre>
      </body></html>
    `);
    win.document.close();
    win.print();
  }

  return (
    <Drawer
      open={Boolean(meeting)}
      onClose={onClose}
      title={meeting.title}
      subtitle={`${meeting.organizationName ? `${meeting.organizationName} · ` : ''}${meeting.projectName || 'Unlinked'} · ${formatDuration(meeting.durationSeconds)}`}
      widthClass="max-w-3xl"
      headerActions={
        <div className="flex items-center gap-1.5">
          <Button size="sm" variant="outline" onClick={exportMarkdown} title="Export Markdown">
            <FileDown className="h-3.5 w-3.5" /> MD
          </Button>
          <Button size="sm" variant="outline" onClick={printPdfReport} title="Print / PDF">
            <Printer className="h-3.5 w-3.5" /> PDF
          </Button>
          {canEdit && (
            <Button size="sm" variant="destructive" onClick={() => void handleDelete()}>
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      }
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={meeting.status === 'completed' ? 'success' : meeting.status === 'failed' ? 'danger' : 'brand'}>
            {meeting.status}
          </Badge>
          <Badge tone="neutral">{meeting.source}</Badge>
          {meeting.provider && <Badge tone="magenta">{meeting.provider}</Badge>}
          {meeting.analysisModel && <Badge tone="neutral">{meeting.analysisModel}</Badge>}
          <span className="text-xs text-[var(--text-muted)]">
            by {meeting.createdByName || 'Member'} · {formatDate(meeting.createdAt)}
          </span>
        </div>

        {meeting.errorMessage && (
          <div className="rounded-xl border border-[#d42a4f]/30 bg-[#fde3e8] px-4 py-3 text-xs text-[#8d142f] dark:bg-[#4f1625] dark:text-[#f89dad]">
            {meeting.errorMessage}
          </div>
        )}

        {audioUrl && (
          <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 p-4">
            <div className="flex items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
              <span className="font-semibold text-[var(--text-primary)]">
                {meeting.audioFileName || 'Meeting Audio Recording'}
              </span>
              {canDownload && (
                <a
                  href={audioUrl}
                  download={meeting.audioFileName || 'meeting-audio'}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-brand hover:underline"
                >
                  <Download className="h-3.5 w-3.5" /> Download Audio
                </a>
              )}
            </div>
            <audio controls src={audioUrl} className="w-full" />
          </div>
        )}

        {canEdit && (audioUrl || meeting.transcript) && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brand/25 bg-brand/5 p-3.5">
            <div className="flex items-center gap-2">
              <Select
                className="h-8 w-36 text-xs"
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
                {busyMsg ? busyMsg : meeting.analysis ? 'Re-transcribe' : 'Transcribe & Analyze'}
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
              className={`rounded-lg py-1.5 text-xs font-semibold capitalize cursor-pointer ${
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
                No AI insights yet. Click &ldquo;Transcribe &amp; Analyze&rdquo; above to run your BYOK LLM.
              </p>
            ) : (
              <>
                <div className="rounded-xl border border-[var(--border-subtle)] p-4">
                  <div className="mb-1 text-xs font-bold uppercase text-brand">Executive Summary</div>
                  <p className="leading-relaxed text-[var(--text-primary)]">{analysis.summary}</p>
                </div>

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
              </>
            )}
          </div>
        )}

        {tab === 'transcript' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {TRANSCRIPT_LANGUAGES.filter((l) => meeting.transcripts?.[l]).map((l) => (
                  <Button
                    key={l}
                    size="sm"
                    variant={viewLang === l ? 'solid' : 'outline'}
                    onClick={() => setViewLang(l)}
                  >
                    {l.toUpperCase()}
                  </Button>
                ))}
              </div>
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

            {!shownTranscript ? (
              <p className="py-6 text-center text-sm text-[var(--text-muted)]">No transcript generated yet.</p>
            ) : shownTranscript.segments?.length > 0 ? (
              <div className="space-y-2">
                {shownTranscript.segments.map((seg, idx) => (
                  <div key={idx} className="rounded-xl border border-[var(--border-subtle)] p-3 text-sm">
                    <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
                      <span className="font-mono font-semibold text-brand">{seg.start}</span>
                      <span className="font-semibold text-[var(--text-primary)]">{seg.speaker}</span>
                    </div>
                    <p className="mt-1 text-[var(--text-primary)]">{seg.text}</p>
                  </div>
                ))}
              </div>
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
  );
}
