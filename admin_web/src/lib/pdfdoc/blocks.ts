/**
 * Ready-made layout blocks for the editor (pure): a cover page, a header & footer preset with
 * page numbers, and a signature block. Everything uses the document theme (brand colours,
 * font, logo), is marked `source: 'template'` and carries a `preset.*` group so applying a
 * preset again replaces the previous one instead of stacking.
 */

import type { DocLanguage } from '../pdf/labels.ts';
import { styles } from './layout.ts';
import { estimateMeasurer } from './measure.ts';
import type { DocPage, DocTheme, LogoElement, PageDoc, PageElement, ShapeElement, TextElement, TextStyle } from './types.ts';
import { roundMm } from './units.ts';

export type NewId = (prefix: string) => string;

const LABELS: Record<DocLanguage, { preparedFor: string; date: string; page: string; signature: string; name: string; title: string }> = {
  en: { preparedFor: 'Prepared for', date: 'Date', page: 'Page {page} of {pages}', signature: 'Signature', name: 'Name', title: 'Title' },
  hi: { preparedFor: 'के लिए तैयार', date: 'दिनांक', page: 'पृष्ठ {page} / {pages}', signature: 'हस्ताक्षर', name: 'नाम', title: 'पद' },
  hinglish: { preparedFor: 'Prepared for', date: 'Date', page: 'Page {page} of {pages}', signature: 'Signature', name: 'Naam', title: 'Pad' },
};

export const blockLabels = (language: DocLanguage) => LABELS[language] ?? LABELS.en;

export const COVER_GROUP = 'preset.cover';
export const HEADER_GROUP = 'preset.header';
export const FOOTER_GROUP = 'preset.footer';

const accentOf = (theme: DocTheme) => theme.accent ?? theme.primary;

function textEl(newId: NewId, group: string, role: TextElement['role'], style: TextStyle, x: number, y: number, w: number, text: string, extra: Partial<TextElement> = {}): TextElement {
  const el: TextElement = {
    id: newId('el'),
    type: 'text',
    role,
    x: roundMm(x),
    y: roundMm(y),
    w: roundMm(w),
    h: 0,
    source: 'template',
    group,
    style,
    blocks: text.split('\n').map((line) => ({ id: newId('b'), kind: 'paragraph' as const, runs: [{ text: line }] })),
    ...extra,
  };
  el.h = roundMm(Math.max(estimateMeasurer.height(el, el.w), 4));
  return el;
}

const rect = (newId: NewId, group: string, x: number, y: number, w: number, h: number, fill: string): ShapeElement => ({
  id: newId('el'),
  type: 'shape',
  shape: 'rect',
  x: roundMm(x),
  y: roundMm(y),
  w: roundMm(w),
  h: roundMm(h),
  fill,
  source: 'template',
  group,
});

const line = (newId: NewId, group: string, x: number, y: number, w: number, color: string, thickness = 0.3): ShapeElement => ({
  id: newId('el'),
  type: 'shape',
  shape: 'line',
  x: roundMm(x),
  y: roundMm(y),
  w: roundMm(w),
  h: thickness,
  stroke: color,
  strokeWidth: thickness,
  source: 'template',
  group,
});

const logo = (newId: NewId, group: string, x: number, y: number, w: number, h: number): LogoElement => ({ id: newId('el'), type: 'logo', x: roundMm(x), y: roundMm(y), w, h, fit: 'contain', source: 'template', group });

export interface CoverOptions {
  title: string;
  subtitle?: string;
  orgName?: string;
  client?: string;
  date?: string;
}

/** A cover page: accent bar, logo, organisation name, title, subtitle, client / date and a rule. */
export function buildCoverPage(doc: Pick<PageDoc, 'theme' | 'language'>, opts: CoverOptions, newId: NewId, size = { w: 210, h: 297 }): DocPage {
  const t = doc.theme;
  const st = styles(t);
  const L = blockLabels(doc.language);
  const g = COVER_GROUP;
  const x = 30;
  const w = size.w - x - t.margin.right - 6;
  const els: PageElement[] = [rect(newId, g, 0, 0, 12, size.h, accentOf(t)), rect(newId, g, 12, 0, 2, size.h, t.primary)];
  if (t.logo) els.push(logo(newId, g, x, 36, 48, 20));
  let y = t.logo ? 64 : 48;
  if (opts.orgName?.trim()) {
    const org = textEl(newId, g, 'brand', st.brand, x, y, w, opts.orgName.trim());
    els.push(org);
    y += org.h + 50;
  } else y += 50;
  const title = textEl(newId, g, 'title', { ...st.title, fontSize: 30, lineHeight: 1.2 }, x, y, w, opts.title || 'Untitled');
  els.push(title);
  y += title.h + 4;
  if (opts.subtitle?.trim()) {
    const sub = textEl(newId, g, 'subtitle', { ...st.subtitle, fontSize: 13 }, x, y, w, opts.subtitle.trim());
    els.push(sub);
    y += sub.h;
  }
  y += 8;
  els.push(line(newId, g, x, y, 60, accentOf(t), 1.2));
  const meta = [opts.client?.trim() ? `${L.preparedFor}: ${opts.client.trim()}` : '', opts.date?.trim() ? `${L.date}: ${opts.date.trim()}` : ''].filter(Boolean).join('\n');
  if (meta) els.push(textEl(newId, g, 'subtitle', { ...st.body, color: t.muted }, x, size.h - 70, w, meta));
  return { id: newId('page'), w: size.w, h: size.h, elements: els };
}

/** Is [page] a cover page made by [buildCoverPage]? */
export const isCoverPage = (page: DocPage) => page.elements.length > 0 && page.elements.every((el) => el.group === COVER_GROUP);

/** The document with a cover page first (replacing an earlier cover). */
export function withCoverPage(doc: PageDoc, opts: CoverOptions, newId: NewId): PageDoc {
  const first = doc.pages[0]!;
  const cover = buildCoverPage(doc, opts, newId, { w: first.w, h: first.h });
  const rest = doc.pages.filter((p) => !isCoverPage(p));
  return { ...doc, pages: [cover, ...rest] };
}

export interface HeaderFooterOptions {
  /** Left side of the header (usually the organisation name). */
  headerText?: string;
  /** Logo at the right of the header. */
  showLogo?: boolean;
  /** Left side of the footer. */
  footerText?: string;
  /** "Page 1 of 3" at the right of the footer. */
  pageNumbers?: boolean;
  /** Leave the cover page without header and footer. */
  skipCover?: boolean;
}

/** Header and footer elements for one page (inside the top and bottom margins). */
export function headerFooterElements(doc: Pick<PageDoc, 'theme' | 'language'>, page: { w: number; h: number }, opts: HeaderFooterOptions, newId: NewId): PageElement[] {
  const t = doc.theme;
  const st = styles(t);
  const L = blockLabels(doc.language);
  const x = t.margin.left;
  const w = page.w - t.margin.left - t.margin.right;
  const small: TextStyle = { ...st.footer, fontSize: 8.5, lineHeight: 1.3 };
  const els: PageElement[] = [];
  const headerY = Math.max(4, t.margin.top - 11);
  const hasHeader = !!opts.headerText?.trim() || (opts.showLogo && !!t.logo);
  if (hasHeader) {
    if (opts.headerText?.trim()) els.push(textEl(newId, HEADER_GROUP, 'footer', { ...small, color: t.muted }, x, headerY + 2, w * 0.7, opts.headerText.trim()));
    if (opts.showLogo && t.logo) els.push(logo(newId, HEADER_GROUP, x + w - 24, headerY, 24, 7));
    els.push(line(newId, HEADER_GROUP, x, headerY + 8.5, w, t.rule));
  }
  const footerY = page.h - t.margin.bottom + 5;
  if (opts.footerText?.trim() || opts.pageNumbers) {
    els.push(line(newId, FOOTER_GROUP, x, footerY, w, t.rule));
    if (opts.footerText?.trim()) els.push(textEl(newId, FOOTER_GROUP, 'footer', small, x, footerY + 1.5, w * 0.7, opts.footerText.trim()));
    if (opts.pageNumbers) els.push(textEl(newId, FOOTER_GROUP, 'footer', { ...small, align: 'right' }, x + w * 0.6, footerY + 1.5, w * 0.4, L.page));
  }
  return els;
}

/** The document with the header & footer preset on every page (replacing an earlier one). */
export function withHeaderFooter(doc: PageDoc, opts: HeaderFooterOptions, newId: NewId): PageDoc {
  return {
    ...doc,
    pages: doc.pages.map((p) => {
      const kept = p.elements.filter((el) => el.group !== HEADER_GROUP && el.group !== FOOTER_GROUP);
      if (opts.skipCover !== false && isCoverPage({ ...p, elements: kept })) return { ...p, elements: kept };
      return { ...p, elements: [...kept, ...headerFooterElements(doc, p, opts, newId)] };
    }),
  };
}

/** Removes the header & footer preset from every page. */
export function withoutHeaderFooter(doc: PageDoc): PageDoc {
  return { ...doc, pages: doc.pages.map((p) => ({ ...p, elements: p.elements.filter((el) => el.group !== HEADER_GROUP && el.group !== FOOTER_GROUP) })) };
}

export interface SignatureOptions {
  name?: string;
  title?: string;
  date?: string;
  /** Caption above the line, e.g. "Signature" or "For the client". */
  label?: string;
}

/** A signature block (caption, line, name, title, date) at [at]; 70 mm wide. */
export function buildSignatureBlock(doc: Pick<PageDoc, 'theme' | 'language'>, at: { x: number; y: number }, opts: SignatureOptions, newId: NewId): PageElement[] {
  const t = doc.theme;
  const st = styles(t);
  const L = blockLabels(doc.language);
  const g = `preset.signature.${newId('sig')}`;
  const w = 70;
  const els: PageElement[] = [];
  let y = at.y;
  const caption = textEl(newId, g, 'free', { ...st.footer, color: t.muted }, at.x, y, w, opts.label?.trim() || L.signature);
  els.push(caption);
  y += caption.h + 12;
  els.push(line(newId, g, at.x, y, w, t.text, 0.35));
  y += 1.5;
  const name = textEl(newId, g, 'free', { ...st.body, fontWeight: 700, lineHeight: 1.35 }, at.x, y, w, opts.name?.trim() || L.name);
  els.push(name);
  y += name.h;
  const details = [opts.title?.trim() || L.title, `${L.date}: ${opts.date?.trim() || ''}`.trim()].join('\n');
  els.push(textEl(newId, g, 'free', { ...st.body, fontSize: 10, color: t.muted, lineHeight: 1.4 }, at.x, y, w, details));
  return els;
}

/** Where a signature block fits on [page]: below the lowest element, else at the bottom margin. */
export function signaturePlacement(doc: Pick<PageDoc, 'theme'>, page: DocPage, height = 34): { x: number; y: number } {
  const t = doc.theme;
  const content = page.elements.filter((el) => el.group !== HEADER_GROUP && el.group !== FOOTER_GROUP);
  const bottom = content.reduce((m, el) => Math.max(m, el.y + el.h), t.margin.top);
  const limit = page.h - t.margin.bottom - height;
  return { x: t.margin.left, y: roundMm(Math.min(Math.max(bottom + 10, t.margin.top), limit)) };
}
