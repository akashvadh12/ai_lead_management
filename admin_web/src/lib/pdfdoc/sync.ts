/**
 * AI sync: brings a saved page document up to date with freshly generated content without
 * losing the user's work (pure; runs on the server after a meeting is processed and in the
 * editor for accept / merge / dismiss).
 *
 * Unit of sync: a generated section body (`el.ai.key`, e.g. `meeting.decisions`), which can be
 * split over several pages (one `flow.chain`). Rules:
 *  - untouched body (text hash still equals its AI base, not edited, not locked): replaced by
 *    the new AI blocks; the base moves to the new text;
 *  - edited body: the user's text stays; the new AI version is attached as `pendingAi`
 *    ("AI has an update") for accept / merge / dismiss;
 *  - locked body: never changed, never moved;
 *  - user-added elements: content never changed (they only move down when content above
 *    them grows, so nothing overlaps);
 *  - sections the user deleted are remembered in `doc.deletedKeys` and never come back;
 *  - sections that are new (a new item list, or every section of a newly processed meeting in
 *    a project document) are inserted after the previous section in generated order.
 * When text grows, the elements below move down, and whatever passes the bottom margin flows
 * onto a new page (text boxes split between paragraphs; headings stay with their body).
 */

import { contentSectionText, LAYOUT, sectionBinding, sectionBlocks, stackSections, type ContentSection, type DocContent } from './layout.ts';
import { estimateMeasurer, type TextMeasurer } from './measure.ts';
import { blockText } from './text.ts';
import type { DocPage, PageDoc, PageElement, PendingAi, TextBlock, TextElement } from './types.ts';
import { blankPage, contentHash, normalizeForKey, roundMm } from './units.ts';

const EPS = 0.01;

/** Header & footer preset elements (see blocks.ts): they stay put and repeat on new pages. */
const isPageChrome = (el: PageElement) => el.group === 'preset.header' || el.group === 'preset.footer';

let counter = 0;
function defaultId(prefix: string): string {
  counter += 1;
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}${counter}`;
}

export interface SyncOptions {
  /** ISO time stamped on pending updates and `meta.syncedAt`. */
  now?: string;
  measurer?: TextMeasurer;
  /** What triggered the sync (e.g. a meeting id), kept on pending updates. */
  source?: string;
  newId?: (prefix: string) => string;
}

export interface SyncReport {
  updated: string[];
  pending: string[];
  inserted: string[];
  cleared: string[];
  skippedLocked: string[];
  skippedDeleted: string[];
}

export interface SyncResult {
  doc: PageDoc;
  changed: boolean;
  report: SyncReport;
}

interface Placed {
  pageIndex: number;
  el: TextElement;
}

interface Ctx {
  measurer: TextMeasurer;
  newId: (prefix: string) => string;
}

const ctxOf = (opts: SyncOptions = {}): Ctx => ({ measurer: opts.measurer ?? estimateMeasurer, newId: opts.newId ?? defaultId });

/** Bound section bodies by key, in document order (chain parts in order). */
export function boundSections(doc: PageDoc): Map<string, Placed[]> {
  const map = new Map<string, Placed[]>();
  doc.pages.forEach((page, pageIndex) => {
    for (const el of page.elements) {
      if (el.type !== 'text' || !el.ai) continue;
      const list = map.get(el.ai.key) ?? [];
      list.push({ pageIndex, el });
      map.set(el.ai.key, list);
    }
  });
  return map;
}

/** The blocks of a (possibly split) section body, with paragraphs split across pages joined again. */
export function joinedBlocks(group: ReadonlyArray<Placed>): TextBlock[] {
  const out: TextBlock[] = [];
  group.forEach((p, i) => {
    p.el.blocks.forEach((b, j) => {
      const prev = out[out.length - 1];
      if (i > 0 && j === 0 && prev?.ai && b.ai && prev.ai.key === b.ai.key) {
        out[out.length - 1] = { ...prev, runs: [...prev.runs, { ...(prev.runs.at(-1) ?? {}), text: ' ' }, ...b.runs] };
      } else out.push(b);
    });
  });
  return out;
}

export const blocksText = (blocks: ReadonlyArray<TextBlock>): string => blocks.map(blockText).join('\n');

/** Has the user changed this section body since its AI base? */
export function isSectionEdited(group: ReadonlyArray<Placed>): boolean {
  const head = group[0]?.el;
  if (!head?.ai) return false;
  if (group.some((p) => p.el.userEdited)) return true;
  return contentHash(blocksText(joinedBlocks(group))) !== head.ai.baseHash;
}

function hasGroup(doc: PageDoc, key: string): boolean {
  return key in (doc.hiddenSections ?? {}) || doc.pages.some((p) => p.elements.some((el) => el.group === key || (el.type === 'text' && el.ai?.key === key)));
}

export function measure(el: TextElement, ctx: { measurer: TextMeasurer }): number {
  return roundMm(ctx.measurer.height(el, el.w));
}

/** Moves unlocked elements at or below [fromY] by [delta] (except [exceptId]). */
export function shiftBelow(page: DocPage, fromY: number, delta: number, exceptId?: string) {
  if (Math.abs(delta) < EPS) return;
  for (const el of page.elements) {
    if (el.id === exceptId || el.locked || isPageChrome(el)) continue;
    if (el.y >= fromY - EPS) el.y = roundMm(Math.max(0, el.y + delta));
  }
}

/** Largest number of leading blocks of [el] that fit in [avail] mm. */
function fitBlocks(el: TextElement, avail: number, ctx: Ctx): number {
  let k = 0;
  while (k < el.blocks.length && ctx.measurer.height({ ...el, blocks: el.blocks.slice(0, k + 1) }, el.w) <= avail + EPS) k += 1;
  return k;
}

const isDivider = (el: PageElement) => !!el.group && ((el.type === 'text' && (el.role === 'heading' || el.role === 'subtitle')) || (el.type === 'shape' && el.shape === 'line'));

/**
 * Moves whatever passes the bottom margin of page [index] onto a new page inserted after it:
 * text boxes split between paragraphs, other elements move whole keeping their spacing, and a
 * heading (or a meeting divider) never stays alone above content that moved.
 */
export function flowOverflow(doc: PageDoc, index: number, opts: SyncOptions = {}, depth = 0): void {
  const ctx = ctxOf(opts);
  const page = doc.pages[index];
  if (!page || depth > 200) return;
  const top = doc.theme.margin.top;
  const limit = page.h - doc.theme.margin.bottom;
  const over = page.elements.filter((el) => !el.locked && !isPageChrome(el) && el.y + el.h > limit + EPS).sort((a, b) => a.y - b.y);
  if (!over.length) return;

  const moved: PageElement[] = [];
  const movedIds = new Set<string>();
  let split: TextElement | null = null;
  let splitOrigBottom = 0;
  const wholes: PageElement[] = [];
  for (const el of over) {
    if (el.type === 'text' && !split && el.y < limit - EPS && el.blocks.length > 1) {
      const k = fitBlocks(el, limit - el.y, ctx);
      if (k > 0 && k < el.blocks.length) {
        splitOrigBottom = el.y + el.h;
        const chain = el.flow?.chain ?? ctx.newId('chain');
        const part = el.flow?.part ?? 0;
        const tail: TextElement = { ...structuredClone(el), id: ctx.newId('el'), blocks: el.blocks.slice(k), y: top, flow: { chain, part: part + 1 } };
        delete tail.pendingAi;
        el.blocks = el.blocks.slice(0, k);
        el.flow = { chain, part };
        el.h = measure(el, ctx);
        tail.h = el.autoGrow ? measure(tail, ctx) : Math.max(measure(tail, ctx), 1);
        split = tail;
        continue;
      }
    }
    if (el.y <= top + EPS) continue; // Taller than a page on its own: nothing better to do.
    wholes.push(el);
  }
  // Keep headings and meeting dividers with the content that moved.
  if (!split && wholes.length) {
    for (;;) {
      const first = wholes.reduce((a, b) => (b.y < a.y ? b : a));
      const above = page.elements
        .filter((el) => !wholes.includes(el) && !el.locked && !isPageChrome(el) && el.y + el.h <= first.y + EPS && el.y > top + EPS)
        .sort((a, b) => b.y + b.h - (a.y + a.h))[0];
      const g = first.group;
      if (!above || !isDivider(above) || !g || !above.group || !(above.group === g || g.startsWith(`${above.group}.`))) break;
      wholes.push(above);
    }
  }
  if (!split && !wholes.length) return;

  wholes.sort((a, b) => a.y - b.y);
  let cursor = top;
  let prevBottom: number | null = null;
  if (split) {
    moved.push(split);
    cursor = split.y + split.h;
    prevBottom = splitOrigBottom;
  }
  for (const el of wholes) {
    const gap = prevBottom === null ? 0 : Math.max(0, el.y - prevBottom);
    const origBottom = el.y + el.h;
    el.y = roundMm(cursor + gap);
    cursor = el.y + el.h;
    prevBottom = origBottom;
    moved.push(el);
    movedIds.add(el.id);
  }
  page.elements = page.elements.filter((el) => !movedIds.has(el.id));
  // The header & footer preset repeats on the new page.
  const chrome = page.elements.filter(isPageChrome).map((el) => ({ ...structuredClone(el), id: ctx.newId('el') }) as PageElement);
  const next: DocPage = { ...blankPage(ctx.newId('page')), w: page.w, h: page.h, ...(page.background ? { background: page.background } : {}), elements: [...moved, ...chrome] };
  doc.pages.splice(index + 1, 0, next);
  flowOverflow(doc, index + 1, opts, depth + 1);
}

function dropEmptyPages(doc: PageDoc) {
  if (doc.pages.length > 1) doc.pages = doc.pages.filter((p) => p.elements.some((el) => !isPageChrome(el)));
  if (!doc.pages.length) doc.pages = [blankPage(defaultId('page'))];
}

/**
 * Puts [blocks] into the section body [key] (all parts joined into the first box), sets its AI
 * base, clears pending updates, and reflows: content below moves with the new height and any
 * overflow continues on a new page. Mutates [doc].
 */
function applySectionContent(doc: PageDoc, key: string, blocks: TextBlock[], base: { baseHash: string; baseText: string }, ctx: Ctx, opts: SyncOptions) {
  const group = boundSections(doc).get(key);
  if (!group?.length) return;
  const head = group[0]!;
  // Remove continuation parts first; content below each one moves up.
  for (const part of group.slice(1).reverse()) {
    const pg = doc.pages[part.pageIndex]!;
    pg.elements = pg.elements.filter((e) => e.id !== part.el.id);
    shiftBelow(pg, part.el.y + part.el.h, -part.el.h);
  }
  const el = head.el;
  const oldH = el.h;
  el.blocks = blocks;
  el.ai = { ...el.ai!, baseHash: base.baseHash, baseText: base.baseText };
  delete el.pendingAi;
  delete el.userEdited;
  delete el.flow;
  const newH = measure(el, ctx);
  el.h = el.autoGrow ? newH : Math.max(oldH, newH);
  shiftBelow(doc.pages[head.pageIndex]!, el.y + oldH, el.h - oldH, el.id);
  flowOverflow(doc, head.pageIndex, opts);
  dropEmptyPages(doc);
}

/** Where a generated section (body, heading or divider) sits in [doc]. */
function locate(doc: PageDoc, key: string) {
  const hits: Array<{ pageIndex: number; el: PageElement }> = [];
  doc.pages.forEach((p, pageIndex) => {
    for (const el of p.elements) if (el.group === key || (el.type === 'text' && el.ai?.key === key)) hits.push({ pageIndex, el });
  });
  const firstPage = Math.min(...hits.map((h) => h.pageIndex));
  const lastPage = Math.max(...hits.map((h) => h.pageIndex));
  return {
    firstPage,
    topY: Math.min(...hits.filter((h) => h.pageIndex === firstPage).map((h) => h.el.y)),
    lastPage,
    bottomY: Math.max(...hits.filter((h) => h.pageIndex === lastPage).map((h) => h.el.y + h.el.h)),
  };
}

/**
 * Inserts [sections] (one consecutive run in generated order) after the section [after], or
 * before the section [before] when nothing precedes it. Mutates [doc].
 */
function insertRun(doc: PageDoc, sections: ContentSection[], before: ContentSection | null, after: ContentSection | null, ctx: Ctx, opts: SyncOptions) {
  const m = doc.theme.margin;
  const first = doc.pages[0]!;
  const base = { x: m.left, width: first.w - m.left - m.right, theme: doc.theme, measurer: ctx.measurer, newId: ctx.newId };
  if (after) {
    const at = locate(doc, after.key);
    const strip = stackSections(sections, { ...base, leadingGap: true });
    const page = doc.pages[at.lastPage]!;
    shiftBelow(page, at.bottomY, strip.height);
    for (const el of strip.elements) el.y = roundMm(el.y + at.bottomY);
    page.elements.push(...strip.elements);
    flowOverflow(doc, at.lastPage, opts);
    return;
  }
  if (before) {
    const at = locate(doc, before.key);
    const strip = stackSections(sections, base);
    const gap = before.part ? LAYOUT.partGap : sections.at(-1)?.part ? LAYOUT.firstSectionGap : LAYOUT.sectionGap;
    const page = doc.pages[at.firstPage]!;
    shiftBelow(page, at.topY, strip.height + gap);
    for (const el of strip.elements) el.y = roundMm(el.y + at.topY);
    page.elements.push(...strip.elements);
    flowOverflow(doc, at.firstPage, opts);
    return;
  }
  // Nothing generated is left in the document: add the run on a new last page.
  const strip = stackSections(sections, base);
  for (const el of strip.elements) el.y = roundMm(el.y + m.top);
  doc.pages.push({ ...blankPage(ctx.newId('page')), w: first.w, h: first.h, elements: strip.elements });
  flowOverflow(doc, doc.pages.length - 1, opts);
}

/** Brings [current] up to date with freshly generated [fresh] content (see the rules above). */
export function syncPageDoc(current: PageDoc, fresh: DocContent, opts: SyncOptions = {}): SyncResult {
  const ctx = ctxOf(opts);
  const now = opts.now ?? new Date().toISOString();
  const doc = structuredClone(current);
  const deleted = new Set(doc.deletedKeys ?? []);
  const report: SyncReport = { updated: [], pending: [], inserted: [], cleared: [], skippedLocked: [], skippedDeleted: [] };
  const toInsert = new Set<string>();

  for (const section of fresh.sections) {
    if (section.part) continue;
    const binding = sectionBinding(section);
    if (!binding) continue;
    const group = boundSections(doc).get(section.key);
    if (!group?.length) {
      if (deleted.has(section.key) || hasGroup(doc, section.key)) report.skippedDeleted.push(section.key);
      else toInsert.add(section.key);
      continue;
    }
    if (group.some((p) => p.el.locked)) {
      report.skippedLocked.push(section.key);
      continue;
    }
    const head = group[0]!.el;
    if (binding.baseHash === head.ai!.baseHash) {
      if (head.pendingAi) {
        delete head.pendingAi;
        report.cleared.push(section.key);
      }
      continue;
    }
    if (!isSectionEdited(group)) {
      applySectionContent(doc, section.key, sectionBlocks(section, ctx.newId), binding, ctx, opts);
      report.updated.push(section.key);
    } else if (head.pendingAi?.hash !== binding.baseHash) {
      const pending: PendingAi = { text: binding.baseText, hash: binding.baseHash, at: now, blocks: sectionBlocks(section, ctx.newId) };
      if (opts.source) pending.source = opts.source;
      head.pendingAi = pending;
      report.pending.push(section.key);
    }
  }

  if (toInsert.size) {
    // Meeting dividers of project documents come along when their sections are new.
    const parts = new Set(
      fresh.sections.filter((s) => s.part && !hasGroup(doc, s.key) && !deleted.has(s.key) && [...toInsert].some((k) => k.startsWith(`${s.key}.`))).map((s) => s.key),
    );
    const insertable = (s: ContentSection) => toInsert.has(s.key) || parts.has(s.key);
    let i = 0;
    while (i < fresh.sections.length) {
      if (!insertable(fresh.sections[i]!)) {
        i += 1;
        continue;
      }
      let j = i;
      while (j < fresh.sections.length && insertable(fresh.sections[j]!)) j += 1;
      const run = fresh.sections.slice(i, j);
      const prev = fresh.sections.slice(0, i).reverse().find((s) => hasGroup(doc, s.key));
      const next = prev ? undefined : fresh.sections.slice(j).find((s) => hasGroup(doc, s.key));
      insertRun(doc, run, next ?? null, prev ?? null, ctx, opts);
      report.inserted.push(...run.filter((s) => !s.part).map((s) => s.key));
      i = j;
    }
    dropEmptyPages(doc);
  }

  const changed = report.updated.length + report.pending.length + report.inserted.length + report.cleared.length > 0;
  if (changed) doc.meta = { ...doc.meta, syncedAt: now, updatedAt: now };
  return { doc: changed ? doc : current, changed, report };
}

// ---------------------------------------------------------------------------------------------
// Pending updates ("AI has an update") in the editor.

export interface PendingUpdate {
  elementId: string;
  pageIndex: number;
  key: string;
  /** Section heading, when the generated heading is still there. */
  title: string;
  mine: string;
  ai: string;
  at: string;
}

/** Every section with a pending AI update, in document order. */
export function pendingUpdates(doc: PageDoc): PendingUpdate[] {
  const out: PendingUpdate[] = [];
  for (const [key, group] of boundSections(doc)) {
    const head = group[0]!;
    if (!head.el.pendingAi) continue;
    const heading = doc.pages.flatMap((p) => p.elements).find((e): e is TextElement => e.type === 'text' && e.role === 'heading' && e.group === key);
    out.push({
      elementId: head.el.id,
      pageIndex: head.pageIndex,
      key,
      title: heading ? blocksText(heading.blocks) : key,
      mine: blocksText(joinedBlocks(group)),
      ai: head.el.pendingAi.text,
      at: head.el.pendingAi.at,
    });
  }
  return out.sort((a, b) => a.pageIndex - b.pageIndex);
}

function findPending(doc: PageDoc, elementId: string): { key: string; group: Placed[]; pending: PendingAi } | null {
  for (const [key, group] of boundSections(doc)) {
    const head = group[0]!;
    if (head.el.id === elementId && head.el.pendingAi) return { key, group, pending: head.el.pendingAi };
  }
  return null;
}

function pendingBlocks(p: PendingAi, ctx: Ctx): TextBlock[] {
  if (p.blocks?.length) return p.blocks.map((b) => ({ ...structuredClone(b), id: ctx.newId('b') }));
  return p.text
    .split('\n')
    .filter((l) => l.trim())
    .map((line) => ({ id: ctx.newId('b'), kind: 'paragraph' as const, runs: [{ text: line }] }));
}

/** Accept: the new AI content replaces the user's text (the box grows or flows if needed). */
export function acceptPendingUpdate(current: PageDoc, elementId: string, opts: SyncOptions = {}): PageDoc {
  const ctx = ctxOf(opts);
  const doc = structuredClone(current);
  const found = findPending(doc, elementId);
  if (!found) return current;
  applySectionContent(doc, found.key, pendingBlocks(found.pending, ctx), { baseHash: found.pending.hash, baseText: found.pending.text }, ctx, opts);
  return doc;
}

/**
 * Merge: keeps the user's text and appends the new AI items it does not already contain
 * (matched by item key, then by normalised text). The new AI text becomes the merge base.
 */
export function mergePendingUpdate(current: PageDoc, elementId: string, opts: SyncOptions = {}): PageDoc {
  const ctx = ctxOf(opts);
  const doc = structuredClone(current);
  const found = findPending(doc, elementId);
  if (!found) return current;
  const mine = joinedBlocks(found.group);
  const keys = new Set(mine.map((b) => b.ai?.key).filter(Boolean));
  const texts = new Set(mine.map((b) => normalizeForKey(blockText(b))));
  const extra = pendingBlocks(found.pending, ctx).filter((b) => !(b.ai && keys.has(b.ai.key)) && !texts.has(normalizeForKey(blockText(b))));
  const merged = [...mine, ...extra];
  applySectionContent(doc, found.key, merged, { baseHash: found.pending.hash, baseText: found.pending.text }, ctx, opts);
  const head = boundSections(doc).get(found.key)?.[0]?.el;
  if (head && contentHash(blocksText(merged)) !== found.pending.hash) head.userEdited = true;
  return doc;
}

/** Dismiss: keep the user's text; the new AI text becomes the base so it is not offered again. */
export function dismissPendingUpdate(current: PageDoc, elementId: string): PageDoc {
  const doc = structuredClone(current);
  const found = findPending(doc, elementId);
  if (!found) return current;
  const head = found.group[0]!.el;
  head.ai = { ...head.ai!, baseHash: found.pending.hash, baseText: found.pending.text };
  delete head.pendingAi;
  if (contentHash(blocksText(joinedBlocks(found.group))) !== found.pending.hash) head.userEdited = true;
  return doc;
}

/** Accept all pending updates. */
export function acceptAllPendingUpdates(current: PageDoc, opts: SyncOptions = {}): PageDoc {
  let doc = current;
  for (let guard = 0; guard < 500; guard += 1) {
    const next = pendingUpdates(doc)[0];
    if (!next) break;
    doc = acceptPendingUpdate(doc, next.elementId, opts);
  }
  return doc;
}

/**
 * Records generated sections (AI bodies, headings, meeting dividers) that disappear between
 * [before] and [after] in `deletedKeys`, so AI sync never brings them back.
 */
export function withTombstones(before: PageDoc, after: PageDoc): PageDoc {
  const keysOf = (doc: PageDoc) => {
    const keys = new Set<string>();
    for (const p of doc.pages)
      for (const el of p.elements) {
        if (el.source === 'user') continue;
        if (el.type === 'text' && el.ai) keys.add(el.ai.key);
        if (el.group) keys.add(el.group);
      }
    return keys;
  };
  const had = keysOf(before);
  const has = keysOf(after);
  const gone = [...had].filter((k) => !has.has(k));
  if (!gone.length) return after;
  const deletedKeys = [...new Set([...(after.deletedKeys ?? []), ...gone])].slice(-2000);
  return { ...after, deletedKeys };
}

/** Section text helper re-exported for callers building fresh content. */
export { contentSectionText };
