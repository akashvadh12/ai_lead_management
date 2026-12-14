'use client';

import { FileAudio, FileText, Mic, Pause, Play, Square, Trash2, Upload } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Input, Select, Textarea } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { useToast } from '@/components/ui/toast';
import { useAuth } from '@/features/auth/useAuth';
import { useOrg } from '@/features/organizations/useOrg';
import { analyzeTranscriptWithAi, buildTranscriptFromText } from '@/lib/ai/client';
import { loadAiSettings } from '@/lib/ai/settings';
import { MEETING_LANGUAGES, type MeetingLanguage } from '@/lib/ai/types';
import { apiDelete, apiGet, apiPatch, apiPost } from '@/lib/api/client';
import { formatDuration } from '@/lib/formatters';
import { notifySql } from '@/lib/sqlSync';

interface ProjectOption {
  id: string;
  leadId: string;
  leadName: string;
  name: string;
  description?: string;
  overview?: string;
}

const ACCEPTED_AUDIO = '.wav,.mp3,.aiff,.aif,.aac,.ogg,.oga,.opus,.flac,.m4a,.mp4,.webm';
const MAX_AUDIO_BYTES = 100 * 1024 * 1024;

function readAudioDurationSeconds(file: Blob): Promise<number> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') {
      resolve(0);
      return;
    }
    const url = URL.createObjectURL(file);
    const audio = new Audio();
    audio.preload = 'metadata';
    const done = (sec: number) => {
      window.clearTimeout(timer);
      audio.onloadedmetadata = null;
      audio.onerror = null;
      URL.revokeObjectURL(url);
      resolve(Number.isFinite(sec) && sec > 0 ? Math.round(sec) : 0);
    };
    const timer = window.setTimeout(() => done(0), 5000);
    audio.onloadedmetadata = () => done(audio.duration);
    audio.onerror = () => done(0);
    audio.src = url;
  });
}

export function AudioRecorderModal({
  open,
  onClose,
  targetOrgId,
  defaultProjectId,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  targetOrgId?: string | null;
  defaultProjectId?: string | null;
  onCreated?: (meetingId: string) => void;
}) {
  const { user } = useAuth();
  const { activeOrgId } = useOrg();
  const { toast } = useToast();

  const orgId = targetOrgId ?? activeOrgId;

  const [tab, setTab] = useState<'record' | 'upload' | 'text'>('record');
  const [title, setTitle] = useState('');
  const [language, setLanguage] = useState<MeetingLanguage>('auto');
  const [projectKey, setProjectKey] = useState('');
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [runAiNow, setRunAiNow] = useState(true);

  const [recording, setRecording] = useState(false);
  const [paused, setPaused] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [levelPct, setLevelPct] = useState(0);
  const [confirmDiscardAction, setConfirmDiscardAction] = useState<'rerecord' | 'close' | null>(null);

  const [pickedFile, setPickedFile] = useState<File | null>(null);
  const [pastedText, setPastedText] = useState('');
  const [busyLabel, setBusyLabel] = useState<string | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const cleanupAudioHardware = useCallback(() => {
    if (timerRef.current) window.clearInterval(timerRef.current);
    timerRef.current = null;
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    void audioCtxRef.current?.close().catch(() => {});
    audioCtxRef.current = null;
    setLevelPct(0);
  }, []);

  useEffect(() => {
    return () => {
      cleanupAudioHardware();
    };
  }, [cleanupAudioHardware]);

  useEffect(() => {
    if (!recordedBlob) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(recordedBlob);
    setPreviewUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [recordedBlob]);

  useEffect(() => {
    if (!open) {
      cleanupAudioHardware();
      setRecording(false);
      setPaused(false);
      setConfirmDiscardAction(null);
      return;
    }
    setTab('record');
    setTitle('');
    setLanguage('auto');
    setRunAiNow(true);
    setElapsedSec(0);
    setRecordedBlob(null);
    setPickedFile(null);
    setPastedText('');
    setBusyLabel(null);
    setConfirmDiscardAction(null);
    setProjectKey('');
  }, [open, cleanupAudioHardware]);

  useEffect(() => {
    if (!open || !orgId || !user) return;
    let cancelled = false;
    apiGet<{ items: ProjectOption[] }>(`/organizations/${orgId}/projects?limit=200`)
      .then((res) => {
        if (cancelled) return;
        const list = res.items ?? [];
        setProjects(list);
        if (defaultProjectId) {
          const match = list.find((p) => p.id === defaultProjectId);
          if (match) setProjectKey(`${match.leadId}/${match.id}`);
        }
      })
      .catch(() => {
        if (!cancelled) setProjects([]);
      });
    return () => {
      cancelled = true;
    };
  }, [open, orgId, user, defaultProjectId]);

  async function startRecording() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : '';
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        setRecordedBlob(blob);
        cleanupAudioHardware();
      };
      recorder.start(500);
      recorderRef.current = recorder;
      setRecordedBlob(null);
      setElapsedSec(0);
      setRecording(true);
      setPaused(false);

      const ctx = new AudioContext();
      audioCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);
      const tickLevel = () => {
        analyser.getByteFrequencyData(data);
        const avg = data.reduce((a, b) => a + b, 0) / data.length;
        setLevelPct(Math.min(100, Math.round((avg / 128) * 100)));
        rafRef.current = requestAnimationFrame(tickLevel);
      };
      tickLevel();

      timerRef.current = window.setInterval(() => {
        setElapsedSec((prev) => prev + 1);
      }, 1000);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Microphone access denied', 'error');
    }
  }

  function togglePause() {
    const rec = recorderRef.current;
    if (!rec) return;
    if (paused) {
      rec.resume();
      setPaused(false);
      timerRef.current = window.setInterval(() => setElapsedSec((p) => p + 1), 1000);
    } else {
      rec.pause();
      setPaused(true);
      if (timerRef.current) window.clearInterval(timerRef.current);
    }
  }

  function stopRecording() {
    recorderRef.current?.stop();
    setRecording(false);
    setPaused(false);
  }

  function requestClose() {
    if (busyLabel || recording) return;
    if (recordedBlob) {
      setConfirmDiscardAction('close');
      return;
    }
    onClose();
  }

  async function handleSave() {
    if (!orgId || !user) return;
    const settings = loadAiSettings();
    const selectedProject = projects.find((p) => `${p.leadId}/${p.id}` === projectKey) ?? null;
    const cleanTitle =
      title.trim() || (tab === 'upload' && pickedFile ? pickedFile.name.replace(/\.[^.]+$/, '') : 'Meeting');

    try {
      if (tab === 'text') {
        if (!pastedText.trim()) throw new Error('Paste a transcript or notes first.');
        setBusyLabel('Saving meeting…');
        const transcript = buildTranscriptFromText(pastedText, language);
        const created = await apiPost<{ id: string }>(`/organizations/${orgId}/meetings`, {
          leadId: selectedProject?.leadId ?? null,
          leadName: selectedProject?.leadName ?? '',
          projectId: selectedProject?.id ?? null,
          projectName: selectedProject?.name ?? '',
          title: cleanTitle,
          source: 'transcript',
          language,
          durationSeconds: 0,
          provider: settings.provider,
          transcriptionModel: null,
          analysisModel: settings.analysisModel,
          transcript,
        });
        const meetingId = created.id;

        setBusyLabel('Analyzing transcript with AI…');
        try {
          const analysis = await analyzeTranscriptWithAi({
            transcript,
            language,
            context: selectedProject
              ? {
                  projectName: selectedProject.name,
                  projectDescription: selectedProject.description,
                  leadName: selectedProject.leadName,
                  existingOverview: selectedProject.overview,
                }
              : undefined,
          });
          await apiPatch(`/organizations/${orgId}/meetings/${meetingId}`, {
            status: 'completed',
            analysis,
            summary: (analysis.summary || '').slice(0, 4000),
          });
          toast('Transcript analyzed and saved!', 'success');
        } catch (aiErr) {
          await apiPatch(`/organizations/${orgId}/meetings/${meetingId}`, {
            status: 'failed',
            errorMessage: aiErr instanceof Error ? aiErr.message : 'AI analysis failed',
          });
          toast(aiErr instanceof Error ? aiErr.message : 'Saved meeting, but AI analysis failed', 'error');
        }
        notifySql('meetings', 'analyses');
        onCreated?.(meetingId);
        onClose();
        return;
      }

      const audioBlob = tab === 'record' ? recordedBlob : pickedFile;
      if (!audioBlob) throw new Error(tab === 'record' ? 'Record audio first.' : 'Choose an audio file first.');
      if (audioBlob.size > MAX_AUDIO_BYTES) throw new Error('Audio file exceeds 100 MB limit.');

      const fileName = tab === 'upload' && pickedFile ? pickedFile.name : `recording_${Date.now()}.webm`;
      const mimeType = audioBlob.type || 'audio/webm';
      const durationSeconds = tab === 'record' ? elapsedSec : await readAudioDurationSeconds(audioBlob);

      let createdMeetingId: string | null = null;
      let uploadConfirmed = false;
      try {
        setBusyLabel('Creating session record…');
        const created = await apiPost<{ id: string }>(`/organizations/${orgId}/meetings`, {
          leadId: selectedProject?.leadId ?? null,
          leadName: selectedProject?.leadName ?? '',
          projectId: selectedProject?.id ?? null,
          projectName: selectedProject?.name ?? '',
          title: cleanTitle,
          source: tab === 'record' ? 'recording' : 'upload',
          language,
          durationSeconds,
          provider: settings.provider,
          transcriptionModel: settings.transcriptionModel,
          analysisModel: settings.analysisModel,
        });
        const meetingId = created.id;
        createdMeetingId = meetingId;

        setBusyLabel('Preparing secure upload…');
        const uploadSpec = await apiPost<{
          url: string;
          method: 'PUT' | 'POST';
          storagePath: string;
          fileName: string;
          contentType: string;
        }>(`/organizations/${orgId}/meetings/${meetingId}/recording/upload-url`, {
          fileName,
          mimeType,
          sizeBytes: audioBlob.size,
        });

        setBusyLabel('Uploading audio…');
        const uploadRes = await fetch(uploadSpec.url, {
          method: uploadSpec.method,
          headers: { 'Content-Type': uploadSpec.contentType },
          body: audioBlob,
        });
        if (!uploadRes.ok) {
          throw new Error(`Audio upload failed (${uploadRes.status}).`);
        }

        setBusyLabel('Saving recording details…');
        await apiPost(`/organizations/${orgId}/meetings/${meetingId}/recording/confirm`, {
          storagePath: uploadSpec.storagePath,
          fileName: uploadSpec.fileName,
          mimeType: uploadSpec.contentType,
          durationSeconds,
        });
        uploadConfirmed = true;

        if (runAiNow) {
          setBusyLabel('Queuing fast AI transcription & report…');
          await apiPost(`/organizations/${orgId}/meetings/${meetingId}/process`, {
            language,
            languages: ['en', 'hi', 'hinglish'],
            analyze: true,
          });
          toast('Recording uploaded — fast AI report & transcription started', 'success');
        } else {
          toast('Recording uploaded', 'success');
        }

        notifySql('meetings', 'analyses');
        onCreated?.(meetingId);
        onClose();
      } catch (uploadErr) {
        // Avoid leaving orphaned "Audio: — / Audio ready" duplicate rows if upload failed
        if (createdMeetingId && !uploadConfirmed) {
          await apiDelete(`/organizations/${orgId}/meetings/${createdMeetingId}`).catch(() => {});
          notifySql('meetings');
        }
        throw uploadErr;
      }
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not save meeting', 'error');
    } finally {
      setBusyLabel(null);
    }
  }

  return (
    <>
      <Modal
        open={open}
        onClose={requestClose}
        title="New Session"
        subtitle="Record in your browser, upload an audio file, or paste a transcript."
        maxWidth="max-w-xl"
      >
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-1">
            {(
              [
                { id: 'record', label: 'Record Mic', icon: Mic },
                { id: 'upload', label: 'Upload Audio', icon: Upload },
                { id: 'text', label: 'Paste Text', icon: FileText },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={recording || Boolean(busyLabel)}
                  onClick={() => setTab(item.id)}
                  className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-all ${
                    tab === item.id
                      ? 'brand-gradient text-white'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                </button>
              );
            })}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1 sm:col-span-2">
              <label className="text-xs font-medium text-[var(--text-muted)]">Session Title</label>
              <Input placeholder="Client Discovery Call" value={title} onChange={(e) => setTitle(e.target.value)} />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-[var(--text-muted)]">Language / Script</label>
              <Select value={language} onChange={(e) => setLanguage(e.target.value as MeetingLanguage)}>
                {MEETING_LANGUAGES.map((l) => (
                  <option key={l.key} value={l.key}>
                    {l.label}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-[var(--text-muted)]">Link to Project (optional)</label>
              <Select value={projectKey} onChange={(e) => setProjectKey(e.target.value)}>
                <option value="">Not linked</option>
                {projects.map((p) => (
                  <option key={`${p.leadId}/${p.id}`} value={`${p.leadId}/${p.id}`}>
                    {p.name} ({p.leadName})
                  </option>
                ))}
              </Select>
            </div>
          </div>

          {tab === 'record' && (
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 p-5 text-center">
              <div className="font-mono text-3xl font-bold text-[var(--text-primary)]">
                {formatDuration(elapsedSec)}
              </div>
              <div className="mx-auto mt-3 h-2 w-56 overflow-hidden rounded-full bg-[var(--bg-muted)]">
                <div className="brand-gradient h-full transition-all duration-75" style={{ width: `${levelPct}%` }} />
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                {!recording && !recordedBlob && (
                  <Button type="button" onClick={() => void startRecording()}>
                    <Mic className="h-4 w-4" />
                    Start Recording
                  </Button>
                )}
                {recording && (
                  <>
                    <Button type="button" variant="outline" onClick={togglePause}>
                      {paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
                      {paused ? 'Resume' : 'Pause'}
                    </Button>
                    <Button type="button" variant="destructive" onClick={stopRecording}>
                      <Square className="h-4 w-4" />
                      Stop
                    </Button>
                  </>
                )}
                {!recording && recordedBlob && (
                  <div className="flex w-full flex-col items-center gap-3">
                    {previewUrl && <audio controls src={previewUrl} className="w-full" />}
                    <Button type="button" size="sm" variant="outline" onClick={() => setConfirmDiscardAction('rerecord')}>
                      <Trash2 className="h-3.5 w-3.5" />
                      Discard &amp; Re-record
                    </Button>
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'upload' && (
            <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[var(--border-strong)] bg-[var(--bg-elevated)]/30 p-6 text-center hover:border-brand">
              <FileAudio className="h-8 w-8 text-brand" />
              <div className="text-sm font-medium text-[var(--text-primary)]">
                {pickedFile ? pickedFile.name : 'Click to choose an audio file (up to 100 MB)'}
              </div>
              <div className="text-xs text-[var(--text-muted)]">
                {pickedFile ? `${(pickedFile.size / (1024 * 1024)).toFixed(2)} MB` : 'WAV, MP3, M4A, AAC, OGG, FLAC, WEBM'}
              </div>
              <input
                type="file"
                accept={ACCEPTED_AUDIO}
                className="hidden"
                onChange={(e) => setPickedFile(e.target.files?.[0] ?? null)}
              />
            </label>
          )}

          {tab === 'text' && (
            <Textarea
              className="min-h-[160px]"
              placeholder="Paste meeting transcript or detailed notes…"
              value={pastedText}
              onChange={(e) => setPastedText(e.target.value)}
            />
          )}

          {tab !== 'text' && (
            <label className="flex items-center gap-2 text-xs font-medium text-[var(--text-primary)]">
              <input
                type="checkbox"
                checked={runAiNow}
                onChange={(e) => setRunAiNow(e.target.checked)}
                className="h-4 w-4 accent-[#2563eb]"
              />
              Transcribe &amp; analyze with AI right after upload
            </label>
          )}

          {busyLabel && (
            <div className="rounded-xl border border-brand/30 bg-brand/10 px-3 py-2 text-xs font-medium text-brand">
              {busyLabel}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" disabled={recording || Boolean(busyLabel)} onClick={requestClose}>
              Cancel
            </Button>
            <Button type="button" disabled={recording || Boolean(busyLabel)} onClick={() => void handleSave()}>
              {busyLabel ? 'Processing…' : tab === 'text' ? 'Save & Analyze' : 'Save Session'}
            </Button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={confirmDiscardAction !== null}
        onClose={() => setConfirmDiscardAction(null)}
        title="Discard recorded audio?"
        description="Your current recording has not been saved yet. Discarding it cannot be undone."
        confirmLabel="Discard recording"
        onConfirm={() => {
          const action = confirmDiscardAction;
          setConfirmDiscardAction(null);
          setRecordedBlob(null);
          setElapsedSec(0);
          if (action === 'close') onClose();
        }}
      />
    </>
  );
}
