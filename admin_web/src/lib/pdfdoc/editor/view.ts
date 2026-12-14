/**
 * On-screen page rendering for the editor, thumbnails and history previews (pure). Uses the
 * print renderer's element HTML and text CSS, scoped under `.pdoc`, so what you see is what prints.
 */

import { fontStack } from '../branding.ts';
import { renderElementHtml } from '../render.ts';
import { textBoxCss } from '../text.ts';
import type { DocPage, DocTheme } from '../types.ts';

/** CSS pixels per millimetre (96 dpi). */
export const MM_PX = 96 / 25.4;

/** Scoped copy of the print CSS for pages shown inside the app. */
export function editorPageCss(fontFamily: string): string {
  const tb = textBoxCss().replace(/(^|[,}\n])\.tb/g, '$1.pdoc .tb');
  return `.pdoc{position:relative;overflow:hidden;background:#fff;box-sizing:border-box;color:#1b1428;font-family:${fontStack(fontFamily)};-webkit-print-color-adjust:exact;print-color-adjust:exact}
.pdoc *{box-sizing:border-box}
.pdoc ul{list-style:disc outside}.pdoc ol{list-style:decimal outside}.pdoc li{display:list-item}
.pdoc img.el{max-width:none}
.pdoc .el{position:absolute;display:block}
.pdoc .tbl{border-collapse:collapse;table-layout:fixed}
.pdoc .tbl th,.pdoc .tbl td{padding:1.5mm 2mm;vertical-align:top;text-align:left}
${tb}`;
}

export interface PageHtmlOptions {
  resolveAsset?: (assetId: string) => string | undefined;
  /** Leave this element out (it is being edited in place). */
  excludeId?: string | null;
  /** Show hidden elements faded instead of leaving them out (editor only). */
  showHidden?: boolean;
  /** Fills `{page}` / `{pages}` fields. */
  pageNumber?: { page: number; pages: number };
}

/** Inner HTML of one page: every element, absolutely positioned in millimetres. */
export function pageElementsHtml(page: DocPage, theme: DocTheme, opts: PageHtmlOptions = {}): string {
  return page.elements
    .filter((el) => el.id !== opts.excludeId)
    .map((el) => {
      const shown = el.hidden && opts.showHidden ? ({ ...el, hidden: false, opacity: Math.min(el.opacity ?? 1, 0.3) } as typeof el) : el;
      return renderElementHtml(shown, theme, { resolveAsset: opts.resolveAsset, pageNumber: opts.pageNumber });
    })
    .join('');
}
