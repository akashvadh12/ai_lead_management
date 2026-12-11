/**
 * Text measurement for auto-layout (pure).
 *
 * `estimateMeasurer` approximates Noto Sans metrics so layout works anywhere (server, tests).
 * In the browser, `createDomMeasurer` (measure-dom.ts) measures with the real font and the
 * same CSS as the renderer, so pagination matches the printed result.
 */

import { BODY_GAPS, blockText } from './text.ts';
import { PT, PX } from './units.ts';
import type { TextElement } from './types.ts';

export type MeasurableText = Pick<TextElement, 'blocks' | 'style' | 'role'>;

export interface TextMeasurer {
  /** Height in millimetres of [el] laid out at [widthMm], including its internal margins. */
  height(el: MeasurableText, widthMm: number): number;
}

const MARK = /[\u0900-\u0903\u093A-\u094F\u0951-\u0957\u0962\u0963\u200C\u200D]/;

/** Approximate advance width of a character, in em. */
function charEm(ch: string): number {
  if (ch === ' ') return 0.26;
  if (MARK.test(ch)) return ch === '\u0903' ? 0.3 : 0;
  const c = ch.charCodeAt(0);
  if (c >= 0x0900 && c <= 0x097f) return 0.62;
  if (/[A-Z0-9]/.test(ch)) return 0.62;
  if (/[iljtf.,;:'!|()[\]]/.test(ch)) return 0.3;
  if (/[mwMW@%]/.test(ch)) return 0.85;
  return 0.52;
}

/** Number of wrapped lines for [text] in a line of [widthMm]. */
export function estimateLines(text: string, widthMm: number, fontPt: number, bold = false, preWrap = false): number {
  const emMm = fontPt * PT * (bold ? 1.05 : 1);
  const width = Math.max(widthMm, emMm);
  const paragraphs = preWrap ? text.split('\n') : [text.replace(/\s+/g, ' ')];
  let lines = 0;
  for (const para of paragraphs) {
    const words = para.trim() ? para.trim().split(' ') : [];
    if (!words.length) {
      lines += 1;
      continue;
    }
    let line = 0;
    let count = 1;
    for (const word of words) {
      let w = 0;
      for (const ch of word) w += charEm(ch) * emMm;
      const space = line > 0 ? 0.26 * emMm : 0;
      if (line + space + w <= width) {
        line += space + w;
        continue;
      }
      if (line > 0) count += 1;
      // A word wider than the line breaks across lines.
      if (w > width) {
        count += Math.floor(w / width);
        line = w % width;
      } else {
        line = w;
      }
    }
    lines += count;
  }
  return Math.max(lines, 1);
}

export const estimateMeasurer: TextMeasurer = {
  height(el, widthMm) {
    const body = el.role === 'body' || el.role === 'free' || el.role === undefined;
    const lineMm = el.style.fontSize * el.style.lineHeight * PT;
    let total = 0;
    let prev: 'bullet' | 'other' | null = null;
    for (const b of el.blocks) {
      const kind = b.kind === 'bullet' || b.kind === 'numbered' ? 'bullet' : 'other';
      const indent = kind === 'bullet' ? BODY_GAPS.listIndent * PX : 0;
      const scale = b.kind === 'heading' ? (b.level === 1 ? 1.6 : b.level === 3 ? 1.1 : 1.25) : 1;
      const fontPt = el.style.fontSize * scale;
      const lines = estimateLines(blockText(b), widthMm - indent, fontPt, el.style.fontWeight === 700 || b.kind === 'heading', el.style.preWrap);
      total += lines * lineMm * scale;
      if (body) {
        if (prev === null) total += BODY_GAPS.paragraph * PX;
        else total += (prev === 'bullet' && kind === 'bullet' ? BODY_GAPS.listItem : BODY_GAPS.paragraph) * PX;
      }
      prev = kind;
    }
    if (body && prev !== null) total += BODY_GAPS.paragraph * PX;
    return total;
  },
};
