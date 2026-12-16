/**
 * AI commands for the PDF editor (pure; runs in the editor so text is measured with the real font).
 *
 * The server asks the model to turn a plain-language command ("make the headings green, add a
 * pricing table on page 2") into a short list of [AiOp]s. [applyAiOps] runs them on a copy of the
 * document with the editor's own rules: locked elements are never touched, text that grows pushes
 * the content below it down, overflow continues on a new page, and the result must still be a
 * valid document or nothing is applied. The caller commits the result as ONE undo step.
 *
 * The op schema is deliberately flat (one object with optional fields) so Gemini structured
 * output accepts it.
 */

import { z } from 'zod';

import { newShape, newTable, newTextBox } from './editor/factories.ts';
import { newId, withEditFlags } from './editor/state.ts';
import { styles } from './layout.ts';
import { estimateMeasurer, type TextMeasurer } from './measure.ts';
import { flowOverflow, measure, shiftBelow, withTombstones } from './sync.ts';
import { blockText } from './text.ts';
import { safeParsePageDoc, type PageDoc, type PageElement, type TextBlock, type TextElement } from './types.ts';
import { blankPage, roundMm } from './units.ts';

export const AI_OPS = [
  'set_text', 'style_text', 'move', 'delete', 'add_text', 'add_shape', 'style_shape',
  'add_table', 'set_table', 'add_page', 'delete_page', 'move_page', 'page_background', 'set_title',
] as const;

export const aiOpSchema = z.object({
  op: z.enum(AI_OPS),
  /** Element id (set_text, style_text, move, delete, style_shape, set_table). */
  id: z.string().max(120).optional(),
  /** 1-based page number (add_*: target page; add_page: insert after this page, 0 or missing = at the end). */
  page: z.number().int().min(0).max(200).optional(),
  /** move_page: new 1-based position. */
  to: z.number().int().min(1).max(200).optional(),
  /** Text for set_text / add_text / set_title. One block per line; "# " heading, "- " bullet, "1. " numbered. */
  text: z.string().max(12000).optional(),
  x: z.number().optional(),
  y: z.number().optional(),
  w: z.number().optional(),
  h: z.number().optional(),
  fontSize: z.number().optional(),
  lineHeight: z.number().optional(),
  color: z.string().max(9).optional(),
  align: z.enum(['left', 'center', 'right', 'justify']).optional(),
  bold: z.boolean().optional(),
  uppercase: z.boolean().optional(),
  shape: z.enum(['rect', 'ellipse', 'line']).optional(),
  fill: z.string().max(9).optional(),
  stroke: z.string().max(9).optional(),
  strokeWidth: z.number().optional(),
  radius: z.number().optional(),
  /** Table rows of cell text (add_table / set_table); the first row is the header. */
  rows: z.array(z.array(z.string().max(500)).max(10)).max(60).optional(),
  headerFill: z.string().max(9).optional(),
  /** page_background colour. */
  background: z.string().max(9).optional(),
});
export type AiOp = z.infer<typeof aiOpSchema>;

export interface AiEditResult {
  doc: PageDoc;
  /** Short human descriptions of what was done / why an op was skipped. */
  applied: string[];
  skipped: string[];
  changed: boolean;
  /** Element ids created or mutated (excludes deletes and page-only ops). */
  touchedIds: string[];
  /** 0-based page of first touch/delete/page op; null if nothing applied. */
  focusPageIndex: number | null;
}

const HEX = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const MAX_PAGES = 60;

/** One block per non-empty line; "# " heading, "- " bullet, "1. " numbered, otherwise a paragraph. */
export function parseAiText(text: string, bold: boolean | undefined, mkId: (p: string) => string): TextBlock[] {
  return text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 300)
    .map((line): TextBlock => {
      const run = (t: string) => [{ text: t, ...(bold ? { bold: true } : {}) }];
      const h = /^(#{1,3})\s+(.*)$/.exec(line);
      if (h) return { id: mkId('b'), kind: 'heading', level: h[1]!.length, runs: run(h[2]!) };
      const b = /^[-*•]\s+(.*)$/.exec(line);
      if (b) return { id: mkId('b'), kind: 'bullet', runs: run(b[1]!) };
      const n = /^\d+[.)]\s+(.*)$/.exec(line);
      if (n) return { id: mkId('b'), kind: 'numbered', runs: run(n[1]!) };
      return { id: mkId('b'), kind: 'paragraph', runs: run(line) };
    });
}

/** Compact view of the document for the model: page by page, every element with id, box and text. */
export function describeDocForAi(doc: PageDoc, maxChars = 22_000): string {
  const t = doc.theme;
  const out = [
    `DOCUMENT "${doc.title}" language=${doc.language} audience=${doc.audience}`,
    `THEME primary=${t.primary} text=${t.text} muted=${t.muted} accent=${t.accent ?? t.primary} margins(mm) top=${t.margin.top} right=${t.margin.right} bottom=${t.margin.bottom} left=${t.margin.left}`,
  ];
  doc.pages.forEach((p, i) => {
    out.push(`PAGE ${i + 1} (${p.w}x${p.h}mm${p.background ? ` background=${p.background}` : ''})`);
    for (const el of p.elements) {
      const box = `x=${el.x} y=${el.y} w=${el.w} h=${el.h}`;
      const flags = `${el.locked ? ' LOCKED' : ''}${el.hidden ? ' hidden' : ''}`;
      if (el.type === 'text') {
        const text = el.blocks.map((b) => `${b.kind === 'bullet' ? '- ' : b.kind === 'numbered' ? '1. ' : b.kind === 'heading' ? '# ' : ''}${blockText(b)}`).join('\\n');
        out.push(`[${el.id}] text${el.role ? `(${el.role})` : ''} ${box} size=${el.style.fontSize} weight=${el.style.fontWeight} color=${el.style.color} align=${el.style.align}${flags}: "${text.slice(0, 600)}"`);
      } else if (el.type === 'table') {
        const rows = el.rows.map((r) => r.cells.map((c) => c.runs.map((x) => x.text).join('')).join(' | ')).join(' // ');
        out.push(`[${el.id}] table ${box}${flags}: "${rows.slice(0, 600)}"`);
      } else if (el.type === 'shape') {
        out.push(`[${el.id}] shape(${el.shape}) ${box} fill=${el.fill ?? '-'} stroke=${el.stroke ?? '-'}${flags}`);
      } else {
        out.push(`[${el.id}] ${el.type} ${box}${flags}`);
      }
    }
  });
  const s = out.join('\n');
  return s.length > maxChars ? `${s.slice(0, maxChars)}\n…(truncated)` : s;
}

type Found = { page: PageDoc['pages'][number]; el: PageElement };

/** Applies [ops] to a copy of [current]; returns [current] unchanged when nothing applied or the result is invalid. */
export function applyAiOps(current: PageDoc, ops: ReadonlyArray<AiOp>, opts: { measurer?: TextMeasurer; newId?: (prefix: string) => string } = {}): AiEditResult {
  const mk = opts.newId ?? newId;
  const ctx = { measurer: opts.measurer ?? estimateMeasurer, newId: mk };
  const doc = structuredClone(current);
  const applied: string[] = [];
  const skipped: string[] = [];
  const touched: string[] = [];
  const focusPages: number[] = [];
  const noteFocus = (page: Found['page'] | PageDoc['pages'][number]) => {
    const i = doc.pages.indexOf(page);
    if (i >= 0) focusPages.push(i);
  };
  const noteTouch = (id: string, page: Found['page'] | PageDoc['pages'][number]) => {
    touched.push(id);
    noteFocus(page);
  };

  const find = (id?: string): Found | null => {
    for (const page of doc.pages) {
      const el = page.elements.find((e) => e.id === id);
      if (el) return { page, el };
    }
    return null;
  };
  const colour = (v: string | undefined) => (v && HEX.test(v) ? v : undefined);

  /** Re-measures a text box after its text, width or font changed and moves what is below it. */
  const regrow = (page: Found['page'], el: TextElement, oldH: number) => {
    const newH = measure(el, ctx);
    el.h = el.autoGrow ? newH : Math.max(oldH, newH);
    shiftBelow(page, el.y + oldH, el.h - oldH, el.id);
  };

  const styleOf = (op: AiOp, base: TextElement['style']): TextElement['style'] => {
    const s = { ...base };
    if (op.fontSize !== undefined) s.fontSize = clamp(op.fontSize, 4, 120);
    if (op.lineHeight !== undefined) s.lineHeight = clamp(op.lineHeight, 0.8, 3);
    if (colour(op.color)) s.color = op.color!;
    if (op.align) s.align = op.align;
    if (op.bold !== undefined) s.fontWeight = op.bold ? 700 : 400;
    if (op.uppercase !== undefined) s.uppercase = op.uppercase || undefined;
    return s;
  };

  const run = (op: AiOp): string => {
    const target = op.id !== undefined ? find(op.id) : null;
    const needEl = () => {
      if (!target) throw new Error(`no element ${op.id}`);
      if (target.el.locked) throw new Error(`${op.id} is locked`);
      return target;
    };
    const pageOf = (n = 1) => {
      const p = doc.pages[n - 1];
      if (!p) throw new Error(`no page ${n}`);
      return p;
    };
    const margin = doc.theme.margin;
    switch (op.op) {
      case 'set_text': {
        const { page, el } = needEl();
        if (el.type !== 'text' || !op.text) throw new Error('set_text needs a text element and text');
        const blocks = parseAiText(op.text, op.bold, mk);
        if (!blocks.length) throw new Error('empty text');
        const oldH = el.h;
        // Same rule as the editor's own rewrite: AI-bound text counts as edited, so AI sync keeps it.
        const bound = !!el.ai || el.source === 'ai' || el.blocks.some((b) => b.ai);
        el.blocks = blocks;
        if (bound) el.userEdited = true;
        Object.assign(el, withEditFlags(el));
        regrow(page, el, oldH);
        noteTouch(el.id, page);
        return `Rewrote text ${el.id}`;
      }
      case 'style_text': {
        const { page, el } = needEl();
        if (el.type !== 'text' && el.type !== 'table') throw new Error('style_text needs text or table');
        const oldH = el.h;
        el.style = styleOf(op, el.style);
        if (el.type === 'text') regrow(page, el, oldH);
        noteTouch(el.id, page);
        return `Restyled ${el.id}`;
      }
      case 'move': {
        const { page, el } = needEl();
        const oldH = el.h;
        if (op.x !== undefined) el.x = roundMm(clamp(op.x, 0, page.w - 1));
        if (op.y !== undefined) el.y = roundMm(clamp(op.y, 0, page.h - 1));
        if (op.w !== undefined) el.w = roundMm(clamp(op.w, 0.2, page.w));
        if (op.h !== undefined) el.h = roundMm(clamp(op.h, 0.2, page.h));
        if (el.type === 'text' && op.w !== undefined && op.h === undefined) regrow(page, el, oldH);
        noteTouch(el.id, page);
        return `Moved ${el.id}`;
      }
      case 'delete': {
        const { page, el } = needEl();
        page.elements = page.elements.filter((e) => e !== el);
        noteFocus(page);
        return `Deleted ${el.id}`;
      }
      case 'add_text': {
        const page = pageOf(op.page);
        if (!op.text) throw new Error('add_text needs text');
        const el = newTextBox(doc.theme, { x: roundMm(clamp(op.x ?? margin.left, 0, page.w - 10)), y: roundMm(clamp(op.y ?? margin.top, 0, page.h - 5)) });
        el.w = roundMm(clamp(op.w ?? page.w - margin.left - margin.right, 10, page.w));
        el.blocks = parseAiText(op.text, op.bold, mk);
        if (!el.blocks.length) throw new Error('empty text');
        el.style = styleOf(op, el.style);
        el.h = measure(el, ctx);
        page.elements.push(el);
        noteTouch(el.id, page);
        return `Added text on page ${doc.pages.indexOf(page) + 1}`;
      }
      case 'add_shape': {
        const page = pageOf(op.page);
        const el = newShape(doc.theme, op.shape ?? 'rect', { x: roundMm(clamp(op.x ?? margin.left, 0, page.w - 1)), y: roundMm(clamp(op.y ?? margin.top, 0, page.h - 1)) });
        if (op.w !== undefined) el.w = roundMm(clamp(op.w, 0.2, page.w));
        if (op.h !== undefined) el.h = roundMm(clamp(op.h, 0.2, page.h));
        if (op.fill) el.fill = colour(op.fill);
        if (op.stroke) el.stroke = colour(op.stroke);
        if (op.strokeWidth !== undefined) el.strokeWidth = clamp(op.strokeWidth, 0, 20);
        if (op.radius !== undefined && el.shape === 'rect') el.radius = clamp(op.radius, 0, 50);
        page.elements.push(el);
        noteTouch(el.id, page);
        return `Added ${el.shape} on page ${doc.pages.indexOf(page) + 1}`;
      }
      case 'style_shape': {
        const { page, el } = needEl();
        if (el.type !== 'shape') throw new Error('style_shape needs a shape');
        if (op.fill) el.fill = colour(op.fill);
        if (op.stroke) el.stroke = colour(op.stroke);
        if (op.strokeWidth !== undefined) el.strokeWidth = clamp(op.strokeWidth, 0, 20);
        if (op.radius !== undefined) el.radius = clamp(op.radius, 0, 50);
        noteTouch(el.id, page);
        return `Restyled shape ${el.id}`;
      }
      case 'add_table': {
        const page = pageOf(op.page);
        const rows = op.rows?.filter((r) => r.length);
        if (!rows?.length) throw new Error('add_table needs rows');
        const cols = Math.max(...rows.map((r) => r.length));
        const el = newTable(doc.theme, { x: roundMm(clamp(op.x ?? margin.left, 0, page.w - 10)), y: roundMm(clamp(op.y ?? margin.top, 0, page.h - 5)) }, cols, rows.length);
        el.w = roundMm(clamp(op.w ?? page.w - margin.left - margin.right, 20, page.w));
        el.h = rows.length * 8;
        el.rows = rows.map((r) => ({ id: mk('row'), cells: Array.from({ length: cols }, (_, c) => ({ runs: [{ text: r[c] ?? '' }] })) }));
        if (colour(op.headerFill)) el.headerFill = op.headerFill;
        page.elements.push(el);
        noteTouch(el.id, page);
        return `Added table on page ${doc.pages.indexOf(page) + 1}`;
      }
      case 'set_table': {
        const { page, el } = needEl();
        const rows = op.rows?.filter((r) => r.length);
        if (el.type !== 'table' || !rows?.length) throw new Error('set_table needs a table and rows');
        const cols = Math.max(...rows.map((r) => r.length));
        if (cols !== el.columns.length) el.columns = Array.from({ length: cols }, () => 1);
        el.rows = rows.map((r) => ({ id: mk('row'), cells: Array.from({ length: cols }, (_, c) => ({ runs: [{ text: r[c] ?? '' }] })) }));
        el.h = Math.max(el.h, rows.length * 8);
        if (colour(op.headerFill)) el.headerFill = op.headerFill;
        noteTouch(el.id, page);
        return `Updated table ${el.id}`;
      }
      case 'add_page': {
        if (doc.pages.length >= MAX_PAGES) throw new Error('page limit reached');
        const at = clamp(op.page ?? doc.pages.length, 0, doc.pages.length);
        const first = doc.pages[0]!;
        doc.pages.splice(at, 0, { ...blankPage(mk('page')), w: first.w, h: first.h });
        focusPages.push(at);
        return `Added page ${at + 1}`;
      }
      case 'delete_page': {
        if (doc.pages.length <= 1) throw new Error('cannot delete the only page');
        const page = pageOf(op.page);
        if (page.elements.some((e) => e.locked)) throw new Error('page has locked elements');
        const idx = doc.pages.indexOf(page);
        doc.pages.splice(idx, 1);
        focusPages.push(Math.min(idx, doc.pages.length - 1));
        return `Deleted page ${op.page}`;
      }
      case 'move_page': {
        const page = pageOf(op.page);
        const to = clamp((op.to ?? 1) - 1, 0, doc.pages.length - 1);
        doc.pages.splice(doc.pages.indexOf(page), 1);
        doc.pages.splice(to, 0, page);
        focusPages.push(to);
        return `Moved page ${op.page} to ${to + 1}`;
      }
      case 'page_background': {
        const page = pageOf(op.page);
        const c = colour(op.background);
        if (!c) throw new Error('bad colour');
        page.background = c;
        noteFocus(page);
        return `Set background of page ${op.page}`;
      }
      case 'set_title': {
        const title = op.text?.trim().slice(0, 200);
        if (!title) throw new Error('set_title needs text');
        doc.title = title;
        doc.fileTitle = title;
        if (doc.pages[0]) noteFocus(doc.pages[0]);
        return 'Renamed the document';
      }
    }
  };

  for (const op of ops) {
    try {
      applied.push(run(op));
    } catch (err) {
      skipped.push(`${op.op}: ${err instanceof Error ? err.message : 'failed'}`);
    }
  }
  if (!applied.length) return { doc: current, applied, skipped, changed: false, touchedIds: [], focusPageIndex: null };

  for (let i = 0; i < doc.pages.length; i += 1) flowOverflow(doc, i, ctx);
  const next = withTombstones(current, doc);
  const parsed = safeParsePageDoc(next);
  if (!parsed.success) {
    return {
      doc: current,
      applied: [],
      skipped: [...skipped, `The AI result was not a valid document (${parsed.error.issues[0]?.path.join('.') ?? ''}).`],
      changed: false,
      touchedIds: [],
      focusPageIndex: null,
    };
  }
  return {
    doc: next,
    applied,
    skipped,
    changed: true,
    touchedIds: [...new Set(touched)],
    focusPageIndex: focusPages.length ? focusPages[0]! : null,
  };
}
