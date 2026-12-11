/**
 * Auto-layout: turns generated content (header, sections, footer) into fixed A4 pages with
 * absolutely positioned elements, reproducing today's PDF look (pure).
 *
 * Sections never split inside a line: body boxes break between items and, for very long
 * paragraphs (transcripts), between words. A heading is never left alone at a page bottom.
 * Split boxes share a `flow.chain` so the editor can treat them as one continuing box.
 */

import { estimateMeasurer, type TextMeasurer } from './measure.ts';
import { blockText } from './text.ts';
import { PX, PT, blankPage, contentHash, createIdFactory, hashText, roundMm, DEFAULT_THEME } from './units.ts';
import {
  PAGE_DOC_SCHEMA_VERSION,
  type DocAudience,
  type DocPage,
  type DocScopeKind,
  type DocTheme,
  type PageDoc,
  type PageElement,
  type TextBlock,
  type TextElement,
  type TextStyle,
} from './types.ts';
import type { DocLanguage } from '../pdf/labels.ts';

/** One generated paragraph or bullet with its stable AI key. */
export interface ContentBlock {
  kind: 'paragraph' | 'bullet';
  text: string;
  /** Item key, e.g. `meeting.decisions:1a2b3c4d`. */
  aiKey?: string;
}

export interface ContentSection {
  /** Section key, e.g. `meeting.decisions`. */
  key: string;
  title: string;
  blocks: ContentBlock[];
  /** True when the text comes from the AI (false for e.g. the raw transcript). */
  ai: boolean;
  /** Smaller, line-preserving text (transcripts). */
  transcript?: boolean;
  /**
   * A part divider (e.g. one meeting of a project document): a large title with an optional
   * subtitle and a strong rule, kept together with the start of what follows. Has no blocks.
   */
  part?: { subtitle?: string };
}

export interface DocContent {
  brand: string;
  title: string;
  subtitle?: string;
  footer: string;
  sections: ContentSection[];
}

export interface LayoutOptions {
  measurer?: TextMeasurer;
  theme?: DocTheme;
}

export interface BuildDocMeta {
  id: string;
  fileTitle: string;
  scope: { kind: DocScopeKind; id: string };
  audience: DocAudience;
  language: DocLanguage;
  generator: string;
  /** ISO time; omitted in tests for stable output. */
  now?: string;
}

/** Spacing of today's PDF, in millimetres. */
export const LAYOUT = {
  headerPaddingBottom: 14 * PX,
  headerRule: 3 * PX,
  titleGap: 2 * PX,
  /** Header rule → first heading, and body → next heading (collapsed margins). */
  firstSectionGap: 20 * PX,
  sectionGap: 16 * PX,
  headingPadding: 3 * PX,
  headingRule: 1 * PX,
  headingToBody: 2 * PX,
  footerGap: 24 * PX,
  footerRule: 1 * PX,
  footerPadding: 8 * PX,
  /** Space above a part divider and the room kept free below it. */
  partGap: 30 * PX,
  partRule: 2 * PX,
  partKeep: 40,
} as const;

export function styles(theme: DocTheme) {
  const s = (fontSize: number, lineHeight: number, color: string, fontWeight: 400 | 700, extra: Partial<TextStyle> = {}): TextStyle => ({
    fontSize,
    lineHeight,
    color,
    fontWeight,
    align: 'left',
    ...extra,
  });
  return {
    brand: s(10, 1.6, theme.primary, 700, { letterSpacing: 0.04, uppercase: true }),
    title: s(21, 1.3, theme.text, 700),
    subtitle: s(10, 1.6, theme.muted, 400),
    heading: s(13, 1.6, theme.primary, 700),
    part: s(16, 1.35, theme.text, 700),
    body: s(11.5, 1.6, theme.text, 400),
    transcript: s(10.5, 1.6, theme.text, 400, { preWrap: true }),
    footer: s(9, 1.6, theme.faint, 400),
  };
}

export function textBlock(id: string, kind: TextBlock['kind'], text: string, aiKey?: string): TextBlock {
  const block: TextBlock = { id, kind, runs: [{ text }] };
  if (aiKey) block.ai = { key: aiKey, baseHash: hashText(text), baseText: text };
  return block;
}

/** Splits a one-run (or multi-run) block after [words] words. */
function splitBlockAt(block: TextBlock, words: number, nextId: string): [TextBlock, TextBlock] {
  const text = blockText(block);
  const parts = text.split(/(\s+)/);
  let count = 0;
  let cut = text.length;
  let pos = 0;
  for (const part of parts) {
    if (!/^\s+$/.test(part) && part) {
      count += 1;
      if (count > words) {
        cut = pos;
        break;
      }
    }
    pos += part.length;
  }
  const head = text.slice(0, cut).replace(/\s+$/, '');
  const tail = text.slice(cut).replace(/^\s+/, '');
  // Keep the first run's style for both halves.
  const style = { ...block.runs[0], text: '' };
  return [
    { ...block, runs: [{ ...style, text: head }] },
    { ...block, id: nextId, runs: [{ ...style, text: tail }] },
  ];
}

function wordCount(text: string): number {
  return text.trim() ? text.trim().split(/\s+/).length : 0;
}

/** Text of a generated section as AI sync compares it. */
export function contentSectionText(section: ContentSection): string {
  return section.blocks
    .filter((b) => b.text.trim())
    .map((b) => b.text)
    .join('\n');
}

/**
 * Element binding of a section body: AI sections and transcripts (so a re-processed meeting
 * can refresh them); the hash ignores whitespace so split paragraphs still match.
 */
export function sectionBinding(section: ContentSection): { key: string; baseHash: string; baseText: string } | undefined {
  if (!section.ai && !section.transcript) return undefined;
  const text = contentSectionText(section);
  return { key: section.key, baseHash: contentHash(text), baseText: text };
}

/** The body blocks of a generated section, with item bindings. */
export function sectionBlocks(section: ContentSection, newBlockId: (prefix: string) => string): TextBlock[] {
  return section.blocks.filter((b) => b.text.trim()).map((b) => textBlock(newBlockId('b'), b.kind, b.text, section.ai ? b.aiKey : undefined));
}

/**
 * Lays out sections as one continuous strip starting at y = 0 (no page breaks), with the same
 * styles and spacing as `layoutPageDoc`. AI sync inserts new sections with it and lets the
 * overflow step move what does not fit onto a new page.
 */
export function stackSections(
  sections: ReadonlyArray<ContentSection>,
  opts: { x: number; width: number; theme: DocTheme; measurer?: TextMeasurer; newId: (prefix: string) => string; leadingGap?: boolean },
): { elements: PageElement[]; height: number } {
  const st = styles(opts.theme);
  const measurer = opts.measurer ?? estimateMeasurer;
  const els: PageElement[] = [];
  let y = 0;
  const txt = (role: NonNullable<TextElement['role']>, style: TextStyle, blocks: TextBlock[], extra: Partial<TextElement> = {}): TextElement => {
    const el: TextElement = { id: opts.newId('el'), type: 'text', role, x: opts.x, y: roundMm(y), w: roundMm(opts.width), h: 0, source: 'template', style, blocks, ...extra };
    el.h = roundMm(measurer.height(el, opts.width));
    return el;
  };
  const rule = (thickness: number, color: string, group: string) => {
    els.push({ id: opts.newId('el'), type: 'shape', shape: 'line', x: opts.x, y: roundMm(y), w: roundMm(opts.width), h: roundMm(thickness), stroke: color, strokeWidth: roundMm(thickness), source: 'template', group });
    y += thickness;
  };
  const list = sections.filter((s) => s.part || s.blocks.some((b) => b.text.trim()));
  list.forEach((section, i) => {
    const prevPart = i > 0 && !!list[i - 1]!.part;
    if (i > 0 || opts.leadingGap) y += section.part ? LAYOUT.partGap : prevPart ? LAYOUT.firstSectionGap : LAYOUT.sectionGap;
    if (section.part) {
      const t = txt('heading', st.part, [textBlock(opts.newId('b'), 'paragraph', section.title)], { group: section.key });
      els.push(t);
      y += t.h;
      if (section.part.subtitle?.trim()) {
        const sub = txt('subtitle', st.subtitle, [textBlock(opts.newId('b'), 'paragraph', section.part.subtitle)], { group: section.key });
        els.push(sub);
        y += sub.h;
      }
      y += LAYOUT.headingPadding;
      rule(LAYOUT.partRule, opts.theme.primary, section.key);
      return;
    }
    const heading = txt('heading', st.heading, [textBlock(opts.newId('b'), 'paragraph', section.title)], { group: section.key });
    els.push(heading);
    y += heading.h + LAYOUT.headingPadding;
    rule(LAYOUT.headingRule, opts.theme.rule, section.key);
    y += LAYOUT.headingToBody;
    const binding = sectionBinding(section);
    const body = txt('body', section.transcript ? st.transcript : st.body, sectionBlocks(section, opts.newId), {
      source: section.ai ? 'ai' : 'template',
      autoGrow: true,
      group: section.key,
      ...(binding ? { ai: binding } : {}),
    });
    els.push(body);
    y += body.h;
  });
  return { elements: els, height: y };
}

/** Lays out [content] on A4 pages and returns a complete, valid document. */
export function layoutPageDoc(content: DocContent, meta: BuildDocMeta, opts: LayoutOptions = {}): PageDoc {
  const theme = opts.theme ?? DEFAULT_THEME;
  const measurer = opts.measurer ?? estimateMeasurer;
  const st = styles(theme);
  const ids = createIdFactory();
  const m = theme.margin;
  const pageW = 210;
  const pageH = 297;
  const width = pageW - m.left - m.right;
  const bottom = pageH - m.bottom;

  const pages: DocPage[] = [blankPage(ids('page'))];
  let page = pages[0]!;
  let y = m.top;
  const newPage = () => {
    page = blankPage(ids('page'));
    pages.push(page);
    y = m.top;
  };
  const push = (el: PageElement) => page.elements.push(el);

  const text = (
    role: NonNullable<TextElement['role']>,
    style: TextStyle,
    blocks: TextBlock[],
    extra: Partial<TextElement> = {},
  ): TextElement => {
    const el: TextElement = {
      id: ids('el'),
      type: 'text',
      role,
      x: m.left,
      y: roundMm(y),
      w: roundMm(width),
      h: 0,
      source: 'template',
      style,
      blocks,
      ...extra,
    };
    el.h = roundMm(measurer.height(el, width));
    return el;
  };
  const rule = (thickness: number, color: string, group?: string) => {
    push({ id: ids('el'), type: 'shape', shape: 'line', x: m.left, y: roundMm(y), w: roundMm(width), h: roundMm(thickness), stroke: color, strokeWidth: roundMm(thickness), source: 'template', ...(group ? { group } : {}) });
    y += thickness;
  };

  // Header: brand, title, subtitle, blue rule.
  const brand = text('brand', st.brand, [textBlock(ids('b'), 'paragraph', content.brand)]);
  push(brand);
  y += brand.h + LAYOUT.titleGap;
  const title = text('title', st.title, [textBlock(ids('b'), 'paragraph', content.title)]);
  push(title);
  y += title.h + LAYOUT.titleGap;
  if (content.subtitle?.trim()) {
    const sub = text('subtitle', st.subtitle, [textBlock(ids('b'), 'paragraph', content.subtitle)]);
    push(sub);
    y += sub.h;
  }
  y += LAYOUT.headerPaddingBottom;
  rule(LAYOUT.headerRule, theme.primary);

  const sections = content.sections.filter((s) => s.part || s.blocks.some((b) => b.text.trim()));
  sections.forEach((section, si) => {
    if (section.part) {
      y += si === 0 ? LAYOUT.firstSectionGap : LAYOUT.partGap;
      const partTitle = text('heading', st.part, [textBlock(ids('b'), 'paragraph', section.title)], { group: section.key });
      const sub = section.part.subtitle?.trim() ? section.part.subtitle : '';
      const subH = sub ? measurer.height({ blocks: [textBlock('s', 'paragraph', sub)], style: st.subtitle, role: 'subtitle' }, width) : 0;
      // Keep the divider with the start of its content.
      if (y + partTitle.h + subH + LAYOUT.headingPadding + LAYOUT.partRule + LAYOUT.partKeep > bottom && y > m.top + 0.01) {
        newPage();
        partTitle.y = roundMm(y);
      }
      push(partTitle);
      y += partTitle.h;
      if (sub) {
        const subEl = text('subtitle', st.subtitle, [textBlock(ids('b'), 'paragraph', sub)], { group: section.key });
        push(subEl);
        y += subEl.h;
      }
      y += LAYOUT.headingPadding;
      rule(LAYOUT.partRule, theme.primary, section.key);
      return;
    }
    const afterPart = si > 0 && !!sections[si - 1]!.part;
    y += si === 0 || afterPart ? LAYOUT.firstSectionGap : LAYOUT.sectionGap;
    const bodyStyle = section.transcript ? st.transcript : st.body;
    const blocks = section.blocks.filter((b) => b.text.trim()).map((b) => textBlock(ids('b'), b.kind, b.text, b.aiKey));
    const binding = sectionBinding(section);

    const heading = text('heading', st.heading, [textBlock(ids('b'), 'paragraph', section.title)], { group: section.key });
    const headingH = heading.h + LAYOUT.headingPadding + LAYOUT.headingRule;
    const probe = (bs: TextBlock[]) => measurer.height({ blocks: bs, style: bodyStyle, role: 'body' }, width);
    const firstLine = probe([{ ...blocks[0]!, runs: [{ text: 'X' }] }]);
    // Keep the heading with at least one line of its body.
    if (y + headingH + LAYOUT.headingToBody + firstLine > bottom && y > m.top + 0.01) {
      newPage();
      heading.y = roundMm(y);
    }
    push(heading);
    y += heading.h + LAYOUT.headingPadding;
    rule(LAYOUT.headingRule, theme.rule, section.key);
    y += LAYOUT.headingToBody;

    let pending = blocks;
    let part = 0;
    const chain = ids('chain');
    while (pending.length) {
      const avail = bottom - y;
      let k = 0;
      while (k < pending.length && probe(pending.slice(0, k + 1)) <= avail) k += 1;
      let placed: TextBlock[];
      if (k > 0) {
        placed = pending.slice(0, k);
        pending = pending.slice(k);
      } else {
        // The first block alone does not fit: split it between words if a line fits.
        const first = pending[0]!;
        const total = wordCount(blockText(first));
        let lo = 0;
        let hi = total - 1;
        while (lo < hi) {
          const mid = Math.ceil((lo + hi) / 2);
          if (probe([splitBlockAt(first, mid, 'x')[0]]) <= avail) lo = mid;
          else hi = mid - 1;
        }
        if (lo > 0) {
          const [head, tail] = splitBlockAt(first, lo, ids('b'));
          placed = [head];
          pending = [tail, ...pending.slice(1)];
        } else if (y > m.top + 0.01) {
          newPage();
          continue;
        } else {
          // Taller than a whole page even for one line: place it anyway.
          placed = [first];
          pending = pending.slice(1);
        }
      }
      const body = text('body', bodyStyle, placed, {
        source: section.ai ? 'ai' : 'template',
        autoGrow: true,
        group: section.key,
        ...(binding ? { ai: binding } : {}),
      });
      if (part > 0 || pending.length) body.flow = { chain, part };
      push(body);
      y += body.h;
      if (pending.length) {
        newPage();
        part += 1;
      }
    }
  });

  // Footer with a thin rule above it.
  const footerProbe = measurer.height({ blocks: [textBlock('f', 'paragraph', content.footer)], style: st.footer, role: 'footer' }, width);
  if (y + LAYOUT.footerGap + LAYOUT.footerRule + LAYOUT.footerPadding + footerProbe > bottom) newPage();
  else y += LAYOUT.footerGap;
  rule(LAYOUT.footerRule, theme.rule);
  y += LAYOUT.footerPadding;
  push(text('footer', st.footer, [textBlock(ids('b'), 'paragraph', content.footer)]));

  return {
    schemaVersion: PAGE_DOC_SCHEMA_VERSION,
    id: meta.id,
    title: content.title,
    fileTitle: meta.fileTitle,
    scope: meta.scope,
    audience: meta.audience,
    language: meta.language,
    theme,
    pages,
    meta: { generator: meta.generator, ...(meta.now ? { createdAt: meta.now, updatedAt: meta.now } : {}) },
  };
}

/** Line height of body text in millimetres (useful for tests and the editor). */
export const BODY_LINE_MM = 11.5 * 1.6 * PT;
