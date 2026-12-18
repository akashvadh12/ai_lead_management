import 'server-only';
/**
 * Service for Meeting Gaps, Improvement Suggestions, Client Follow-Up Q&A,
 * Extra Remarks, and the Public Shareable Client Q&A Portal.
 */
import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import type { MeetingAnalysisData, MeetingInsightsData, TranscriptData } from '../../lib/ai/types.ts';
import type { AuthContext } from '../auth/context.ts';
import { requireOrgMembership, requireOrgPermission } from '../authorization/tenant.ts';
import {
  generateMeetingInsights,
  normalizeMeetingInsights,
} from '../ai/langchain/insights-generator.ts';
import { gqlRead, gqlWrite } from '../firebase/admin.ts';
import { ApiError } from '../http/errors.ts';
import { publishRealtimeSignal } from '../realtime/signals.ts';
import { downloadStorageObject, uploadStorageObject } from '../storage/gcs.ts';
import { resolveServerAiConfigForUser } from './ai.service.ts';
import { getMeetingDetail } from './meeting.service.ts';

export const updateMeetingInsightsSchema = z.object({
  gaps: z
    .array(
      z.object({
        id: z.string().min(1),
        title: z.string().trim().min(1).max(300),
        detail: z.string().trim().max(2000).default(''),
        severity: z.enum(['high', 'medium', 'low']).default('medium'),
        includeInPdf: z.boolean().optional().default(true),
      }),
    )
    .max(30),
  improvements: z
    .array(
      z.object({
        id: z.string().min(1),
        title: z.string().trim().min(1).max(300),
        detail: z.string().trim().max(2000).default(''),
        impact: z.string().trim().max(500).optional().default(''),
        includeInPdf: z.boolean().optional().default(true),
      }),
    )
    .max(30),
  followUpQuestions: z
    .array(
      z.object({
        id: z.string().min(1),
        question: z.string().trim().min(1).max(1000),
        reason: z.string().trim().max(500).optional().default(''),
        category: z.string().trim().max(80).optional().default('Scope'),
        answer: z.string().trim().max(4000).optional().default(''),
        remarks: z.string().trim().max(2000).optional().default(''),
        answeredBy: z.enum(['team', 'client']).optional(),
        answeredAt: z.string().optional(),
        includeInPdf: z.boolean().optional().default(true),
      }),
    )
    .max(40),
  clientExtraRemarks: z.string().trim().max(5000).optional().default(''),
  pdfOptions: z.object({
    includeGaps: z.boolean().default(true),
    includeImprovements: z.boolean().default(true),
    includeUnansweredQuestions: z.boolean().default(true),
    includeAnsweredQa: z.boolean().default(true),
  }),
});

export const publicQaSubmitSchema = z.object({
  answers: z
    .array(
      z.object({
        id: z.string().min(1),
        answer: z.string().trim().max(4000).default(''),
        remarks: z.string().trim().max(2000).optional().default(''),
      }),
    )
    .max(40),
  clientExtraRemarks: z.string().trim().max(5000).optional().default(''),
  clientName: z.string().trim().max(120).optional().default(''),
});

interface LatestAnalysisRow {
  id: string;
  organizationId: string;
  meetingId: string;
  projectId: string | null;
  title: string;
  analysis: Record<string, unknown> | null;
}

interface QaShareRecord {
  token: string;
  organizationId: string;
  meetingId: string;
  analysisId: string;
  createdByUid: string;
  createdAt: string;
}

const qaLinkPath = (token: string) => `qa-links/${token}.json`;

export async function loadLatestAnalysisRow(meetingId: string): Promise<LatestAnalysisRow | null> {
  const res = await gqlRead<{ aiAnalyses: LatestAnalysisRow[] }>(
    `query ServerLatestMeetingAnalysis($meetingId: UUID!) {
      aiAnalyses(where: { meetingId: { eq: $meetingId } }, orderBy: [{ createdAt: DESC }], limit: 1) {
        id
        organizationId
        meetingId
        projectId
        title
        analysis
      }
    }`,
    { meetingId },
  );
  return res.aiAnalyses?.[0] ?? null;
}

export async function saveAnalysisJson(analysisId: string, analysis: Record<string, unknown>): Promise<void> {
  await gqlWrite(
    `mutation ServerUpdateAiAnalysisJson($id: UUID!, $analysis: Any!) {
      aiAnalysis_update(id: $id, data: { analysis: $analysis })
    }`,
    { id: analysisId, analysis },
  );
}

export async function updateMeetingInsights(
  ctx: AuthContext,
  organizationId: string,
  meetingId: string,
  rawBody: unknown,
): Promise<{ insights: MeetingInsightsData }> {
  await requireOrgPermission(ctx, organizationId, 'meetings.record');
  const parsed = updateMeetingInsightsSchema.parse(rawBody);
  const row = await loadLatestAnalysisRow(meetingId);
  if (!row || row.organizationId !== organizationId) {
    throw new ApiError(404, 'NOT_FOUND', 'No AI analysis found for this meeting yet.');
  }

  const currentAnalysis = (row.analysis ?? {}) as Record<string, unknown>;
  const prevInsights = normalizeMeetingInsights(currentAnalysis.insights);
  const now = new Date().toISOString();

  const mergedQuestions = parsed.followUpQuestions.map((q) => {
    const prev = prevInsights.followUpQuestions.find((p) => p.id === q.id);
    const hasAnswer = Boolean(q.answer?.trim());
    const answerChanged = hasAnswer && q.answer?.trim() !== (prev?.answer ?? '').trim();
    return {
      ...q,
      answeredBy: hasAnswer ? (answerChanged ? 'team' : q.answeredBy ?? prev?.answeredBy ?? 'team') : undefined,
      answeredAt: hasAnswer ? (answerChanged ? now : q.answeredAt ?? prev?.answeredAt ?? now) : undefined,
    };
  });

  const insights: MeetingInsightsData = normalizeMeetingInsights({
    ...parsed,
    followUpQuestions: mergedQuestions,
    qaShareToken: prevInsights.qaShareToken,
    generatedAt: prevInsights.generatedAt ?? now,
  });

  await saveAnalysisJson(row.id, { ...currentAnalysis, insights });
  void publishRealtimeSignal({
    organizationId,
    channels: ['meetings', 'analyses'],
    entityType: 'meeting',
    entityId: meetingId,
    projectId: row.projectId,
    actorUid: ctx.uid,
    source: 'server',
  });
  return { insights };
}

export async function generateMeetingInsightsForMeeting(
  ctx: AuthContext,
  organizationId: string,
  meetingId: string,
): Promise<{ insights: MeetingInsightsData }> {
  await requireOrgPermission(ctx, organizationId, 'meetings.record');
  const meeting = await getMeetingDetail(ctx, organizationId, meetingId);
  const row = await loadLatestAnalysisRow(meetingId);
  if (!row || row.organizationId !== organizationId || !row.analysis) {
    throw new ApiError(400, 'BAD_REQUEST', 'Generate the meeting transcript & analysis before running Gaps & Improvements.');
  }

  const transcript = (meeting.transcript ?? null) as TranscriptData | null;
  if (!transcript?.fullText?.trim()) {
    throw new ApiError(400, 'BAD_REQUEST', 'Meeting transcript is required to identify gaps and improvements.');
  }

  const cfg = await resolveServerAiConfigForUser(ctx.uid, { organizationId });
  const keys = cfg.geminiKeys?.length ? cfg.geminiKeys : [cfg.apiKey];
  const prev = normalizeMeetingInsights(row.analysis.insights);

  const generated = await generateMeetingInsights({
    transcript,
    analysis: row.analysis as unknown as MeetingAnalysisData,
    keys,
    model: cfg.analysisModel,
  });

  // Preserve any existing answered questions, client remarks, and share token.
  const answeredExisting = prev.followUpQuestions.filter((q) => Boolean(q.answer?.trim()));
  const mergedQuestions = [
    ...answeredExisting,
    ...generated.followUpQuestions.filter(
      (g) => !answeredExisting.some((a) => a.question.toLowerCase() === g.question.toLowerCase()),
    ),
  ];

  const insights: MeetingInsightsData = normalizeMeetingInsights({
    ...generated,
    followUpQuestions: mergedQuestions,
    clientExtraRemarks: prev.clientExtraRemarks || '',
    pdfOptions: prev.pdfOptions,
    qaShareToken: prev.qaShareToken,
  });

  // Re-read: client ask cards may have been saved while the AI was working.
  const latest = await loadLatestAnalysisRow(meetingId);
  await saveAnalysisJson(row.id, { ...(latest?.id === row.id ? latest.analysis : row.analysis), insights });
  void publishRealtimeSignal({
    organizationId,
    channels: ['meetings', 'analyses'],
    entityType: 'meeting',
    entityId: meetingId,
    projectId: row.projectId,
    actorUid: ctx.uid,
    source: 'server',
  });
  return { insights };
}

export async function createOrGetQaShareLink(
  ctx: AuthContext,
  organizationId: string,
  meetingId: string,
): Promise<{ token: string; path: string }> {
  await requireOrgMembership(ctx, organizationId);
  const row = await loadLatestAnalysisRow(meetingId);
  if (!row || row.organizationId !== organizationId) {
    throw new ApiError(404, 'NOT_FOUND', 'No AI analysis found for this meeting yet.');
  }

  const currentAnalysis = (row.analysis ?? {}) as Record<string, unknown>;
  const insights = normalizeMeetingInsights(currentAnalysis.insights);

  if (insights.qaShareToken) {
    return { token: insights.qaShareToken, path: `/qa/${insights.qaShareToken}` };
  }

  const token = randomBytes(18).toString('base64url');
  const record: QaShareRecord = {
    token,
    organizationId,
    meetingId,
    analysisId: row.id,
    createdByUid: ctx.uid,
    createdAt: new Date().toISOString(),
  };

  await uploadStorageObject(
    qaLinkPath(token),
    Buffer.from(JSON.stringify(record)),
    'application/json',
  );

  const nextInsights: MeetingInsightsData = { ...insights, qaShareToken: token };
  await saveAnalysisJson(row.id, { ...currentAnalysis, insights: nextInsights });

  return { token, path: `/qa/${token}` };
}

async function readQaShareRecord(token: string): Promise<QaShareRecord | null> {
  if (!/^[A-Za-z0-9_-]{12,64}$/.test(token)) return null;
  try {
    const { buffer } = await downloadStorageObject(qaLinkPath(token));
    return JSON.parse(buffer.toString('utf8')) as QaShareRecord;
  } catch (err) {
    if ((err as { code?: number }).code === 404) return null;
    throw err;
  }
}

export async function getPublicQaByToken(token: string) {
  const record = await readQaShareRecord(token);
  if (!record) throw new ApiError(404, 'NOT_FOUND', 'This Q&A link is invalid or has expired.');

  const row = await loadLatestAnalysisRow(record.meetingId);
  if (!row || row.organizationId !== record.organizationId) {
    throw new ApiError(404, 'NOT_FOUND', 'Meeting details are no longer available.');
  }

  const analysis = (row.analysis ?? {}) as Record<string, unknown>;
  const insights = normalizeMeetingInsights(analysis.insights);

  return {
    meetingTitle: String(analysis.title || row.title || 'Project Follow-Up'),
    summary: String(analysis.summary || ''),
    questions: insights.followUpQuestions.map((q) => ({
      id: q.id,
      question: q.question,
      reason: q.reason ?? '',
      category: q.category ?? 'Scope',
      answer: q.answer ?? '',
      remarks: q.remarks ?? '',
    })),
    clientExtraRemarks: insights.clientExtraRemarks ?? '',
  };
}

export async function submitPublicQaByToken(token: string, rawBody: unknown) {
  const record = await readQaShareRecord(token);
  if (!record) throw new ApiError(404, 'NOT_FOUND', 'This Q&A link is invalid or has expired.');

  const parsed = publicQaSubmitSchema.parse(rawBody);
  const row = await loadLatestAnalysisRow(record.meetingId);
  if (!row || row.organizationId !== record.organizationId) {
    throw new ApiError(404, 'NOT_FOUND', 'Meeting details are no longer available.');
  }

  const currentAnalysis = (row.analysis ?? {}) as Record<string, unknown>;
  const prev = normalizeMeetingInsights(currentAnalysis.insights);
  const byId = new Map(parsed.answers.map((a) => [a.id, a]));
  const now = new Date().toISOString();

  const updatedQuestions = prev.followUpQuestions.map((q) => {
    const incoming = byId.get(q.id);
    if (!incoming) return q;
    const answer = incoming.answer.trim();
    const remarks = incoming.remarks?.trim() ?? q.remarks ?? '';
    return {
      ...q,
      answer,
      remarks,
      answeredBy: answer ? ('client' as const) : q.answeredBy,
      answeredAt: answer ? now : q.answeredAt,
      includeInPdf: true,
    };
  });

  const extraRemarks = parsed.clientExtraRemarks.trim()
    ? parsed.clientName.trim()
      ? `${parsed.clientExtraRemarks.trim()} (— ${parsed.clientName.trim()})`
      : parsed.clientExtraRemarks.trim()
    : prev.clientExtraRemarks ?? '';

  const nextInsights: MeetingInsightsData = {
    ...prev,
    followUpQuestions: updatedQuestions,
    clientExtraRemarks: extraRemarks,
    pdfOptions: {
      ...prev.pdfOptions,
      includeAnsweredQa: true,
    },
  };

  await saveAnalysisJson(row.id, { ...currentAnalysis, insights: nextInsights });
  void publishRealtimeSignal({
    organizationId: record.organizationId,
    channels: ['meetings', 'analyses'],
    entityType: 'meeting',
    entityId: record.meetingId,
    projectId: row.projectId,
    actorUid: 'client',
    source: 'server',
  });

  return { ok: true, answeredCount: updatedQuestions.filter((q) => Boolean(q.answer?.trim())).length };
}
