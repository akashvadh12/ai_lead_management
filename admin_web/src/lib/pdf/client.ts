'use client';

/** Browser helpers: translate PDF text through the API and print it in a new window. */

import { apiPost } from '@/lib/api/client';
import { buildPdfDocumentHtml, pdfFontCss, type PdfDocumentInput, type PdfSection } from './document.ts';
import type { DocLanguage } from './labels.ts';
import { collectTexts, translatorFrom, type Tr } from './translate.ts';

/** Translates id→text pairs; ids the server could not translate keep their original text. */
export async function translateTexts(texts: Record<string, string>, target: DocLanguage): Promise<Record<string, string>> {
  const entries = Object.entries(texts).map(([id, text]) => ({ id, text }));
  const out: Record<string, string> = {};
  for (let i = 0; i < entries.length; i += 400) {
    const res = await apiPost<{ items: Array<{ id: string; text: string }> }>('/ai/analyze', {
      task: 'translate_texts',
      items: entries.slice(i, i + 400),
      targetLanguage: target,
    });
    for (const item of res.items ?? []) out[item.id] = item.text;
  }
  return out;
}

/**
 * Builds the sections twice: once to collect the free text, once with the translations.
 * Nothing is sent when no translation is needed (the content is already in the target language).
 */
export async function buildLocalizedSections(
  build: (tr: Tr) => PdfSection[],
  opts: { target: DocLanguage; translate: boolean },
): Promise<PdfSection[]> {
  if (!opts.translate) return build(translatorFrom(null));
  const { texts } = collectTexts(build);
  if (!Object.keys(texts).length) return build(translatorFrom(null));
  return build(translatorFrom(await translateTexts(texts, opts.target)));
}

export function browserFontCss(): string {
  const origin = window.location.origin;
  return pdfFontCss(`${origin}/fonts/NotoSansDevanagari-Regular.subset.ttf`, `${origin}/fonts/NotoSansDevanagari-Bold.subset.ttf`);
}

/** Opens the print window right away (inside the click handler) so pop-up blockers allow it. */
export function openPdfWindow(message: string): Window | null {
  const win = window.open('', '_blank', 'width=900,height=700');
  if (win) {
    win.document.write(`<!doctype html><meta charset="utf-8"><body style="font-family:sans-serif;padding:32px;color:#374151">${message}</body>`);
  }
  return win;
}

const sleep = (ms: number) => new Promise((r) => window.setTimeout(r, ms));

/** Writes the document into [win], waits for the fonts (so Hindi is shaped correctly) and opens the print dialog. */
export async function printInWindow(win: Window, input: Omit<PdfDocumentInput, 'fontCss'>): Promise<void> {
  const html = buildPdfDocumentHtml({ ...input, fontCss: browserFontCss() });
  win.document.open();
  win.document.write(html);
  win.document.close();
  await sleep(60);
  try {
    await Promise.race([win.document.fonts.ready, sleep(5000)]);
  } catch {
    // Fonts API missing: print with whatever is loaded.
  }
  win.focus();
  win.print();
}
