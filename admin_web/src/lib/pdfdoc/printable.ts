/**
 * Self-contained printable HTML for a saved document (pure): used by apps that turn HTML into a
 * PDF themselves (the Flutter quick viewer uses Printing.convertHtml). Same renderer as the web
 * editor's Export PDF, so `{page}` / `{pages}` fields, cover / header / footer / signature
 * presets, the theme accent and the Noto Devanagari fallback come out identical.
 */

import { pdfFontCss } from '../pdf/document.ts';
import { renderPageDocHtml } from './render.ts';
import type { PageDoc } from './types.ts';

/** Ids of uploaded images used anywhere in [doc]. */
export function assetIdsOf(doc: PageDoc): string[] {
  const ids = new Set<string>();
  const visit = (src: unknown) => {
    const s = src as { kind?: string; assetId?: string } | undefined;
    if (s?.kind === 'asset' && s.assetId) ids.add(s.assetId);
  };
  visit(doc.theme.logo);
  for (const p of doc.pages) for (const el of p.elements) if (el.type === 'image') visit(el.src);
  return [...ids];
}

/** A safe PDF file name for [title] (keeps Devanagari; never empty). */
export function pdfFileName(title: string): string {
  const base = title
    .normalize('NFC')
    // oxlint-disable-next-line no-control-regex -- strip control characters from file names
    .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120)
    .replace(/[. ]+$/, '');
  return `${base || 'document'}.pdf`;
}

export interface PrintableDocument {
  html: string;
  fileName: string;
  title: string;
  pageCount: number;
  /** Uploaded images that could not be resolved (left out of the HTML). */
  missingAssets: string[];
}

/** Printable HTML with the fonts and images given as (data or signed) URLs. */
export function buildPrintableDocument(doc: PageDoc, opts: { fontUrls: { regular: string; bold: string }; assetUrls: Record<string, string> }): PrintableDocument {
  const missing = assetIdsOf(doc).filter((id) => !opts.assetUrls[id]);
  const html = renderPageDocHtml(doc, {
    fontCss: pdfFontCss(opts.fontUrls.regular, opts.fontUrls.bold),
    resolveAsset: (id) => opts.assetUrls[id],
  });
  const title = doc.fileTitle || doc.title;
  return { html, fileName: pdfFileName(title), title, pageCount: doc.pages.length, missingAssets: missing };
}
