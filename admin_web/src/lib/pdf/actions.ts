'use client';

/** One-call PDF printing for meetings and plans, in Hindi, English or Hinglish. */

import { AppConfig } from '@/app/config';
import type { MeetingAnalysisData } from '@/lib/ai/types';
import type { ProjectPlanRecord } from '@/lib/plans/types';
import { buildLocalizedSections, printHtmlInFrame, runPdfJob } from './client.ts';
import { pdfFileName } from './document.ts';
import { normalizeDocLanguage, pdfLabels, type DocLanguage } from './labels.ts';
import { buildMeetingPdfSections } from './meeting.ts';
import { buildPlanPdfSections } from './plan.ts';

const BRAND = AppConfig.appName;

/** The part of a transcript the PDF needs. */
interface PdfTranscript {
  language?: string;
  fullText: string;
}

export async function printMeetingPdf(opts: {
  language: DocLanguage;
  title: string;
  subtitle: string;
  analysis: MeetingAnalysisData | Record<string, unknown> | null | undefined;
  summary?: string;
  /** Transcript shown in the UI (original language). */
  primaryTranscript?: PdfTranscript | null;
  transcripts?: Partial<Record<string, PdfTranscript>> | null;
}): Promise<void> {
  return runPdfJob(async () => {
    const labels = pdfLabels(opts.language);
    const exact = opts.transcripts?.[opts.language];
    const transcript = exact ?? opts.primaryTranscript ?? null;
    const transcriptLanguage = exact ? opts.language : normalizeDocLanguage(transcript?.language);
    const input = {
      analysis: (opts.analysis ?? null) as Parameters<typeof buildMeetingPdfSections>[0]['analysis'],
      summary: opts.summary,
      transcriptText: transcript?.fullText ?? '',
      transcriptLanguage,
    };
    // The analysis is always written in English, so every other language needs a translation.
    const sections = await buildLocalizedSections((tr) => buildMeetingPdfSections(input, labels, opts.language, tr), {
      target: opts.language,
      translate: opts.language !== 'en',
    });
    await printHtmlInFrame({
      language: opts.language,
      title: opts.title,
      subtitle: opts.subtitle,
      brand: BRAND,
      footer: `${labels.internalTeam} · ${BRAND}`,
      fileTitle: pdfFileName(opts.title, opts.language).replace(/\.pdf$/, ''),
      sections,
    });
  });
}

export async function printPlanPdf(opts: {
  language: DocLanguage;
  plan: ProjectPlanRecord;
  projectName?: string;
}): Promise<void> {
  return runPdfJob(async () => {
    const data = opts.plan.plan;
    if (!data) throw new Error('This plan has no content to export.');
    const labels = pdfLabels(opts.language);
    const planLanguage = normalizeDocLanguage(data.language);
    const translate = opts.language !== planLanguage;
    const title = opts.plan.title || data.title;
    let translatedTitle = title;
    const sections = await buildLocalizedSections(
      (tr) => {
        translatedTitle = tr('title', title);
        return buildPlanPdfSections(data, labels, tr);
      },
      { target: opts.language, translate },
    );
    const subtitle = [opts.projectName, `${labels.version} ${opts.plan.version}`].filter(Boolean).join(' · ');
    await printHtmlInFrame({
      language: opts.language,
      title: translatedTitle,
      subtitle,
      brand: BRAND,
      footer: `${labels.plan} · ${BRAND}`,
      fileTitle: pdfFileName(`${opts.projectName ?? title} ${labels.plan} v${opts.plan.version}`, opts.language).replace(/\.pdf$/, ''),
      sections,
    });
  });
}

