/**
 * Document structure (pure): the generated sections of a document (heading + body, or a part
 * divider) listed in order, switched off / on and moved up or down, with the page layout closing
 * up around them. Behind the editor's "Sections" panel.
 *
 * How: every non-header/footer element is flattened into one tall column (page after page),
 * grouped by `group` into section blocks; the blocks are stacked again in the new order with the
 * layout's section gaps and flowed onto pages by `flowOverflow` (the same flow AI sync uses).
 * Switched-off sections leave the pages and wait in `doc.hiddenSections`.
 */

import { isCoverPage } from './blocks.ts';
import { LAYOUT } from './layout.ts';
import { flowOverflow, type SyncOptions } from './sync.ts';
import { blockText } from './text.ts';
import type { DocPage, PageDoc, PageElement } from './types.ts';
import { roundMm } from './units.ts';

export interface StructureItem {
  key: string;
  title: string;
  hidden: boolean;
}

interface Entry {
  el: PageElement;
  /** Millimetres from the top of the first content page's text area, pages laid end to end. */
  abs: number;
}

interface Block {
  key: string;
  entries: Entry[];
}

const isChrome = (el: PageElement) => el.group === 'preset.header' || el.group === 'preset.footer';
const keyOf = (el: PageElement) => (el.group && !el.group.startsWith('preset.') ? el.group : undefined);
/** The closing footer text and its rule (no group). */
const isTail = (el: PageElement) => !el.group && ((el.type === 'text' && el.role === 'footer') || (el.type === 'shape' && el.shape === 'line' && el.source === 'template'));
const top = (b: Block) => Math.min(...b.entries.map((e) => e.abs));
const bottom = (es: Entry[]) => Math.max(...es.map((e) => e.abs + e.el.h));

function titleOf(entries: Array<{ el: PageElement }>, key: string): string {
  const h = entries.find((e) => e.el.type === 'text' && e.el.role === 'heading')?.el;
  const text = h?.type === 'text' ? h.blocks.map(blockText).join(' ').trim() : '';
  return text || key;
}

function extract(doc: PageDoc) {
  let covers = 0;
  while (covers < doc.pages.length - 1 && isCoverPage(doc.pages[covers]!)) covers += 1;
  const first = doc.pages[covers]!;
  const m = doc.theme.margin;
  const contentH = first.h - m.top - m.bottom;
  const lead: Entry[] = [];
  const tail: Entry[] = [];
  const blocks: Block[] = [];
  const byKey = new Map<string, Block>();
  let current: Block | null = null;
  const all: Entry[] = [];
  doc.pages.slice(covers).forEach((page, i) => {
    page.elements.forEach((el) => {
      if (!isChrome(el)) all.push({ el, abs: i * contentH + (el.y - m.top) });
    });
  });
  // sort is stable: elements at the same height keep their paint order
  all.sort((a, b) => a.abs - b.abs);
  for (const e of all) {
    const key = keyOf(e.el);
    if (key) {
      let b = byKey.get(key);
      if (!b) {
        b = { key, entries: [] };
        blocks.push(b);
        byKey.set(key, b);
      }
      b.entries.push(e);
      current = b;
    } else if (isTail(e.el)) tail.push(e);
    else if (current) current.entries.push(e);
    else lead.push(e);
  }
  return { covers, first, contentH, lead, tail, blocks };
}

/** Visible sections in page order, with switched-off ones back in the spot they were switched off. */
function fullOrder(doc: PageDoc, visible: string[]): string[] {
  const out = [...visible];
  let pending = Object.entries(doc.hiddenSections ?? {}).filter(([k]) => !out.includes(k));
  while (pending.length) {
    const next = pending.filter(([, h]) => h.after === null || out.includes(h.after));
    // An anchor that is itself missing: put the section at the end.
    for (const [k, h] of next.length ? next : pending) out.splice(h.after === null ? 0 : out.indexOf(h.after) + 1 || out.length, 0, k);
    const done = new Set((next.length ? next : pending).map(([k]) => k));
    pending = pending.filter(([k]) => !done.has(k));
  }
  return out;
}

/** The sections of [doc] in order, with their on/off state. */
export function listStructure(doc: PageDoc): StructureItem[] {
  const { blocks } = extract(doc);
  const hidden = doc.hiddenSections ?? {};
  const titles = new Map(blocks.map((b) => [b.key, titleOf(b.entries, b.key)]));
  return fullOrder(doc, blocks.map((b) => b.key)).map((key) => ({
    key,
    hidden: key in hidden,
    title: titles.get(key) ?? titleOf(hidden[key]!.elements.map((el) => ({ el })), key),
  }));
}

/** Lays [order] out again; keys in [off] leave the pages. */
function restack(doc: PageDoc, order: string[], off: Set<string>, opts: SyncOptions): PageDoc {
  const next = structuredClone(doc);
  const { covers, first, lead, tail, blocks } = extract(next);
  const m = next.theme.margin;
  const byKey = new Map(blocks.map((b) => [b.key, b]));
  const stored = next.hiddenSections ?? {};
  const placed: PageElement[] = lead.map((e) => e.el);
  let cursor = lead.length ? bottom(lead) : 0;
  let prevDivider = false;
  let n = 0;
  const hiddenOut: NonNullable<PageDoc['hiddenSections']> = {};

  order.forEach((key, i) => {
    // Elements with y relative to the section start.
    const live = byKey.get(key);
    const rel: PageElement[] = live ? live.entries.map((e) => ({ ...e.el, y: roundMm(e.abs - top(live)) }) as PageElement) : structuredClone(stored[key]?.elements ?? []);
    if (!rel.length) return;
    if (off.has(key)) {
      hiddenOut[key] = { after: i ? order[i - 1]! : null, elements: rel };
      return;
    }
    const divider = !rel.some((el) => el.type === 'text' && el.role === 'body');
    const gap = n === 0 ? (lead.length ? LAYOUT.firstSectionGap : 0) : prevDivider ? LAYOUT.firstSectionGap : divider ? LAYOUT.partGap : LAYOUT.sectionGap;
    const start = cursor + gap;
    for (const el of rel) placed.push({ ...el, y: roundMm(m.top + start + el.y) } as PageElement);
    cursor = start + Math.max(...rel.map((el) => el.y + el.h));
    prevDivider = divider;
    n += 1;
  });
  if (tail.length) {
    const start = cursor + (n ? LAYOUT.footerGap : 0);
    const t0 = Math.min(...tail.map((e) => e.abs));
    for (const e of tail) placed.push({ ...e.el, y: roundMm(m.top + start + e.abs - t0) } as PageElement);
  }

  // One tall page, then let the layout flow break it into pages.
  const scratch: DocPage = { ...first, elements: [...first.elements.filter(isChrome), ...placed] };
  next.pages = [...next.pages.slice(0, covers), scratch];
  flowOverflow(next, covers, opts);
  if (Object.keys(hiddenOut).length) next.hiddenSections = hiddenOut;
  else delete next.hiddenSections;
  return next;
}

/** Switches section [key] off (left out of the PDF, the rest closes up) or back on. */
export function setSectionHidden(doc: PageDoc, key: string, hidden: boolean, opts: SyncOptions = {}): PageDoc {
  const order = listStructure(doc).map((s) => s.key);
  if (!order.includes(key) || hidden === (key in (doc.hiddenSections ?? {}))) return doc;
  const off = new Set(Object.keys(doc.hiddenSections ?? {}));
  if (hidden) off.add(key);
  else off.delete(key);
  return restack(doc, order, off, opts);
}

/** Moves section [key] to position [to] in the list shown by [listStructure]. */
export function moveSectionTo(doc: PageDoc, key: string, to: number, opts: SyncOptions = {}): PageDoc {
  const order = listStructure(doc).map((s) => s.key);
  const from = order.indexOf(key);
  if (from < 0 || to < 0 || to >= order.length || from === to) return doc;
  order.splice(to, 0, ...order.splice(from, 1));
  return restack(doc, order, new Set(Object.keys(doc.hiddenSections ?? {})), opts);
}
