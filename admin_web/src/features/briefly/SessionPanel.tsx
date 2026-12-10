'use client';

import { FileAudio, Loader2, RefreshCw, Send, Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';

import { StatusDot, formatDate, formatDuration } from '@/components/briefly/ui';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { brieflyApi, type SessionRecord } from '@/lib/briefly/api';
import { cn } from '@/lib/utils';
import { SendDialog } from './SendDialog';

const LANGS = [
  { key: 'auto', label: 'Auto detect' },
  { key: 'en', label: 'English' },
  { key: 'hi', label: 'Hindi' },
  { key: 'hinglish', label: 'Hinglish' },
];

function List({ title, items }: { title: string; items: unknown }) {
  if (!Array.isArray(items) || !items.length) return null;
  return (
    <div>
      <div className="mb-1.5 text-[12px] font-semibold text-[var(--text-muted)] uppercase">{title}</div>
      <ul className="space-y-1 text-[13px]">
        {items.map((x, i) => {
          const o = (x ?? {}) as Record<string, unknown>;
          const text = typeof x === 'string' ? x : String(o.title ?? o.task ?? JSON.stringify(x));
          const meta = typeof x === 'string' ? '' : [o.owner, o.dueDate, o.priority].filter(Boolean).join(' · ');
          return (
            <li key={i} className="flex gap-2">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#3b82f6]" />
              <span>
                {text}
                {meta ? <span className="text-[var(--text-muted)]"> — {meta}</span> : null}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** One session: audio playback, transcript (per language), analysis and the AI/send actions. */
export function SessionPanel({
  orgId,
  session,
  teamUids,
  onChanged,
}: {
  orgId: string;
  session: SessionRecord;
  teamUids: string[];
  onChanged: (s: SessionRecord) => void;
}) {
  const { toast } = useToast();
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState<null | 'transcribe' | 'analyze'>(null);
  const [language, setLanguage] = useState(session.language || 'auto');
  const [tab, setTab] = useState<'analysis' | 'transcript'>(session.analysis ? 'analysis' : 'transcript');
  const [tLang, setTLang] = useState<string>('primary');
  const [sendOpen, setSendOpen] = useState(false);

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

  async function run(kind: 'transcribe' | 'analyze') {
    setBusy(kind);
    try {
      const next =
        kind === 'transcribe'
          ? await brieflyApi.transcribe(orgId, session.id, {
              language,
              languages: language === 'auto' ? [] : (['en', 'hi', 'hinglish'] as const).filter((l) => l !== language).slice(0, 1),
            })
          : await brieflyApi.analyze(orgId, session.id);
      onChanged(next);
      setTab(kind === 'analyze' ? 'analysis' : 'transcript');
      toast(kind === 'transcribe' ? 'Transcript generated' : 'Analysis generated', 'success');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'AI request failed', 'error');
    } finally {
      setBusy(null);
    }
  }

  const a = session.analysis ?? {};
  const transcriptLangs = Object.keys(session.transcripts ?? {});
  const shownTranscript =
    tLang !== 'primary' && session.transcripts?.[tLang]
      ? session.transcripts[tLang]
      : session.transcript;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="text-[18px] font-semibold">{session.title}</div>
          <div className="mt-1 flex flex-wrap items-center gap-3 text-[12px] text-[var(--text-muted)]">
            <StatusDot status={session.status} />
            <span>{formatDate(session.createdAt)}</span>
            <span>{formatDuration(session.durationSeconds)}</span>
            <span>by {session.createdByName || 'member'}</span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Select className="h-8 w-36 text-xs" value={language} onChange={(e) => setLanguage(e.target.value)}>
            {LANGS.map((l) => (
              <option key={l.key} value={l.key}>
                {l.label}
              </option>
            ))}
          </Select>
          <Button size="sm" variant="outline" disabled={!session.audioStoragePath || busy !== null} onClick={() => void run('transcribe')}>
            {busy === 'transcribe' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
            {session.transcript ? 'Regenerate transcript' : 'Generate transcript'}
          </Button>
          <Button size="sm" disabled={!session.transcript || busy !== null} onClick={() => void run('analyze')}>
            {busy === 'analyze' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
            {session.analysis ? 'Regenerate analysis' : 'Generate analysis'}
          </Button>
          <Button size="sm" variant="solid" disabled={!session.analysis} onClick={() => setSendOpen(true)}>
            <Send className="h-3.5 w-3.5" /> Send
          </Button>
        </div>
      </div>

      <div className="rounded-2xl bg-[var(--bg-elevated)] p-3">
        {session.audioStoragePath ? (
          audioUrl ? (
            <audio controls src={audioUrl} className="w-full" preload="none" />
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
        <div className="rounded-2xl bg-red-50 px-4 py-2 text-[13px] text-red-700 dark:bg-red-950/40 dark:text-red-300">{session.errorMessage}</div>
      ) : null}

      <div className="flex gap-1 rounded-full bg-[var(--bg-elevated)] p-1 text-[13px]">
        {(['analysis', 'transcript'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={cn(
              'flex-1 cursor-pointer rounded-full px-3 py-1.5 capitalize',
              tab === t ? 'bg-[#111111] text-white dark:bg-white dark:text-black' : 'text-[var(--text-muted)]',
            )}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === 'analysis' ? (
        session.analysis ? (
          <div className="space-y-4">
            {a.summary ? <p className="text-[14px] leading-relaxed">{String(a.summary)}</p> : null}
            <div className="grid gap-4 md:grid-cols-2">
              <List title="Key points" items={a.keyPoints} />
              <List title="Requirements" items={a.requirements} />
              <List title="Decisions" items={a.decisions} />
              <List title="Action items" items={a.actionItems} />
              <List title="Risks" items={a.risks} />
              <List title="Open questions" items={a.pendingQuestions} />
            </div>
          </div>
        ) : (
          <div className="py-6 text-center text-[13px] text-[var(--text-muted)]">No analysis yet. Generate the transcript, then the analysis.</div>
        )
      ) : shownTranscript ? (
        <div className="space-y-2">
          {transcriptLangs.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {['primary', ...transcriptLangs].map((l) => (
                <button
                  key={l}
                  type="button"
                  onClick={() => setTLang(l)}
                  className={cn(
                    'cursor-pointer rounded-full px-3 py-1 text-[12px]',
                    tLang === l ? 'bg-[#3b82f6] text-white' : 'bg-[var(--bg-elevated)] text-[var(--text-muted)]',
                  )}
                >
                  {l === 'primary' ? 'Original' : LANGS.find((x) => x.key === l)?.label ?? l}
                </button>
              ))}
            </div>
          )}
          <div className="max-h-[420px] space-y-2 overflow-y-auto pr-1 text-[13px]">
            {(shownTranscript.segments ?? []).length
              ? shownTranscript.segments!.map((seg, i) => (
                  <div key={i} className="flex gap-3">
                    <span className="w-12 shrink-0 font-mono text-[11px] text-[var(--text-muted)]">{seg.start}</span>
                    <span>
                      <b className="font-semibold">{seg.speaker}:</b> {seg.text}
                    </span>
                  </div>
                ))
              : <pre className="whitespace-pre-wrap font-sans">{shownTranscript.fullText}</pre>}
          </div>
        </div>
      ) : (
        <div className="py-6 text-center text-[13px] text-[var(--text-muted)]">No transcript yet.</div>
      )}

      <SendDialog
        open={sendOpen}
        onClose={() => setSendOpen(false)}
        orgId={orgId}
        title="Send meeting analysis"
        defaultUids={teamUids}
        onSend={(input) => brieflyApi.sendAnalysis(orgId, session.id, input)}
      />
    </div>
  );
}
