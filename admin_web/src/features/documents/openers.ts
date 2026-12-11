'use client';

/** "Edit PDF" entry points for meetings and plans: open the saved document or create it from today's PDF content. */

import type { MeetingAnalysisData } from '@/lib/ai/types';
import { meetingPdfInput, PDF_BRAND, planPdfParams } from '@/lib/pdf/actions';
import type { DocLanguage } from '@/lib/pdf/labels';
import type { ProjectPlanRecord } from '@/lib/plans/types';
import type { DocAudience } from '@/lib/pdfdoc/types';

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
