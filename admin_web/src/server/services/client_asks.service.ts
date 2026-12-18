import 'server-only';
/**
 * Writes client ask cards onto a meeting's latest analysis: in the background after processing,
 * or on demand for older meetings.
 */
import type { ClientAsksData, TranscriptData } from '../../lib/ai/types.ts';
import { callJsonWithFallback } from '../ai/fallback.ts';
import { isAsksGenerating, runClientAsks } from '../ai/client-asks/core.ts';
import type { ResolvedAiExecutionConfig } from '../ai/provider.ts';
import type { AuthContext } from '../auth/context.ts';
import { requireOrgPermission } from '../authorization/tenant.ts';
import { ApiError } from '../http/errors.ts';
import { publishRealtimeSignal } from '../realtime/signals.ts';
import { resolveServerAiConfigForUser } from './ai.service.ts';
import { loadLatestAnalysisRow, saveAnalysisJson } from './meeting_insights.service.ts';
import { getMeetingDetail } from './meeting.service.ts';

interface Run {
  organizationId: string;
  meetingId: string;
  uid: string;
  cfg: ResolvedAiExecutionConfig;
  transcript: TranscriptData;
  context?: string;
}

/** Re-reads the analysis before writing so answers saved in the meantime are kept. */
async function writeAsks(run: Run, next: (prev: ClientAsksData | undefined) => ClientAsksData): Promise<ClientAsksData> {
  const row = await loadLatestAnalysisRow(run.meetingId);
  if (!row || row.organizationId !== run.organizationId) {
    throw new ApiError(404, 'NOT_FOUND', 'No AI analysis found for this meeting yet.');
  }
  const analysis = (row.analysis ?? {}) as Record<string, unknown>;
  const clientAsks = next(analysis.clientAsks as ClientAsksData | undefined);
  await saveAnalysisJson(row.id, { ...analysis, clientAsks });
  void publishRealtimeSignal({
    organizationId: run.organizationId,
    channels: ['meetings', 'analyses'],
    entityType: 'meeting',
    entityId: run.meetingId,
    projectId: row.projectId,
    actorUid: run.uid,
    source: 'server',
  }).catch(() => undefined);
  return clientAsks;
}

async function buildClientAsks(run: Run): Promise<ClientAsksData> {
  const startedAt = new Date().toISOString();
  await writeAsks(run, (prev) => ({ ...prev, asks: prev?.asks ?? [], status: 'generating', startedAt, error: '' }));
  try {
    const keys = run.cfg.geminiKeys?.length ? run.cfg.geminiKeys : [run.cfg.apiKey];
    const { asks, missed } = await runClientAsks({
      segments: run.transcript.segments ?? [],
      fullText: run.transcript.fullText ?? '',
      context: run.context,
      call: async ({ system, prompt, schema, maxOutputTokens }) => {
        const res = await callJsonWithFallback<unknown>({
          keys,
          model: run.cfg.analysisModel,
          system,
          prompt,
          responseSchema: schema,
          thinkingLevel: 'low',
          maxOutputTokens,
          attemptTimeoutMs: 120_000,
        });
        return res.data;
      },
    });
    return await writeAsks(run, () => ({ status: 'ready', asks, missed, generatedAt: new Date().toISOString() }));
  } catch (err) {
    const error = (err instanceof Error ? err.message : 'Could not create the cards.').slice(0, 300);
    await writeAsks(run, (prev) => ({ ...prev, asks: prev?.asks ?? [], status: 'failed', error }));
    throw err;
  }
}

/** Background variant: a failure is stored on the meeting and never affects processing. */
export async function generateAsksAfterAnalysis(run: Run): Promise<void> {
  await buildClientAsks(run).catch((err) => console.error('[client-asks]', run.meetingId, err));
}

export async function generateClientAsksForMeeting(
  ctx: AuthContext,
  organizationId: string,
  meetingId: string,
): Promise<{ clientAsks: ClientAsksData }> {
  await requireOrgPermission(ctx, organizationId, 'meetings.record');
  const meeting = await getMeetingDetail(ctx, organizationId, meetingId);
  const current = (meeting.analysis as { clientAsks?: ClientAsksData } | null)?.clientAsks;
  if (current && isAsksGenerating(current)) return { clientAsks: current };
  const transcript = (meeting.transcript ?? null) as TranscriptData | null;
  if (!meeting.analysis || !transcript?.fullText?.trim()) {
    throw new ApiError(400, 'BAD_REQUEST', 'Generate the meeting transcript & analysis first.');
  }
  const context = [
    meeting.projectName ? `Project: ${meeting.projectName}` : '',
    meeting.leadName ? `Client / lead: ${meeting.leadName}` : '',
  ].filter(Boolean).join('\n');
  const cfg = await resolveServerAiConfigForUser(ctx.uid, { organizationId });
  return { clientAsks: await buildClientAsks({ organizationId, meetingId, uid: ctx.uid, cfg, transcript, context }) };
}
