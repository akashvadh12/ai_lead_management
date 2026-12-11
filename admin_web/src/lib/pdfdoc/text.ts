/** Text-box HTML and CSS shared by the renderer and the measurers (pure). */

import { escapeHtmlText } from '../pdf/document.ts';
import type { TextBlock, TextElement, TextRun, TextStyle } from './types.ts';

/** Paragraph spacing inside body text boxes, in CSS px (matches today's PDF). */
export const BODY_GAPS = { paragraph: 4, listItem: 3, listIndent: 18 } as const;

/**
 * CSS for text boxes. Body boxes reproduce today's PDF spacing (p 4px, ul 4px/18px indent,
 * li 3px). Boxes are flow-roots, so their measured height includes the first and last margins.
 */
export function textBoxCss(): string {
  return `.tb{box-sizing:border-box;display:flow-root;overflow-wrap:break-word;word-wrap:break-word}
.tb p{margin:0}
.tb ul,.tb ol{margin:0 0 0 ${BODY_GAPS.listIndent}px;padding:0}
.tb li{margin:0}
.tb[data-role="body"] p,.tb[data-role="free"] p{margin:${BODY_GAPS.paragraph}px 0}
.tb[data-role="body"] ul,.tb[data-role="free"] ul,.tb[data-role="body"] ol,.tb[data-role="free"] ol{margin:${BODY_GAPS.paragraph}px 0 ${BODY_GAPS.paragraph}px ${BODY_GAPS.listIndent}px}
.tb[data-role="body"] li,.tb[data-role="free"] li{margin:${BODY_GAPS.listItem}px 0}
.tb.pre p{white-space:pre-wrap}
.tb .h1{font-size:1.6em;font-weight:700}.tb .h2{font-size:1.25em;font-weight:700}.tb .h3{font-size:1.1em;font-weight:700}`;
}

export function safeUrl(url: string | undefined, allowData = false): string | null {
  if (!url) return null;
  const u = url.trim();
  if (/^https?:\/\//i.test(u) || /^mailto:/i.test(u)) return u;
  if (allowData && /^data:image\/(png|jpeg|webp|gif|svg\+xml);base64,[a-z0-9+/=]+$/i.test(u)) return u;
  return null;
}

function runHtml(run: TextRun): string {
  let html = escapeHtmlText(run.text);
  const css: string[] = [];
  if (run.color) css.push(`color:${run.color}`);
  if (run.size) css.push(`font-size:${run.size}pt`);
  if (css.length) html = `<span style="${css.join(';')}">${html}</span>`;
  if (run.bold) html = `<strong>${html}</strong>`;
  if (run.italic) html = `<em>${html}</em>`;
  if (run.underline) html = `<u>${html}</u>`;
  if (run.strike) html = `<s>${html}</s>`;
  const href = safeUrl(run.link);
  if (href) html = `<a href="${escapeHtmlText(href)}">${html}</a>`;
  return html;
}

export function runsHtml(runs: ReadonlyArray<TextRun>): string {
  return runs.map(runHtml).join('');
}

/** Inner HTML of a text box: paragraphs, headings, bullet and numbered lists. */
export function textBlocksHtml(blocks: ReadonlyArray<TextBlock>): string {
  const out: string[] = [];
  let list: 'ul' | 'ol' | null = null;
  for (const b of blocks) {
    const tag = b.kind === 'bullet' ? 'ul' : b.kind === 'numbered' ? 'ol' : null;
    if (list && list !== tag) {
      out.push(`</${list}>`);
      list = null;
    }
    if (tag) {
      if (!list) {
        out.push(`<${tag}>`);
        list = tag;
      }
      out.push(`<li>${runsHtml(b.runs)}</li>`);
      continue;
    }
    if (b.kind === 'heading') out.push(`<p class="h${b.level ?? 2}">${runsHtml(b.runs)}</p>`);
    else out.push(`<p>${runsHtml(b.runs)}</p>`);
  }
  if (list) out.push(`</${list}>`);
  return out.join('');
}

/** Inline style for a text style (font size, line height, colour, weight, alignment). */
export function textStyleCss(style: TextStyle, fontFamily?: string): string {
  const css = [
    `font-size:${style.fontSize}pt`,
    `line-height:${style.lineHeight}`,
    `color:${style.color}`,
    `font-weight:${style.fontWeight}`,
    `text-align:${style.align}`,
  ];
  if (fontFamily) css.push(`font-family:'${fontFamily}','Noto Sans','Noto Sans Devanagari',Arial,sans-serif`);
  if (style.letterSpacing) css.push(`letter-spacing:${style.letterSpacing}em`);
  if (style.uppercase) css.push('text-transform:uppercase');
  return css.join(';');
}

export function textBoxAttrs(el: Pick<TextElement, 'role' | 'style'>): string {
  const cls = el.style.preWrap ? 'tb pre' : 'tb';
  return `class="${cls}" data-role="${el.role ?? 'free'}"`;
}

export function plainText(runs: ReadonlyArray<TextRun>): string {
  return runs.map((r) => r.text).join('');
}

export function blockText(block: TextBlock): string {
  return plainText(block.runs);
}
