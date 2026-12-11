'use client';

/**
 * "Edit PDF" entry points for meetings, projects and plans: open the saved document for a
 * (source, audience, language) or build it from the AI notes the first time.
 */

import type { MeetingAnalysisData } from '@/lib/ai/types';
import { apiGet } from '@/lib/api/client';
import { brieflyApi } from '@/lib/briefly/api';
import { formatDate } from '@/lib/formatters';
import { meetingPdfInput, PDF_BRAND, planPdfParams } from '@/lib/pdf/actions';
import type { DocLanguage } from '@/lib/pdf/labels';
import type { ProjectPlanRecord } from '@/lib/plans/types';
import type { DocAudience, DocScopeKind } from '@/lib/pdfdoc/types';

interface TranscriptLike {
  language?: string;
  fullText: string;
}

export async function openMeetingPdfDocument(opts: {
  orgId: string;
  meetingId: string;
  projectId?: string | null;
  audience: DocAudience;
  language: DocLanguage;
  title: string;
  subtitle: string;
  analysis: MeetingAnalysisData | Record<string, unknown> | null | undefined;
  summary?: string;
  primaryTranscript?: TranscriptLike | null;
  transcripts?: Partial<Record<string, TranscriptLike>> | null;
}): Promise<string> {
  const { openMeetingDocument } = await import('@/lib/pdfdoc/editor/api');
  return openMeetingDocument({
    orgId: opts.orgId,
    meetingId: opts.meetingId,
    projectId: opts.projectId ?? null,
    audience: opts.audience,
    language: opts.language,
    brand: PDF_BRAND,
    title: opts.title,
    subtitle: opts.subtitle,
    content: meetingPdfInput(opts),
  });
}

export async function openPlanPdfDocument(opts: {
  orgId: string;
  plan: ProjectPlanRecord;
  projectName?: string;
  audience: DocAudience;
  language: DocLanguage;
}): Promise<string> {
  const p = planPdfParams({ language: opts.language, plan: opts.plan, projectName: opts.projectName });
  const { openPlanDocument } = await import('@/lib/pdfdoc/editor/api');
  return openPlanDocument({
    orgId: opts.orgId,
    planId: opts.plan.id,
    projectId: opts.plan.projectId,
    audience: opts.audience,
    language: opts.language,
    brand: PDF_BRAND,
    title: p.title,
    subtitle: p.subtitle,
    projectName: opts.projectName,
    version: opts.plan.version,
    plan: p.data,
    translate: p.translate,
  });
}

/** The part of a recorded session (meeting) a document needs. */
export interface SessionLike {
  id: string;
  title: string;
  projectId: string | null;
  projectName?: string;
  createdAt: string;
  summary?: string;
  analysis: Record<string, unknown> | null;
  transcript?: TranscriptLike | null;
  transcripts?: Partial<Record<string, TranscriptLike>> | null;
}

/** The part of a project a document needs. */
export interface ProjectLike {
  id: string;
  name: string;
  leadName?: string;
  description?: string;
  timeline?: string;
  budget?: number | null;
  currency?: string;
  overview?: string;
}

export function openSessionPdfDocument(opts: { orgId: string; session: SessionLike; audience: DocAudience; language: DocLanguage }): Promise<string> {
  const s = opts.session;
  return openMeetingPdfDocument({
    orgId: opts.orgId,
    meetingId: s.id,
    projectId: s.projectId,
    audience: opts.audience,
    language: opts.language,
    title: s.title,
    subtitle: [s.projectName, formatDate(s.createdAt)].filter(Boolean).join(' · '),
    analysis: s.analysis,
    summary: s.summary,
    primaryTranscript: s.transcript,
    transcripts: s.transcripts,
  });
}

/** One document for the whole project: an overview plus every meeting (newest first, like the project page). */
export async function openProjectPdfDocument(opts: {
  orgId: string;
  project: ProjectLike;
  sessions: ReadonlyArray<SessionLike>;
  audience: DocAudience;
  language: DocLanguage;
}): Promise<string> {
  const { openProjectDocument } = await import('@/lib/pdfdoc/editor/api');
  const p = opts.project;
  return openProjectDocument({
    orgId: opts.orgId,
    projectId: p.id,
    audience: opts.audience,
    language: opts.language,
    brand: PDF_BRAND,
    content: {
      projectName: p.name,
      order: 'newest',
      overview: {
        clientName: p.leadName,
        description: p.description,
        timeline: p.timeline,
        budget: p.budget ?? null,
        currency: p.currency,
        internalOverview: p.overview,
      },
      meetings: opts.sessions.map((s) => ({
        meetingId: s.id,
        title: s.title,
        dateLabel: formatDate(s.createdAt),
        createdAt: s.createdAt,
        content: meetingPdfInput({ language: opts.language, analysis: s.analysis, summary: s.summary, primaryTranscript: s.transcript, transcripts: s.transcripts }),
      })),
    },
  });
}

/**
 * Opens another version of a document (other audience and/or language) from inside the
 * editor, fetching the source and building it the first time.
 */
export async function openDocumentVariant(opts: {
  orgId: string;
  scope: { kind: DocScopeKind; id: string };
  projectId?: string | null;
  audience: DocAudience;
  language: DocLanguage;
}): Promise<string> {
  const { findDocument } = await import('@/lib/pdfdoc/editor/api');
  const found = await findDocument(opts.orgId, opts.scope.kind, opts.scope.id, opts.audience, opts.language);
  if (found) return found;
  const org = `/organizations/${opts.orgId}`;
  if (opts.scope.kind === 'meeting') {
    const session = await brieflyApi.session(opts.orgId, opts.scope.id);
    return openSessionPdfDocument({ orgId: opts.orgId, session, audience: opts.audience, language: opts.language });
  }
  if (opts.scope.kind === 'project') {
    const [project, sessions] = await Promise.all([apiGet<ProjectLike>(`${org}/projects/${opts.scope.id}`), brieflyApi.projectSessions(opts.orgId, opts.scope.id)]);
    return openProjectPdfDocument({ orgId: opts.orgId, project, sessions: sessions.items, audience: opts.audience, language: opts.language });
  }
  if (!opts.projectId) throw new Error('This plan document is not linked to a project, so the other version cannot be built.');
  const [plan, project] = await Promise.all([
    brieflyApi.plan(opts.orgId, opts.projectId, opts.scope.id),
    apiGet<ProjectLike>(`${org}/projects/${opts.projectId}`).catch(() => null),
  ]);
  return openPlanPdfDocument({ orgId: opts.orgId, plan, projectName: project?.name, audience: opts.audience, language: opts.language });
}
