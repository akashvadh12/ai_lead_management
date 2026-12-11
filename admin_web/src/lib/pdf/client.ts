'use client';

/** Browser helpers: translate PDF text through the API and print it through a hidden frame. */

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

const sleep = (ms: number) => new Promise((r) => window.setTimeout(r, ms));

/**
 * Runs [work] and settles when it finishes or after [timeoutMs], so the caller's loading state
 * always ends. No pop-up window is involved: the browser's own print dialog shows the PDF.
 */
export async function runPdfJob(work: () => Promise<void>, timeoutMs = 120_000): Promise<void> {
  let timeout = 0;
  const timedOut = new Promise<'timeout'>((resolve) => {
    timeout = window.setTimeout(() => resolve('timeout'), timeoutMs);
  });
  try {
    const result = await Promise.race([work().then(() => 'done' as const), timedOut]);
    if (result === 'timeout') throw new Error('Preparing the PDF took too long. Please try again.');
  } finally {
    window.clearTimeout(timeout);
  }
}

/**
 * Renders the document into a hidden iframe on the current page and opens the browser's print
 * dialog (which has the PDF preview / Save as PDF). Resolves as soon as print is triggered, so the
 * caller's spinner ends; the iframe is removed after printing (with a fallback timeout).
 */
export async function printHtmlInFrame(input: Omit<PdfDocumentInput, 'fontCss'>): Promise<void> {
  const html = buildPdfDocumentHtml({ ...input, fontCss: browserFontCss() });
  await printDocumentHtmlInFrame(html, input.fileTitle || input.title);
}

/** Prints a complete HTML document (e.g. a page document from lib/pdfdoc) through the hidden frame. */
export async function printDocumentHtmlInFrame(html: string, fileTitle: string): Promise<void> {
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.tabIndex = -1;
  frame.style.cssText = 'position:fixed;left:-10000px;top:0;width:794px;height:1123px;border:0;opacity:0;pointer-events:none';
  document.body.appendChild(frame);
  const win = frame.contentWindow;
  const doc = win?.document;
  if (!win || !doc) {
    frame.remove();
    throw new Error('Could not prepare the PDF.');
  }
  doc.open();
  doc.write(html);
  doc.close();
  doc.title = fileTitle;

  // Chrome names "Save as PDF" after the top-level page title, so borrow it while printing.
  const previousTitle = document.title;
  document.title = fileTitle;
  let cleaned = false;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    document.title = previousTitle;
    frame.remove();
  };
  win.addEventListener('afterprint', () => window.setTimeout(cleanup, 500));

  try {
    await sleep(60);
    await Promise.race([doc.fonts.ready, sleep(5000)]);
  } catch {
    // Fonts API missing: print with whatever is loaded.
  }
  // Images (page documents) must be decoded before printing or they print blank.
  const pendingImages = Array.from(doc.images).filter((img) => !img.complete);
  if (pendingImages.length) {
    await Promise.race([
      Promise.all(pendingImages.map((img) => new Promise<void>((resolve) => {
        img.addEventListener('load', () => resolve(), { once: true });
        img.addEventListener('error', () => resolve(), { once: true });
      }))),
      sleep(8000),
    ]);
  }
  window.setTimeout(cleanup, 10 * 60_000);
  // Do not await print(): it can block until the dialog closes.
  window.setTimeout(() => {
    try {
      win.focus();
      win.print();
    } catch {
      cleanup();
    }
  }, 0);
}
