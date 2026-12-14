/**
 * Pure renderer: page document → print HTML. Every page is an A4 box (`@page` margin 0) and
 * every element is absolutely positioned in millimetres, so the printed PDF matches the
 * editor exactly. Uses the same Noto (BrieflyNoto) font CSS as today's PDFs.
 */

import { fontStack } from './branding.ts';
import { escapeHtmlText } from '../pdf/document.ts';
import { safeUrl, textBlocksHtml, textBoxAttrs, textBoxCss, textStyleCss, runsHtml } from './text.ts';
import type { DocTheme, ImageSource, PageDoc, PageElement } from './types.ts';

export interface RenderOptions {
  /** `@font-face` CSS (see pdfFontCss). */
  fontCss?: string;
  /** Resolves uploaded assets to a URL (signed URL or data URL). Unresolved images are skipped. */
  resolveAsset?: (assetId: string) => string | undefined;
  /** Adds grey gaps between pages for on-screen previews. */
  screenPreview?: boolean;
  /** Page number and page count for `{page}` / `{pages}` fields (headers and footers). */
  pageNumber?: { page: number; pages: number };
}

const PAGE_FIELD = /\{(page|pages)\}/g;

/** Text with `{page}` / `{pages}` replaced (page numbering in headers and footers). */
export function fillPageFields<T extends PageElement>(el: T, page: number, pages: number): T {
  if (el.type !== 'text' || !el.blocks.some((b) => b.runs.some((r) => r.text.includes('{page')))) return el;
  return {
    ...el,
    blocks: el.blocks.map((b) => ({ ...b, runs: b.runs.map((r) => ({ ...r, text: r.text.replace(PAGE_FIELD, (_, k: string) => String(k === 'page' ? page : pages)) })) })),
  };
}

const n = (v: number) => `${Math.round(v * 100) / 100}mm`;

function imageUrl(src: ImageSource | undefined, opts: RenderOptions): string | null {
  if (!src) return null;
  if (src.kind === 'url') return safeUrl(src.url);
  if (src.kind === 'data') return safeUrl(src.dataUrl, true);
  const resolved = opts.resolveAsset?.(src.assetId);
  // Resolved assets come from our own loader: same-origin paths and in-memory blob URLs are allowed too.
  return resolved ? (safeUrl(resolved, true) ?? (/^(\/(?!\/)|blob:)/.test(resolved) ? resolved : null)) : null;
}

function box(el: PageElement, auto = false): string {
  const css = [`left:${n(el.x)}`, `top:${n(el.y)}`, `width:${n(el.w)}`, auto ? `min-height:${n(el.h)}` : `height:${n(el.h)}`];
  if (el.rotation) css.push(`transform:rotate(${el.rotation}deg)`);
  if (el.opacity !== undefined && el.opacity < 1) css.push(`opacity:${el.opacity}`);
  return css.join(';');
}

export function renderElementHtml(source: PageElement, theme: DocTheme, opts: RenderOptions = {}): string {
  if (source.hidden) return '';
  const el = opts.pageNumber ? fillPageFields(source, opts.pageNumber.page, opts.pageNumber.pages) : source;
  const data = `data-id="${escapeHtmlText(el.id)}"`;
  switch (el.type) {
    case 'text':
      return `<div ${data} ${textBoxAttrs(el)} style="position:absolute;${box(el, el.autoGrow)};${textStyleCss(el.style)}">${textBlocksHtml(el.blocks)}</div>`;
    case 'image': {
      const url = imageUrl(el.src, opts);
      if (!url) return '';
      const radius = el.radius ? `;border-radius:${n(el.radius)}` : '';
      return `<img ${data} class="el" alt="${escapeHtmlText(el.alt ?? '')}" src="${escapeHtmlText(url)}" style="${box(el)};object-fit:${el.fit}${radius}">`;
    }
    case 'logo': {
      const url = imageUrl(theme.logo, opts);
      if (!url) return '';
      return `<img ${data} class="el" alt="" src="${escapeHtmlText(url)}" style="${box(el)};object-fit:${el.fit}">`;
    }
    case 'shape': {
      if (el.shape === 'line') {
        return `<div ${data} class="el" style="${box(el)};background:${el.stroke ?? el.fill ?? theme.rule}"></div>`;
      }
      const css = [box(el)];
      if (el.fill) css.push(`background:${el.fill}`);
      if (el.stroke && el.strokeWidth) css.push(`border:${n(el.strokeWidth)} solid ${el.stroke}`);
      if (el.shape === 'ellipse') css.push('border-radius:50%');
      else if (el.radius) css.push(`border-radius:${n(el.radius)}`);
      return `<div ${data} class="el" style="${css.join(';')}"></div>`;
    }
    case 'table': {
      const total = el.columns.reduce((a, b) => a + b, 0);
      const cols = el.columns.map((c) => `<col style="width:${((c / total) * 100).toFixed(2)}%">`).join('');
      const rows = el.rows
        .map((row, ri) => {
          const header = el.headerRow && ri === 0;
          const tag = header ? 'th' : 'td';
          const fill = header && el.headerFill ? `;background:${el.headerFill}` : '';
          const cells = el.columns.map((_, ci) => `<${tag} style="border:1px solid ${el.borderColor}${fill}">${runsHtml(row.cells[ci]?.runs ?? [])}</${tag}>`).join('');
          return `<tr>${cells}</tr>`;
        })
        .join('');
      return `<table ${data} class="el tbl" style="${box(el, true)};${textStyleCss(el.style)}"><colgroup>${cols}</colgroup>${rows}</table>`;
    }
  }
}

/** The document's HTML lang attribute (same mapping as today's PDFs). */
function htmlLang(language: PageDoc['language']): string {
  return language === 'hi' ? 'hi' : language === 'hinglish' ? 'hi-Latn' : 'en';
}

export function renderPageDocHtml(doc: PageDoc, opts: RenderOptions = {}): string {
  const t = doc.theme;
  const pages = doc.pages
    .map((p, i) => {
      const bg = p.background ? `;background:${p.background}` : '';
      const els = p.elements.map((el) => renderElementHtml(el, t, { ...opts, pageNumber: { page: i + 1, pages: doc.pages.length } })).join('');
      return `<div class="page" data-page="${escapeHtmlText(p.id)}" style="width:${n(p.w)};height:${n(p.h)}${bg}">${els}</div>`;
    })
    .join('\n');
  const first = doc.pages[0]!;
  const screen = opts.screenPreview
    ? `@media screen{body{background:#e5e7eb;padding:8mm 0}.page{margin:0 auto 8mm;box-shadow:0 2px 12px rgba(0,0,0,.15)}}`
    : '';
  return `<!DOCTYPE html>
<html lang="${htmlLang(doc.language)}"><head><meta charset="utf-8"><title>${escapeHtmlText(doc.fileTitle || doc.title)}</title>
<style>
${opts.fontCss ?? ''}
@page { size: ${n(first.w)} ${n(first.h)}; margin: 0; }
html, body { margin: 0; padding: 0; }
body { font-family: ${fontStack(t.fontFamily)}; color: ${t.text}; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.page { position: relative; overflow: hidden; background: #fff; break-after: page; page-break-after: always; box-sizing: border-box; }
.page:last-child { break-after: auto; page-break-after: auto; }
.el { position: absolute; box-sizing: border-box; display: block; }
.tbl { border-collapse: collapse; table-layout: fixed; }
.tbl th, .tbl td { padding: 1.5mm 2mm; vertical-align: top; text-align: left; }
${textBoxCss()}
${screen}
</style></head><body>
${pages}
</body></html>`;
}
