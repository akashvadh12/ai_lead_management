'use client';

/** Browser helpers: lay out a page document with real font metrics and print it. */

import { browserFontCss, printDocumentHtmlInFrame } from '../pdf/client.ts';
import { createDomMeasurer } from './measure-dom.ts';
import type { TextMeasurer } from './measure.ts';
import { renderPageDocHtml, type RenderOptions } from './render.ts';
import type { PageDoc } from './types.ts';
import { DEFAULT_THEME } from './units.ts';

const sleep = (ms: number) => new Promise((r) => window.setTimeout(r, ms));

/**
 * Runs [build] with a measurer that uses the bundled Noto font in an off-screen iframe, so
 * pagination matches the printed output. Falls back to the estimate when the DOM is missing.
 */
export async function withFontMeasurer<T>(build: (measurer: TextMeasurer) => T, fontFamily = DEFAULT_THEME.fontFamily): Promise<T> {
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.tabIndex = -1;
  frame.style.cssText = 'position:fixed;left:-10000px;top:0;width:794px;height:1123px;border:0;opacity:0;pointer-events:none';
  document.body.appendChild(frame);
  try {
    const doc = frame.contentDocument!;
    doc.open();
    doc.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><style>${browserFontCss()}</style></head><body><span style="font-family:'${fontFamily}'">क A <b>क A</b></span></body></html>`);
    doc.close();
    try {
      await Promise.all([doc.fonts.load(`400 12pt '${fontFamily}'`, 'कA'), doc.fonts.load(`700 12pt '${fontFamily}'`, 'कA')]);
      await Promise.race([doc.fonts.ready, sleep(5000)]);
    } catch {
      // Fonts API missing: measure with whatever is loaded.
    }
    const measurer = createDomMeasurer(doc, fontFamily);
    try {
      return build(measurer);
    } finally {
      measurer.dispose();
    }
  } finally {
    frame.remove();
  }
}

/** Prints [doc] through the same hidden-iframe path as today's PDFs. */
export async function printPageDocInFrame(doc: PageDoc, opts: Omit<RenderOptions, 'fontCss'> = {}): Promise<void> {
  const html = renderPageDocHtml(doc, { ...opts, fontCss: browserFontCss() });
  await printDocumentHtmlInFrame(html, doc.fileTitle || doc.title);
}
