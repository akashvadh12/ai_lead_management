/** Language-aware PDF/print document HTML (pure, client-safe). */

import type { DocLanguage } from './labels.ts';

export interface PdfSection {
  id: string;
  title: string;
  /** Lines starting with "• " or "- " become bullets; other lines become paragraphs. */
  text: string;
}

export function escapeHtmlText(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Turns text into paragraphs and bullet lists. */
export function blockHtml(text: string): string {
  const out: string[] = [];
  let inList = false;
  for (const raw of text.split('\n')) {
    const line = raw.trimEnd();
    if (!line.trim()) {
      if (inList) {
        out.push('</ul>');
        inList = false;
      }
      continue;
    }
    const trimmed = line.trimStart();
    if (trimmed.startsWith('• ') || trimmed.startsWith('- ')) {
      if (!inList) {
        out.push('<ul>');
        inList = true;
      }
      out.push(`<li>${escapeHtmlText(trimmed.slice(2).trim())}</li>`);
    } else {
      if (inList) {
        out.push('</ul>');
        inList = false;
      }
      out.push(`<p>${escapeHtmlText(line)}</p>`);
    }
  }
  if (inList) out.push('</ul>');
  return out.join('');
}

/** Font used for every language. Noto Sans Devanagari also covers Latin, so Hinglish and English look the same. */
export const PDF_FONT_FAMILY = 'BrieflyNoto';

/** `@font-face` rules for the bundled font, with the font files at [regularUrl] / [boldUrl]. */
export function pdfFontCss(regularUrl: string, boldUrl: string): string {
  return `@font-face{font-family:'${PDF_FONT_FAMILY}';font-weight:400;src:url('${regularUrl}') format('truetype');}
@font-face{font-family:'${PDF_FONT_FAMILY}';font-weight:700;src:url('${boldUrl}') format('truetype');}`;
}

export interface PdfDocumentInput {
  language: DocLanguage;
  title: string;
  subtitle?: string;
  brand: string;
  footer: string;
  /** Used as the document title, which browsers suggest as the PDF file name. */
  fileTitle?: string;
  sections: PdfSection[];
  /** `@font-face` CSS (see [pdfFontCss]). Without it the system fonts are used. */
  fontCss?: string;
}

export function buildPdfDocumentHtml(input: PdfDocumentInput): string {
  const body = input.sections
    .filter((s) => s.text.trim())
    .map((s) => {
      const transcript = s.id === 'transcript' ? ' class="transcript"' : '';
      return `<section${transcript}><h2>${escapeHtmlText(s.title)}</h2>${blockHtml(s.text)}</section>`;
    })
    .join('');
  const lang = input.language === 'hi' ? 'hi' : input.language === 'hinglish' ? 'hi-Latn' : 'en';
  return `<!DOCTYPE html>
<html lang="${lang}"><head><meta charset="utf-8"><title>${escapeHtmlText(input.fileTitle ?? input.title)}</title>
<style>
${input.fontCss ?? ''}
@page { margin: 18mm 16mm; }
body { font-family: '${PDF_FONT_FAMILY}', 'Noto Sans', 'Noto Sans Devanagari', 'Roboto', Arial, sans-serif; color: #1b1428; font-size: 11.5pt; line-height: 1.6; padding: 0; margin: 0; }
header { padding-bottom: 14px; border-bottom: 3px solid #2563eb; margin-bottom: 18px; }
.brand { color: #2563eb; font-weight: 700; font-size: 10pt; letter-spacing: .04em; text-transform: uppercase; }
h1 { margin: 2px 0 2px; font-size: 21pt; line-height: 1.3; }
.sub { color: #5f5a72; font-size: 10pt; }
h2 { color: #2563eb; font-size: 13pt; margin: 20px 0 6px; padding-bottom: 3px; border-bottom: 1px solid #e7e4ef; }
p { margin: 4px 0; }
ul { margin: 4px 0 4px 18px; padding: 0; }
li { margin: 3px 0; }
.transcript p { font-size: 10.5pt; white-space: pre-wrap; }
footer { margin-top: 28px; color: #9a96ad; font-size: 9pt; border-top: 1px solid #e7e4ef; padding-top: 8px; }
</style></head><body>
<header><div class="brand">${escapeHtmlText(input.brand)}</div><h1>${escapeHtmlText(input.title)}</h1>${input.subtitle ? `<div class="sub">${escapeHtmlText(input.subtitle)}</div>` : ''}</header>
${body}
<footer>${escapeHtmlText(input.footer)}</footer>
</body></html>`;
}

/** True when [s] contains Devanagari letters. */
export function hasDevanagari(s: string): boolean {
  return /[\u0900-\u097F]/.test(s);
}

/** A file-safe name that keeps Hindi (Devanagari) letters, e.g. `परियोजना_योजना_hi.pdf`. */
export function pdfFileName(title: string, suffix: string, fallback = 'Document'): string {
  const base = title
    .normalize('NFC')
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 80);
  return `${base || fallback}_${suffix}.pdf`;
}
