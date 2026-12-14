'use client';

/** Caret formatting state for the text format toolbar. */

export interface FormatState {
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strike: boolean;
  ul: boolean;
  ol: boolean;
  block: string;
}

export const EMPTY_FORMAT: FormatState = { bold: false, italic: false, underline: false, strike: false, ul: false, ol: false, block: 'p' };

/** Reads the formatting at the caret (for the active states of the buttons). */
export function readFormatState(root: HTMLElement | null): FormatState {
  if (!root) return EMPTY_FORMAT;
  const q = (cmd: string) => {
    try {
      return document.queryCommandState(cmd);
    } catch {
      return false;
    }
  };
  let block = 'p';
  const sel = window.getSelection();
  let node: Node | null = sel?.anchorNode ?? null;
  while (node && node !== root) {
    if (node instanceof HTMLElement) {
      const m = node.tagName.match(/^H([1-3])$/) ?? node.className.match(/\bh([1-3])\b/);
      if (m) {
        block = `h${m[1]}`;
        break;
      }
    }
    node = node.parentNode;
  }
  return { bold: q('bold'), italic: q('italic'), underline: q('underline'), strike: q('strikeThrough'), ul: q('insertUnorderedList'), ol: q('insertOrderedList'), block };
}
