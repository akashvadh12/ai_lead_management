'use client';

/**
 * Prints meeting and plan PDFs through the page-document engine (behind `isPageDocPdfEnabled`).
 * Same content and translation flow as lib/pdf/actions.ts, plus the client/team audience.
 */

import { translateTexts } from '../pdf/client.ts';
import { pdfLabels, type DocLanguage } from '../pdf/labels.ts';
import type { MeetingPdfInput } from '../pdf/meeting.ts';
import { buildPlanPdfSections } from '../pdf/plan.ts';
import { collectTexts } from '../pdf/translate.ts';
import type { ProjectPlanData } from '../plans/types.ts';
import { buildMeetingAudienceSections, meetingPageDoc, planPageDoc } from './convert.ts';
import { printPageDocInFrame, withFontMeasurer } from './print.ts';
import type { DocAudience } from './types.ts';

export async function printMeetingPageDoc(opts: {
  meetingId: string;
  audience: DocAudience;
  language: DocLanguage;
  brand: string;
  title: string;
  subtitle?: string;
  content: MeetingPdfInput;
  /** Print the transcript section (off by default). */
  includeTranscripts?: boolean;
}): Promise<void> {
  let translations: Record<string, string> | null = null;
  // The analysis is always written in English, so every other language needs a translation.
  if (opts.language !== 'en') {
    const labels = pdfLabels(opts.language);
    const { texts } = collectTexts((tr) => buildMeetingAudienceSections(opts.content, labels, opts.language, opts.audience, tr));
    if (Object.keys(texts).length) translations = await translateTexts(texts, opts.language);
  }
  const doc = await withFontMeasurer((measurer) =>
    meetingPageDoc(
      {
        id: `meeting-${opts.meetingId}-${opts.audience}-${opts.language}`,
        meetingId: opts.meetingId,
        audience: opts.audience,
        language: opts.language,
        brand: opts.brand,
        title: opts.title,
        subtitle: opts.subtitle,
        content: opts.content,
        translations,
        showTranscripts: opts.includeTranscripts === true,
      },
      { measurer },
    ),
  );
  await printPageDocInFrame(doc);
}

export async function printPlanPageDoc(opts: {
  planId: string;
  audience: DocAudience;
  language: DocLanguage;
  brand: string;
  title: string;
  subtitle?: string;
  projectName?: string;
  version: number;
  plan: ProjectPlanData;
  translate: boolean;
}): Promise<void> {
  let translations: Record<string, string> | null = null;
  if (opts.translate) {
    const labels = pdfLabels(opts.language);
    const { texts } = collectTexts((tr) => {
      tr('title', opts.title);
      return buildPlanPdfSections(opts.plan, labels, tr);
    });
    if (Object.keys(texts).length) translations = await translateTexts(texts, opts.language);
  }
  const title = translations?.title?.trim() || opts.title;
  const doc = await withFontMeasurer((measurer) =>
    planPageDoc(
      {
        id: `plan-${opts.planId}-${opts.audience}-${opts.language}`,
        planId: opts.planId,
        audience: opts.audience,
        language: opts.language,
        brand: opts.brand,
        title,
        subtitle: opts.subtitle,
        projectName: opts.projectName,
        version: opts.version,
        plan: opts.plan,
        translations,
      },
      { measurer },
    ),
  );
  await printPageDocInFrame(doc);
}
