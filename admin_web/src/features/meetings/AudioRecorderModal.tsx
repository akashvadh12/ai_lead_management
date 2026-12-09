import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { FileAudio, FileText, Mic, Pause, Play, Square, Trash2, Upload } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { dataConnect, storage } from '@/app/firebase';
import { Button } from '@/components/ui/button';
import { Input, Select, Textarea } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { useToast } from '@/components/ui/toast';
import {
  createAiAnalysis,
  createMeeting,
  listOrgProjects,
  updateMeeting,
} from '@/dataconnect-generated';
import { useAuth } from '@/features/auth/useAuth';
import { useOrg } from '@/features/organizations/useOrg';
import {
  analyzeTranscriptWithAi,
  buildTranscriptFromText,
  transcribeAudioWithAi,
} from '@/lib/ai/client';
import { loadAiSettings } from '@/lib/ai/settings';
import { MEETING_LANGUAGES, type MeetingLanguage } from '@/lib/ai/types';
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

export function AudioRecorderModal({
  open,
  onClose,
  targetOrgId,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  targetOrgId?: string | null;
  onCreated?: (meetingId: string) => void;
}) {
  const { user } = useAuth();
  const { activeOrgId, member, can } = useOrg();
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
  const [levelPct, setLevelPct] = useState(0);

  const [pickedFile, setPickedFile] = useState<File | null>(null);
  const [pastedText, setPastedText] = useState('');
  const [busyLabel, setBusyLabel] = useState<string | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    if (!open || !orgId || !user) return;
    const canViewAll = can('projects.view');
    listOrgProjects(dataConnect, { organizationId: orgId })
      .then((res) =>
        setProjects(
          res.data.projects
            .filter((p) => {
              if (canViewAll) return true;
              try {
                const team = JSON.parse(p.assignedTeamJson) as string[];
                return Array.isArray(team) && team.includes(user.uid);
              } catch {
                return false;
              }
            })
            .map((p) => ({
              id: p.id,
              leadId: p.leadId,
              leadName: p.leadName,
              name: p.name,
              description: p.description,
              overview: p.overview,
            })),
        ),
      )
      .catch(() => {});
  }, [open, orgId, user, can]);

  function cleanupAudioHardware() {
    if (timerRef.current) window.clearInterval(timerRef.current);
    timerRef.current = null;
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    void audioCtxRef.current?.close().catch(() => {});
    audioCtxRef.current = null;
    setLevelPct(0);
  }

  useEffect(() => {
    if (!open) {
      cleanupAudioHardware();
      setRecording(false);
      setPaused(false);
    }
  }, [open]);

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

  async function handleSave() {
    if (!orgId || !user) return;
    const settings = loadAiSettings();
    const selectedProject = projects.find((p) => `${p.leadId}/${p.id}` === projectKey) ?? null;
    const cleanTitle =
      title.trim() || (tab === 'upload' && pickedFile ? pickedFile.name.replace(/\.[^.]+$/, '') : 'Meeting');
    const userName = member?.name || user.displayName || user.email || 'Member';

    try {
      if (tab === 'text') {
        if (!pastedText.trim()) throw new Error('Paste a transcript or notes first.');
        setBusyLabel('Saving meeting…');
        const transcript = buildTranscriptFromText(pastedText, language);
        const created = await createMeeting(dataConnect, {
          organizationId: orgId,
          leadId: selectedProject?.leadId ?? null,
          leadName: selectedProject?.leadName ?? '',
          projectId: selectedProject?.id ?? null,
          projectName: selectedProject?.name ?? '',
          title: cleanTitle,
          status: 'processing',
          source: 'text',
          language,
          durationSeconds: 0,
          provider: settings.provider,
          transcriptionModel: null,
          analysisModel: settings.analysisModel,
          transcriptJson: JSON.stringify(transcript),
          createdByName: userName,
        });
        const meetingId = created.data.meeting_insert.id;

        setBusyLabel('Analyzing transcript with AI…');
        try {
          const analysis = await analyzeTranscriptWithAi({
            settings,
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
          let analysisId: string | null = null;
          if (selectedProject) {
            const aRes = await createAiAnalysis(dataConnect, {
              organizationId: orgId,
              leadId: selectedProject.leadId,
              projectId: selectedProject.id,
              title: cleanTitle,
              sourceType: 'text',
              sourceFileName: '',
              language,
              provider: settings.provider,
              transcriptionModel: null,
              analysisModel: settings.analysisModel,
              transcriptJson: JSON.stringify(transcript),
              analysisJson: JSON.stringify(analysis),
              createdByName: userName,
            });
            analysisId = aRes.data.aiAnalysis_insert.id;
          }
          await updateMeeting(dataConnect, {
            id: meetingId,
            status: 'completed',
            analysisJson: JSON.stringify(analysis),
            summary: (analysis.summary || '').slice(0, 4000),
            analysisId,
          });
          toast('Transcript analyzed and saved!', 'success');
        } catch (aiErr) {
          await updateMeeting(dataConnect, {
            id: meetingId,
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

      setBusyLabel('Creating meeting record…');
      const created = await createMeeting(dataConnect, {
        organizationId: orgId,
        leadId: selectedProject?.leadId ?? null,
        leadName: selectedProject?.leadName ?? '',
        projectId: selectedProject?.id ?? null,
        projectName: selectedProject?.name ?? '',
        title: cleanTitle,
        status: runAiNow ? 'processing' : 'recorded',
        source: tab === 'record' ? 'recording' : 'audio',
        language,
        durationSeconds: tab === 'record' ? elapsedSec : 0,
        provider: settings.provider,
        transcriptionModel: settings.transcriptionModel,
        analysisModel: settings.analysisModel,
        createdByName: userName,
      });
      const meetingId = created.data.meeting_insert.id;

      setBusyLabel('Uploading audio to Firebase Storage…');
      const storagePath = `organizations/${orgId}/meetings/${meetingId}/${fileName}`;
      const storageRef = ref(storage, storagePath);
      await uploadBytes(storageRef, audioBlob, { contentType: mimeType });
      await getDownloadURL(storageRef);

      await updateMeeting(dataConnect, {
        id: meetingId,
        audioStoragePath: storagePath,
        audioFileName: fileName,
        audioMimeType: mimeType,
        audioBytes: audioBlob.size,
      });

      if (runAiNow) {
        try {
          const transcript = await transcribeAudioWithAi({
            settings,
            audioBlob,
            fileName,
            mimeType,
            language,
            onProgress: (msg) => setBusyLabel(msg),
          });
          setBusyLabel('Extracting meeting intelligence…');
          const analysis = await analyzeTranscriptWithAi({
            settings,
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
          let analysisId: string | null = null;
          if (selectedProject) {
            const aRes = await createAiAnalysis(dataConnect, {
              organizationId: orgId,
              leadId: selectedProject.leadId,
              projectId: selectedProject.id,
              title: cleanTitle,
              sourceType: 'audio',
              sourceFileName: fileName,
              language,
              provider: settings.provider,
              transcriptionModel: settings.transcriptionModel,
              analysisModel: settings.analysisModel,
              transcriptJson: JSON.stringify(transcript),
              analysisJson: JSON.stringify(analysis),
              createdByName: userName,
            });
            analysisId = aRes.data.aiAnalysis_insert.id;
          }
          await updateMeeting(dataConnect, {
            id: meetingId,
            status: 'completed',
            transcriptJson: JSON.stringify(transcript),
            ...(language !== 'auto' ? { transcriptsJson: JSON.stringify({ [language]: transcript }) } : {}),
            analysisJson: JSON.stringify(analysis),
            summary: (analysis.summary || '').slice(0, 4000),
            analysisId,
            provider: settings.provider,
            transcriptionModel: settings.transcriptionModel,
            analysisModel: settings.analysisModel,
          });
          toast('Recording uploaded & AI analysis complete!', 'success');
        } catch (aiErr) {
          await updateMeeting(dataConnect, {
            id: meetingId,
            status: 'failed',
            errorMessage: aiErr instanceof Error ? aiErr.message : 'AI transcription failed',
          });
          toast(
            aiErr instanceof Error
              ? `Audio saved to Storage, AI failed: ${aiErr.message}`
              : 'Audio saved, AI failed',
            'error',
          );
        }
      } else {
        toast('Recording saved to Firebase Storage', 'success');
      }

      notifySql('meetings', 'analyses');
      onCreated?.(meetingId);
      onClose();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not save meeting', 'error');
    } finally {
      setBusyLabel(null);
    }
  }

  return (
    <Modal
      open={open}
      onClose={() => {
        if (!busyLabel && !recording) onClose();
      }}
      title="New Meeting & AI Capture"
      subtitle="Record directly in browser, upload audio (synced to Firebase Storage), or paste transcript."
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
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-all cursor-pointer ${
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
            <label className="text-xs font-medium text-[var(--text-muted)]">Meeting Title</label>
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
                  <audio controls src={URL.createObjectURL(recordedBlob)} className="w-full" />
                  <Button type="button" size="sm" variant="outline" onClick={() => setRecordedBlob(null)}>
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
              className="h-4 w-4 accent-[#6a2de0]"
            />
            Transcribe &amp; analyze with BYOK AI right after upload
          </label>
        )}

        {busyLabel && (
          <div className="rounded-xl border border-brand/30 bg-brand/10 px-3 py-2 text-xs font-medium text-brand">
            {busyLabel}
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" disabled={recording || Boolean(busyLabel)} onClick={onClose}>
            Cancel
          </Button>
          <Button type="button" disabled={recording || Boolean(busyLabel)} onClick={() => void handleSave()}>
            {busyLabel ? 'Processing…' : tab === 'text' ? 'Save & Analyze' : 'Save Meeting'}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
