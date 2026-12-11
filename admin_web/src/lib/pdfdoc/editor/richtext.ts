/**
 * Maps a contentEditable DOM to the TextBlock/TextRun model and back (browser only for the
 * DOM → model direction). Each paragraph/list item carries `data-bid` so edits keep their
 * block id and AI binding; a block split by Enter gets a fresh id and no binding.
 */

import { escapeHtmlText } from '../../pdf/document.ts';
import { runsHtml } from '../text.ts';
import type { TextBlock, TextRun } from '../types.ts';
import { newId } from './state.ts';

export function blocksToEditableHtml(blocks: ReadonlyArray<TextBlock>): string {
  const out: string[] = [];
  let inList = false;
  for (const b of blocks) {
    const bid = `data-bid="${escapeHtmlText(b.id)}"`;
    const inner = runsHtml(b.runs) || '<br>';
    if (b.kind === 'bullet') {
      if (!inList) {
        out.push('<ul>');
        inList = true;
      }
      out.push(`<li ${bid}>${inner}</li>`);
      continue;
    }
    if (inList) {
      out.push('</ul>');
      inList = false;
    }
    out.push(b.kind === 'heading' ? `<p ${bid} class="h${b.level ?? 2}">${inner}</p>` : `<p ${bid}>${inner}</p>`);
  }
  if (inList) out.push('</ul>');
  return out.join('') || '<p><br></p>';
}

type RunStyle = Omit<TextRun, 'text'>;

function sameStyle(a: RunStyle, b: RunStyle): boolean {
  return a.bold === b.bold && a.italic === b.italic && a.underline === b.underline && a.strike === b.strike && a.color === b.color && a.size === b.size && a.link === b.link;
}

function toHex(color: string): string | undefined {
  const c = color.trim();
  if (/^#[0-9a-f]{6}$/i.test(c)) return c.toLowerCase();
  if (/^#[0-9a-f]{3}$/i.test(c)) return `#${c[1]}${c[1]}${c[2]}${c[2]}${c[3]}${c[3]}`.toLowerCase();
  const m = c.match(/^rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
  if (m) return `#${[m[1], m[2], m[3]].map((v) => Number(v).toString(16).padStart(2, '0')).join('')}`;
  return undefined;
}

function sizeToPt(size: string): number | undefined {
  const m = size.trim().match(/^([\d.]+)(pt|px)$/);
  if (!m) return undefined;
  const v = Number(m[1]);
  return Math.round((m[2] === 'px' ? v * 0.75 : v) * 10) / 10;
}

function collectRuns(node: Node, style: RunStyle, out: TextRun[]): void {
  if (node.nodeType === 3) {
    const text = (node.textContent ?? '').replace(/\u00a0/g, ' ');
    if (!text) return;
    const last = out[out.length - 1];
    if (last && sameStyle(last, style)) last.text += text;
    else out.push({ text, ...Object.fromEntries(Object.entries(style).filter(([, v]) => v !== undefined)) });
    return;
  }
  if (node.nodeType !== 1) return;
  const el = node as HTMLElement;
  if (el.tagName === 'BR') return;
  const s: RunStyle = { ...style };
  const tag = el.tagName;
  if (tag === 'B' || tag === 'STRONG') s.bold = true;
  if (tag === 'I' || tag === 'EM') s.italic = true;
  if (tag === 'U') s.underline = true;
  if (tag === 'S' || tag === 'STRIKE' || tag === 'DEL') s.strike = true;
  if (tag === 'A' && el.getAttribute('href')) s.link = el.getAttribute('href')!;
  if (tag === 'FONT' && el.getAttribute('color')) s.color = toHex(el.getAttribute('color')!);
  const st = el.style;
  if (st) {
    if (st.fontWeight === 'bold' || Number(st.fontWeight) >= 600) s.bold = true;
    if (st.fontStyle === 'italic') s.italic = true;
    if (st.textDecorationLine?.includes('underline') || st.textDecoration?.includes('underline')) s.underline = true;
    if (st.textDecorationLine?.includes('line-through')) s.strike = true;
    if (st.color) s.color = toHex(st.color) ?? s.color;
    if (st.fontSize) s.size = sizeToPt(st.fontSize) ?? s.size;
  }
  el.childNodes.forEach((child) => collectRuns(child, s, out));
}

/** Reads the editable root back into blocks, keeping ids and AI bindings from [previous]. */
export function domToBlocks(root: HTMLElement, previous: ReadonlyArray<TextBlock>): TextBlock[] {
  const byId = new Map(previous.map((b) => [b.id, b]));
  const used = new Set<string>();
  const blocks: TextBlock[] = [];
  const make = (node: HTMLElement | null, kind: TextBlock['kind'], runs: TextRun[], level?: number) => {
    let id = node?.getAttribute('data-bid') ?? '';
    const prev = id && !used.has(id) ? byId.get(id) : undefined;
    if (!prev || used.has(id)) id = newId('b');
    used.add(id);
    const block: TextBlock = { id, kind, runs: runs.length ? runs : [{ text: '' }] };
    if (kind === 'heading') block.level = level ?? 2;
    if (prev?.ai) block.ai = prev.ai;
    blocks.push(block);
  };
  let loose: TextRun[] = [];
  const flushLoose = () => {
    if (loose.some((r) => r.text.trim())) make(null, 'paragraph', loose);
    loose = [];
  };
  root.childNodes.forEach((child) => {
    if (child.nodeType === 3 || (child.nodeType === 1 && /^(B|I|U|S|SPAN|A|STRONG|EM|FONT)$/.test((child as HTMLElement).tagName))) {
      collectRuns(child, {}, loose);
      return;
    }
    flushLoose();
    if (child.nodeType !== 1) return;
    const el = child as HTMLElement;
    if (el.tagName === 'UL' || el.tagName === 'OL') {
      el.querySelectorAll(':scope > li').forEach((li) => {
        const runs: TextRun[] = [];
        collectRuns(li, {}, runs);
        make(li as HTMLElement, 'bullet', runs);
      });
      return;
    }
    const runs: TextRun[] = [];
    collectRuns(el, {}, runs);
    const hm = el.tagName.match(/^H([1-3])$/) ?? el.className.match(/\bh([1-3])\b/);
    if (hm) make(el, 'heading', runs, Number(hm[1]));
    else if (el.tagName !== 'BR') make(el, 'paragraph', runs);
  });
  flushLoose();
  // Drop trailing empty paragraphs the browser leaves behind.
  while (blocks.length > 1 && !blocks[blocks.length - 1]!.runs.some((r) => r.text.trim()) && !blocks[blocks.length - 1]!.ai) blocks.pop();
  return blocks;
}
