import 'server-only';
/**
 * Long-meeting processing on the local Next server: splits the stored audio
 * into ~10 min chunks, transcribes them in parallel, saves every part as soon
 * as it lands (Storage JSON under `processing-jobs/{orgId}/{meetingId}/`), then merges.
 * (Firestore isn't enabled on the project and Data Connect schema changes need a deploy.)
 * The orchestration lives in `chunked-runner.ts` so it can move to the Cloud
 * Functions task queue later; this file only wires storage, ffmpeg and Gemini.
 */
import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, promises as fsp } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { GEMINI_FAST_MODEL, normalizeLanguageKey } from '../../lib/ai/gemini-models.ts';
import { SINGLE_CHUNK_MAX_SECONDS, capSegments, parseTimestamp } from '../../lib/ai/chunking.ts';
import {
  ANALYSIS_SYSTEM_PROMPT,
  GEMINI_ANALYSIS_SCHEMA,
  GEMINI_TRANSCRIPTION_SCHEMA,
  languageLabel,
  transcriptionSystemPrompt,
} from '../../lib/ai/prompts.ts';
import { AI_PROVIDERS, type MeetingAnalysisData, type TranscriptData } from '../../lib/ai/types.ts';
import { generateMeetingInsights } from '../ai/langchain/insights-generator.ts';
import { getStageRun } from '../ai/langchain/stage-tracker.ts';
import type { AuthContext } from '../auth/context.ts';
import { requireOrgPermission } from '../authorization/tenant.ts';
import { geminiCallJson } from '../ai/gemini/client.ts';
import { callJsonWithFallback, transcribeJsonWithFallback } from '../ai/fallback.ts';
import { decideAudioPreFlight } from '../ai/gemini/decisions.ts';
import { convertTranscriptLanguageServer, type ResolvedAiExecutionConfig } from '../ai/provider.ts';
import { gqlWrite } from '../firebase/admin.ts';
import { ApiError } from '../http/errors.ts';
import { publishRealtimeSignal } from '../realtime/signals.ts';
import { syncMeetingArchive } from '../storage/archive.ts';
import { deleteStoragePrefix, downloadStorageObject, uploadStorageObject } from '../storage/gcs.ts';
import { consumeWake, requestWake } from './ai-queue.ts';
import { recordActivity } from './activity.service.ts';
import { resolveServerAiConfigForUser } from './ai.service.ts';
import { generateAsksAfterAnalysis } from './client_asks.service.ts';
import {
  createJobState,
  isJobActive,
  prepareForRetry,
  runChunkJob,
  stitchChunks,
  type ChunkJobState,
  type ChunkNotes,
  type ChunkState,
  type ChunkTranscript,
} from './chunked-runner.ts';
import { getMeetingDetail } from './meeting.service.ts';
import { attachBgMeta, runBackgroundTranslations } from './meeting-pipeline.ts';

const pexec = promisify(execFile);
const FFMPEG = process.env.FFMPEG_PATH || 'ffmpeg';
const FFPROBE = process.env.FFPROBE_PATH || 'ffprobe';
const JOBS_PREFIX = 'processing-jobs';
const STALE_HEARTBEAT_MS = 90_000;
const CHUNK_ATTEMPT_TIMEOUT_MS = 150_000;
const CHUNK_MAX_OUTPUT_TOKENS = 65_536;

type Lang = 'en' | 'hi' | 'hinglish';
type MeetingDto = Awaited<ReturnType<typeof getMeetingDetail>>;

// Survives Next dev hot reloads (module re-evaluation), not a full restart.
const g = globalThis as unknown as { __brieflyChunkJobs?: Map<string, Promise<ChunkJobState>> };
const running = (g.__brieflyChunkJobs ??= new Map());

function jobPrefix(orgId: string, meetingId: string) {
  return `${JOBS_PREFIX}/${orgId}/${meetingId}`;
}

// ---------------------------------------------------------------- audio files

function workDir(meetingId: string): string {
  const dir = path.join(os.tmpdir(), 'briefly-chunks', meetingId);
  mkdirSync(dir, { recursive: true });
  return dir;
}

async function ensureSourceAudio(meeting: Pick<MeetingDto, 'id' | 'audioStoragePath' | 'audioFileName'>): Promise<string> {
  const dir = workDir(meeting.id);
  const ext = path.extname(meeting.audioFileName || meeting.audioStoragePath || '') || '.audio';
  const file = path.join(dir, `source${ext}`);
  const marker = path.join(dir, 'source.path');
  const known = existsSync(marker) ? await fsp.readFile(marker, 'utf8') : '';
  if (existsSync(file) && known === meeting.audioStoragePath) return file;
  const { buffer } = await downloadStorageObject(meeting.audioStoragePath!);
  await fsp.writeFile(file, buffer);
  await fsp.writeFile(marker, meeting.audioStoragePath ?? '');
  return file;
}

export async function probeDurationSeconds(file: string): Promise<number> {
  const { stdout } = await pexec(FFPROBE, ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]);
  const d = Number(String(stdout).trim());
  if (!Number.isFinite(d) || d <= 0) throw new Error('Could not read the audio duration.');
  return d;
}

async function sliceChunk(source: string, chunk: ChunkState): Promise<Buffer> {
  const out = path.join(workDir(`slices-${path.basename(path.dirname(source))}`), `chunk-${chunk.index}-${randomUUID().slice(0, 6)}.mp3`);
  await pexec(FFMPEG, [
    '-y', '-loglevel', 'error',
    '-ss', String(chunk.startSec), '-t', String(Math.max(1, chunk.endSec - chunk.startSec)),
    '-i', source, '-vn', '-ac', '1', '-ar', '16000', '-c:a', 'libmp3lame', '-b:a', '32k', out,
  ], { maxBuffer: 1024 * 1024 });
  const buf = await fsp.readFile(out);
  await fsp.rm(out, { force: true });
  return buf;
}

/**
 * Returns the audio duration when the meeting should use the chunked pipeline
 * (longer than 12 minutes), else null. Uses the stored duration when known.
 */
export async function longAudioDuration(meeting: MeetingDto): Promise<number | null> {
  if (!meeting.audioStoragePath) return null;
  if (process.env.CHUNKED_PIPELINE === 'off') return null;
  const known = Number(meeting.durationSeconds) || 0;
  if (known > 0 && known <= SINGLE_CHUNK_MAX_SECONDS - 30) return null;
  try {
    const file = await ensureSourceAudio(meeting);
    const d = await probeDurationSeconds(file);
    if (d > SINGLE_CHUNK_MAX_SECONDS) return d;
    await fsp.rm(workDir(meeting.id), { recursive: true, force: true }).catch(() => undefined);
    return null;
  } catch {
    return known > SINGLE_CHUNK_MAX_SECONDS ? known : null;
  }
}

// ---------------------------------------------------------------- Gemini steps

function keys(cfg: ResolvedAiExecutionConfig): string[] {
  const chain = cfg.geminiKeys?.filter(Boolean) ?? [];
  return cfg.apiKey && !chain.includes(cfg.apiKey) ? [cfg.apiKey, ...chain] : chain;
}

const NOTES_SCHEMA = {
  type: 'OBJECT',
  properties: {
    summary: { type: 'STRING' },
    keyPoints: { type: 'ARRAY', items: { type: 'STRING' } },
    decisions: { type: 'ARRAY', items: { type: 'STRING' } },
    actionItems: {
      type: 'ARRAY',
      items: { type: 'OBJECT', properties: { task: { type: 'STRING' }, owner: { type: 'STRING' }, dueDate: { type: 'STRING' } }, required: ['task'] },
    },
    requirements: { type: 'ARRAY', items: { type: 'STRING' } },
    risks: { type: 'ARRAY', items: { type: 'STRING' } },
    questions: { type: 'ARRAY', items: { type: 'STRING' } },
    facts: { type: 'ARRAY', items: { type: 'STRING' } },
  },
  required: ['summary', 'keyPoints', 'decisions', 'actionItems'],
};

const NOTES_PROMPT = `You take notes on one part of a long client meeting for a software and digital agency.
Write in clear English (keep names and product terms as spoken). Never invent anything.
Return JSON: summary (2-3 sentences), keyPoints (max 8), decisions, actionItems [{task, owner, dueDate}] (owner/date only if said),
requirements (client asks, mark "(suggested)" when only an idea), risks, questions (open points), facts (budget, dates, deadlines, technologies, integrations, numbers).`;

function arr(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && !!x.trim()) : [];
}

export function buildRunnerDeps(opts: {
  cfg: ResolvedAiExecutionConfig;
  meeting: MeetingDto;
  sourceFile: () => Promise<string>;
  project: { name?: string; description?: string; overview?: string } | null;
}) {
  const { cfg, meeting } = opts;
  const k = keys(cfg);
  return {
    detectLanguage: async (chunk: ChunkState) => {
      const buf = await sliceChunk(await opts.sourceFile(), { ...chunk, endSec: Math.min(chunk.endSec, chunk.startSec + 180) });
      const pre = await decideAudioPreFlight({ keys: k, audioBase64: buf.toString('base64'), mimeType: 'audio/mpeg', requestedLanguage: 'auto' });
      const lang = normalizeLanguageKey(pre.spokenLanguage ?? 'en') as Lang;
      return { hasSpeech: pre.hasSpeech, language: lang };
    },
    transcribeChunk: async (chunk: ChunkState, language: Lang): Promise<TranscriptData> => {
      const buf = await sliceChunk(await opts.sourceFile(), chunk);
      const res = await transcribeJsonWithFallback(() => geminiCallJson<Omit<TranscriptData, 'fullText'>>({
        keys: k,
        model: cfg.transcriptionModel || AI_PROVIDERS.gemini.transcriptionModel,
        system: transcriptionSystemPrompt(language),
        prompt: 'Transcribe this part of a longer meeting recording. Times are from the start of this audio clip.',
        preparedAudio: { inlineBase64: buf.toString('base64'), mimeType: 'audio/mpeg' },
        responseSchema: GEMINI_TRANSCRIPTION_SCHEMA,
        temperature: 0,
        thinkingLevel: 'minimal',
        maxOutputTokens: CHUNK_MAX_OUTPUT_TOKENS,
        attemptTimeoutMs: CHUNK_ATTEMPT_TIMEOUT_MS,
      }), buf, language);
      const segments = Array.isArray(res.data.segments) ? res.data.segments : [];
      const speechSec = chunk.endSec - chunk.startSec;
      if (!segments.length && speechSec > 60 && chunk.attempts < 2) throw new Error('The transcript for this part came back empty.');
      // Completeness: the transcript should reach (close to) the end of the clip. A truncated
      // (MAX_TOKENS) reply fails JSON parsing above; this catches silently skipped tails.
      const last = segments[segments.length - 1];
      const lastSec = last ? (parseTimestamp(last.end) ?? parseTimestamp(last.start) ?? 0) : 0;
      if (segments.length && speechSec - lastSec > 45 && chunk.attempts < 3) {
        throw new Error(`Transcript for this part stopped early (${Math.round(lastSec)}s of ${Math.round(speechSec)}s).`);
      }
      return { language, speakers: res.data.speakers ?? [], segments, fullText: '', voiceAnalysis: res.data.voiceAnalysis };
    },
    summarizeChunk: async (chunk: ChunkState, text: string): Promise<ChunkNotes> => {
      const res = await callJsonWithFallback<Partial<ChunkNotes>>({
        keys: k,
        model: GEMINI_FAST_MODEL,
        system: NOTES_PROMPT,
        prompt: `Meeting: ${meeting.title}\nPart ${chunk.index + 1}. Transcript:\n"""\n${text}\n"""`,
        responseSchema: NOTES_SCHEMA,
        thinkingLevel: 'minimal',
        maxOutputTokens: 4096,
        attemptTimeoutMs: 60_000,
      });
      const d = res.data;
      return {
        summary: typeof d.summary === 'string' ? d.summary : '',
        keyPoints: arr(d.keyPoints),
        decisions: arr(d.decisions),
        actionItems: Array.isArray(d.actionItems) ? d.actionItems.filter((a) => a && typeof a.task === 'string') : [],
        requirements: arr(d.requirements),
        risks: arr(d.risks),
        questions: arr(d.questions),
        facts: arr(d.facts),
      };
    },
    mergeAnalysis: async (
      notes: Array<{ index: number; startSec: number; endSec: number; notes: ChunkNotes }>,
      language: Lang,
    ): Promise<MeetingAnalysisData> => {
      const ctx = [
        opts.project?.name || meeting.projectName ? `Project: ${opts.project?.name || meeting.projectName}` : '',
        meeting.leadName ? `Client / lead: ${meeting.leadName}` : '',
        opts.project?.description ? `Project description: ${opts.project.description}` : '',
        opts.project?.overview ? `Current project overview (from earlier meetings):\n${opts.project.overview}` : '',
      ].filter(Boolean).join('\n');
      const res = await callJsonWithFallback<MeetingAnalysisData>({
        keys: k,
        model: cfg.analysisModel,
        system: ANALYSIS_SYSTEM_PROMPT,
        prompt: `${ctx ? `Context:\n${ctx}\n\n` : ''}Meeting language hint: ${languageLabel(language)}.
This meeting was long, so it was split into consecutive parts and notes were taken for each part (in order).
Combine them into one analysis of the whole meeting. Later parts override earlier ones when they conflict.
Part notes (JSON):
${JSON.stringify(notes.map((n) => ({ part: n.index + 1, from: Math.round(n.startSec / 60) + ' min', to: Math.round(n.endSec / 60) + ' min', ...n.notes })))}`,
        responseSchema: GEMINI_ANALYSIS_SCHEMA,
        thinkingLevel: 'low',
        maxOutputTokens: 16_384,
        attemptTimeoutMs: 120_000,
      });
      return res.data;
    },
  };
}

// ---------------------------------------------------------------- persistence

async function putJson(p: string, v: unknown) {
  await uploadStorageObject(p, Buffer.from(JSON.stringify(v)), 'application/json');
}
async function getJson<T>(p: string): Promise<T | null> {
  try {
    const { buffer } = await downloadStorageObject(p);
    return JSON.parse(buffer.toString('utf8')) as T;
  } catch (err) {
    const code = (err as { code?: number }).code;
    if (code === 404) return null;
    throw err;
  }
}
async function saveState(state: ChunkJobState): Promise<void> {
  await putJson(`${jobPrefix(state.organizationId, state.meetingId)}/state.json`, state);
}
async function readState(orgId: string, meetingId: string): Promise<ChunkJobState | null> {
  return getJson<ChunkJobState>(`${jobPrefix(orgId, meetingId)}/state.json`);
}
async function saveChunkTranscript(orgId: string, meetingId: string, index: number, data: ChunkTranscript) {
  await putJson(`${jobPrefix(orgId, meetingId)}/chunk-${index}.json`, { index, ...data });
}
async function loadChunkTranscripts(orgId: string, meetingId: string, indexes: number[]): Promise<Map<number, ChunkTranscript>> {
  const map = new Map<number, ChunkTranscript>();
  await Promise.all(
    indexes.map(async (i) => {
      let v: ChunkTranscript | null = null;
      for (let a = 1; a <= 3 && !v; a++) {
        v = await getJson<ChunkTranscript>(`${jobPrefix(orgId, meetingId)}/chunk-${i}.json`).catch(() => null);
        if (!v && a < 3) await new Promise((r) => setTimeout(r, 500 * a));
      }
      if (v) map.set(i, { segments: v.segments ?? [], speakers: v.speakers ?? [], voiceAnalysis: v.voiceAnalysis });
    }),
  );
  return map;
}
async function deleteChunkDocs(orgId: string, meetingId: string) {
  // Keeps state.json (small) so the last run's outcome stays visible; drops the part transcripts.
  const state = await readState(orgId, meetingId).catch(() => null);
  const { deleteStorageObject } = await import('../storage/gcs.ts');
  await Promise.all((state?.chunks ?? []).map((c) => deleteStorageObject(`${jobPrefix(orgId, meetingId)}/chunk-${c.index}.json`).catch(() => undefined)));
}
export async function deleteMeetingJobData(orgId: string, meetingId: string) {
  await deleteStoragePrefix(jobPrefix(orgId, meetingId));
}

async function setMeetingStatus(meetingId: string, status: string, errorMessage: string, uid: string) {
  await gqlWrite(
    `mutation ServerChunkSetMeetingStatus($id: UUID!, $status: String!, $msg: String!, $uid: String!) {
      meeting_update(id: $id, data: { status: $status, errorMessage: $msg, updatedByUid: $uid, updatedAt_expr: "request.time" })
    }`,
    { id: meetingId, status, msg: errorMessage, uid },
  );
}

function signal(meeting: MeetingDto, uid: string, extra: Array<'dashboard' | 'analyses'> = []) {
  return publishRealtimeSignal({
    organizationId: meeting.organizationId,
    channels: ['meetings', ...extra],
    entityType: 'meeting',
    entityId: meeting.id,
    projectId: meeting.projectId,
    actorUid: uid,
    source: 'server',
  }).catch(() => undefined);
}

async function finalizeMeeting(opts: {
  cfg: ResolvedAiExecutionConfig;
  meeting: MeetingDto;
  state: ChunkJobState;
  primaryLanguage: Lang;
  transcript: TranscriptData;
  analysis: MeetingAnalysisData | null;
  hasProject: boolean;
}) {
  const { cfg, meeting, state, primaryLanguage, transcript, analysis } = opts;
  const startedAt = new Date().toISOString();
  const row = {
    meetingId: meeting.id,
    organizationId: meeting.organizationId,
    language: primaryLanguage,
    isPrimary: true,
    transcript: attachBgMeta({ ...transcript, segments: capSegments(transcript.segments), language: primaryLanguage } as Record<string, unknown>, {
      pendingLanguages: state.extras.filter((l) => l !== primaryLanguage),
      startedAt,
    }),
    provider: cfg.provider,
    model: cfg.transcriptionModel,
  };
  if (analysis) {
    analysis.insights = await generateMeetingInsights({
      transcript,
      analysis,
      keys: keys(cfg),
      model: cfg.analysisModel,
    }).catch(() => undefined);
    await gqlWrite(
      `mutation ServerChunkFinalizeTx(
        $id: UUID! $orgId: UUID! $leadId: UUID $projectId: UUID $analysisId: UUID! $title: String!
        $sourceFileName: String! $language: String! $provider: String! $txModel: String! $axModel: String!
        $rows: [MeetingTranscript_Data!]! $analysis: Any! $summary: String! $uid: String!
      ) @transaction {
        meetingTranscript_deleteMany(where: { meetingId: { eq: $id } })
        meetingTranscript_insertMany(data: $rows)
        aiAnalysis_insert(data: {
          id: $analysisId organizationId: $orgId leadId: $leadId projectId: $projectId meetingId: $id
          title: $title sourceType: "recording" sourceFileName: $sourceFileName language: $language
          provider: $provider transcriptionModel: $txModel analysisModel: $axModel analysis: $analysis createdByUid: $uid
        })
        meeting_update(id: $id, data: { status: "completed" summary: $summary errorMessage: "" updatedByUid: $uid updatedAt_expr: "request.time" })
      }`,
      {
        id: meeting.id,
        orgId: meeting.organizationId,
        leadId: meeting.leadId,
        projectId: opts.hasProject ? meeting.projectId : null,
        analysisId: randomUUID(),
        title: meeting.title,
        sourceFileName: meeting.audioFileName || '',
        language: primaryLanguage,
        provider: cfg.provider,
        txModel: cfg.transcriptionModel,
        axModel: cfg.analysisModel,
        rows: [row],
        analysis,
        summary: String(analysis.summary ?? '').slice(0, 4000),
        uid: state.uid,
      },
    );
  } else {
    await gqlWrite(
      `mutation ServerChunkFinalizeTranscriptTx($id: UUID!, $rows: [MeetingTranscript_Data!]!, $uid: String!) @transaction {
        meetingTranscript_deleteMany(where: { meetingId: { eq: $id } })
        meetingTranscript_insertMany(data: $rows)
        meeting_update(id: $id, data: { status: "transcribed" errorMessage: "" updatedByUid: $uid updatedAt_expr: "request.time" })
      }`,
      { id: meeting.id, rows: [row], uid: state.uid },
    );
  }
  await recordActivity(meeting.organizationId, {
    action: analysis ? 'meeting.analyzed' : 'meeting.transcribed',
    entityType: 'meeting',
    entityId: meeting.id,
    leadId: meeting.leadId,
    projectId: meeting.projectId,
    actorUid: state.uid,
    summary: `${state.userName} generated the transcript${analysis ? ' & analysis' : ''} for "${meeting.title}" (${Math.round(state.durationSec / 60)} min, ${state.chunks.length} parts)`,
  }).catch(() => undefined);

  if (analysis) {
    void generateAsksAfterAnalysis({
      organizationId: meeting.organizationId,
      meetingId: meeting.id,
      uid: state.uid,
      cfg,
      transcript,
    });
  }

  // Other languages, archive and cleanup continue in the background.
  const targets = state.extras.filter((l) => l !== primaryLanguage);
  void runBackgroundTranslations({
    primaryLanguage,
    primaryTranscript: transcript,
    targets,
    convertLanguage: (segments, target) => convertTranscriptLanguageServer({ cfg, segments, targetLanguage: target }),
    upsertLanguageRow: (langKey, translated) =>
      gqlWrite(
        `mutation ServerChunkUpsertLang($meetingId: UUID!, $orgId: UUID!, $language: String!, $transcript: Any!, $provider: String!, $model: String!) {
          meetingTranscript_upsert(data: { meetingId: $meetingId organizationId: $orgId language: $language isPrimary: false transcript: $transcript provider: $provider model: $model updatedAt_expr: "request.time" })
        }`,
        { meetingId: meeting.id, orgId: meeting.organizationId, language: langKey, transcript: translated, provider: cfg.provider, model: GEMINI_FAST_MODEL },
      ).then(() => undefined),
    updatePrimaryBgMeta: (meta) =>
      gqlWrite(
        `mutation ServerChunkUpsertPrimary($meetingId: UUID!, $orgId: UUID!, $language: String!, $transcript: Any!, $provider: String!, $model: String!) {
          meetingTranscript_upsert(data: { meetingId: $meetingId organizationId: $orgId language: $language isPrimary: true transcript: $transcript provider: $provider model: $model updatedAt_expr: "request.time" })
        }`,
        {
          meetingId: meeting.id,
          orgId: meeting.organizationId,
          language: primaryLanguage,
          transcript: attachBgMeta({ ...transcript, language: primaryLanguage } as Record<string, unknown>, meta),
          provider: cfg.provider,
          model: cfg.transcriptionModel,
        },
      ).then(() => undefined),
    syncArchive: () => syncMeetingArchive(meeting.organizationId, meeting.id),
    onLanguageCompleted: () => signal(meeting, state.uid),
    onBackgroundSettled: () => signal(meeting, state.uid),
  }).catch(() => undefined);
}

// ---------------------------------------------------------------- job control

async function loadProject(meeting: MeetingDto) {
  if (!meeting.projectId) return null;
  const { gqlRead } = await import('../firebase/admin.ts');
  const res = await gqlRead<{ project: { organizationId: string; name: string; description: string; overview: string } | null }>(
    `query ServerChunkProject($id: UUID!) { project(id: $id) { organizationId name description overview } }`,
    { id: meeting.projectId },
  );
  return res.project?.organizationId === meeting.organizationId ? res.project : null;
}

function launch(state: ChunkJobState, meeting: MeetingDto): Promise<ChunkJobState> {
  const existing = running.get(meeting.id);
  if (existing) return existing;
  const p = (async () => {
    const cfg = await resolveServerAiConfigForUser(state.uid, { organizationId: meeting.organizationId });
    const project = state.analyze ? await loadProject(meeting).catch(() => null) : null;
    let sourcePromise: Promise<string> | null = null;
    const sourceFile = () => (sourcePromise ??= ensureSourceAudio(meeting));
    const steps = buildRunnerDeps({ cfg, meeting, sourceFile, project });
    let lastTouch = 0;
    let lastDone = -1;
    const final = await runChunkJob(state, {
      ...steps,
      saveState,
      saveChunkTranscript: (i, d) => saveChunkTranscript(meeting.organizationId, meeting.id, i, d),
      loadChunkTranscripts: async () => {
        // Read the saved plan: the part list can change after language detection (Hindi uses 5 min parts).
        const saved = await readState(meeting.organizationId, meeting.id).catch(() => null);
        const plan = saved?.chunks?.length ? saved.chunks : state.chunks;
        return loadChunkTranscripts(meeting.organizationId, meeting.id, plan.map((c) => c.index));
      },
      finalize: ({ primaryLanguage, transcript, analysis, state: s }) =>
        finalizeMeeting({ cfg, meeting, state: s, primaryLanguage, transcript, analysis, hasProject: Boolean(project) }),
      onChange: async (s) => {
        const done = s.chunks.filter((c) => c.status === 'done').length;
        const now = Date.now();
        if (s.status === 'transcribing' || s.status === 'analyzing') {
          // Keep the meeting fresh (so clients don't treat it as stale) and nudge listeners.
          if (done !== lastDone || now - lastTouch > 60_000) {
            lastDone = done;
            lastTouch = now;
            await setMeetingStatus(meeting.id, s.status, '', s.uid).catch(() => undefined);
            void signal(meeting, s.uid);
          }
        }
      },
      concurrency: 1,
      maxAttempts: 4,
      wakeRequested: () => consumeWake(meeting.id),
    });
    if (final.status === 'failed') {
      await setMeetingStatus(meeting.id, 'failed', final.error, final.uid).catch(() => undefined);
    } else if (final.status === 'completed') {
      await deleteChunkDocs(meeting.organizationId, meeting.id).catch(() => undefined);
      await fsp.rm(workDir(meeting.id), { recursive: true, force: true }).catch(() => undefined);
    }
    void signal(meeting, final.uid, ['dashboard', 'analyses']);
    return final;
  })()
    .catch(async (err) => {
      const cur = (await readState(meeting.organizationId, meeting.id).catch(() => null)) ?? state;
      const failed = { ...cur, status: 'failed' as const, error: (err instanceof Error ? err.message : String(err)).slice(0, 500) };
      await saveState(failed).catch(() => undefined);
      await setMeetingStatus(meeting.id, 'failed', failed.error, cur.uid).catch(() => undefined);
      void signal(meeting, cur.uid);
      return failed;
    })
    .finally(() => running.delete(meeting.id));
  running.set(meeting.id, p);
  return p;
}

export async function startChunkedJob(opts: {
  ctx: Pick<AuthContext, 'uid' | 'name'>;
  meeting: MeetingDto;
  durationSec: number;
  language: 'auto' | Lang;
  extras: Lang[];
  analyze: boolean;
}): Promise<ChunkJobState> {
  const current = await readState(opts.meeting.organizationId, opts.meeting.id).catch(() => null);
  if (current && isJobActive(current) && running.has(opts.meeting.id)) return current;
  const state = createJobState({
    jobId: randomUUID(),
    meetingId: opts.meeting.id,
    organizationId: opts.meeting.organizationId,
    uid: opts.ctx.uid,
    userName: opts.ctx.name || 'A team member',
    requestedLanguage: opts.language,
    extras: opts.extras,
    analyze: opts.analyze,
    durationSec: opts.durationSec,
  });
  await deleteChunkDocs(opts.meeting.organizationId, opts.meeting.id).catch(() => undefined);
  await saveState(state);
  await setMeetingStatus(opts.meeting.id, 'transcribing', '', opts.ctx.uid);
  void launch(state, opts.meeting);
  return state;
}

/** True while a long-meeting chunked run is live (in this process, or with a fresh heartbeat elsewhere). */
export async function hasActiveChunkedJob(organizationId: string, meetingId: string): Promise<boolean> {
  if (running.has(meetingId)) return true;
  const state = await readState(organizationId, meetingId).catch(() => null);
  if (!state || !isJobActive(state)) return false;
  const beat = Date.parse(state.heartbeatAt || state.updatedAt || '') || 0;
  return Date.now() - beat < STALE_HEARTBEAT_MS;
}

/** Resolves when the meeting's chunked job (if any) finishes in this process. */
export async function waitForChunkedJob(meetingId: string): Promise<ChunkJobState | null> {
  const p = running.get(meetingId);
  return p ? p : null;
}

function maybeResume(state: ChunkJobState | null, meeting: MeetingDto): ChunkJobState | null {
  if (!state || !isJobActive(state) || running.has(meeting.id)) return state;
  const beat = Date.parse(state.heartbeatAt || state.updatedAt || '') || 0;
  if (Date.now() - beat < STALE_HEARTBEAT_MS) return state;
  // The server restarted mid-job: continue from the saved parts.
  void launch(prepareForRetry(state), meeting);
  return state;
}

export async function getMeetingProgress(ctx: AuthContext, organizationId: string, meetingId: string) {
  const meeting = await getMeetingDetail(ctx, organizationId, meetingId);
  const aiStage = getStageRun('meeting', meetingId);
  const state = maybeResume(await readState(organizationId, meetingId), meeting);
  if (!state || state.organizationId !== organizationId) return { job: null, aiStage };
  const transcripts: Map<number, ChunkTranscript> =
    state.status === 'completed'
      ? new Map()
      : await loadChunkTranscripts(organizationId, meetingId, state.chunks.filter((c) => c.status === 'done').map((c) => c.index));
  const done = state.chunks.filter((c) => c.status === 'done').length;
  const parts = state.chunks.map((c) => ({
    index: c.index,
    startSec: c.startSec,
    endSec: c.endSec,
    status: c.status,
    attempts: c.attempts,
    nextAttemptAt: c.nextAttemptAt ?? null,
    error: c.error ?? '',
    notes: c.notes ?? null,
  }));
  const notes = state.chunks.map((c) => c.notes).filter((n): n is ChunkNotes => !!n);
  return {
    job: {
      jobId: state.jobId,
      status: state.status,
      active: isJobActive(state) ,
      total: state.chunks.length,
      done,
      failed: state.chunks.filter((c) => c.status === 'failed').length,
      queued: state.chunks.filter((c) => c.status === 'queued').length,
      nextAttemptAt: state.nextAttemptAt ?? null,
      durationSec: state.durationSec,
      language: state.primaryLanguage ?? state.requestedLanguage,
      analysisStatus: state.analysisStatus,
      error: state.error,
      quota: Boolean(state.quota),
      createdAt: state.createdAt,
      updatedAt: state.updatedAt,
      completedAt: state.completedAt ?? null,
      label: progressLabel(state, done),
    },
    parts,
    // Finished parts in order, overlap removed (gaps where a part is still running).
    segments: stitchChunks(state.chunks.filter((c) => transcripts.has(c.index)), transcripts),
    keyPoints: notes.flatMap((n) => n.keyPoints).slice(0, 60),
    decisions: notes.flatMap((n) => n.decisions).slice(0, 40),
    actionItems: notes.flatMap((n) => n.actionItems).slice(0, 40),
    aiStage,
  };
}

function progressLabel(s: ChunkJobState, done: number): string {
  const total = s.chunks.length;
  if (s.status === 'completed') return 'Done';
  if (s.status === 'failed') return s.error || 'Processing failed';
  if (isJobActive(s) && s.quota && s.nextAttemptAt) return 'AI limit reached — parts are queued and will continue automatically';
  if (s.status === 'analyzing') return s.analyze ? 'Writing the final summary…' : 'Saving the transcript…';
  if (s.status === 'queued') return 'Starting…';
  return `Transcribing part ${Math.min(done + 1, total)} of ${total}`;
}

export async function retryMeetingJob(ctx: AuthContext, organizationId: string, meetingId: string) {
  await requireOrgPermission(ctx, organizationId, 'meetings.record');
  const meeting = await getMeetingDetail(ctx, organizationId, meetingId);
  const state = await readState(organizationId, meetingId);
  if (!state || state.organizationId !== organizationId) throw new ApiError(404, 'NOT_FOUND', 'No long-meeting job to retry.');
  if (running.has(meetingId)) {
    requestWake(meetingId); // "retry now": skip the countdown of queued parts
    return getMeetingProgress(ctx, organizationId, meetingId);
  }
  if (state.status === 'completed') throw new ApiError(400, 'BAD_REQUEST', 'This job already finished.');
  const next = prepareForRetry({ ...state, uid: ctx.uid, userName: ctx.name || state.userName });
  await saveState(next);
  await setMeetingStatus(meetingId, 'transcribing', '', ctx.uid);
  void launch(next, meeting);
  return getMeetingProgress(ctx, organizationId, meetingId);
}

/**
 * Background resume: finds saved jobs of this server that are still active but have no live
 * heartbeat (the server restarted, or the job died) and continues their queue. Called from the
 * interval timer, so queued parts keep going even when nobody is polling.
 */
export async function resumeStalledMeetingJobs(states: Array<{ organizationId: string; meetingId: string }>): Promise<number> {
  let n = 0;
  const { getMeetingForJob } = await import('./meeting.service.ts');
  for (const ref of states) {
    if (running.has(ref.meetingId)) continue;
    const state = await readState(ref.organizationId, ref.meetingId).catch(() => null);
    if (!state || !isJobActive(state)) continue;
    const beat = Date.parse(state.heartbeatAt || state.updatedAt || '') || 0;
    if (Date.now() - beat < STALE_HEARTBEAT_MS) continue;
    const meeting = await getMeetingForJob(ref.organizationId, ref.meetingId).catch(() => null);
    if (!meeting) continue;
    void launch(prepareForRetry(state), meeting);
    n++;
  }
  return n;
}
