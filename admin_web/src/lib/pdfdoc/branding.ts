/**
 * Organisation branding for page documents (pure, client-safe): logo, brand colours, font and
 * the organisation name. Stored once per organisation and applied to a document's theme; the
 * Noto Devanagari face always stays in the font fallback chain so Hindi renders with any font.
 */

import { z } from 'zod';

import { PDF_FONT_FAMILY } from '../pdf/document.ts';
import { imageSourceSchema, type DocTheme, type LogoElement, type PageDoc, type PageElement } from './types.ts';
import { DEFAULT_THEME, roundMm } from './units.ts';

const color = z.string().regex(/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, 'Expected a hex colour');

/**
 * Fonts offered for documents. Latin text uses the chosen face; Devanagari (Hindi) always
 * falls back to the bundled Noto Sans Devanagari, so every choice works in every language.
 */
export const DOC_FONTS = [
  { id: PDF_FONT_FAMILY, label: 'Noto Sans (default)' },
  { id: 'Arial', label: 'Arial' },
  { id: 'Helvetica', label: 'Helvetica' },
  { id: 'Georgia', label: 'Georgia (serif)' },
  { id: 'Times New Roman', label: 'Times New Roman (serif)' },
  { id: 'Verdana', label: 'Verdana' },
  { id: 'Trebuchet MS', label: 'Trebuchet MS' },
] as const;

export const docFontIds = DOC_FONTS.map((f) => f.id) as [string, ...string[]];

/** CSS font-family list for [font]: the chosen face, then the bundled Noto (Latin + Devanagari). */
export function fontStack(font: string): string {
  const safe = font.replace(/['"\\;{}<>]/g, '');
  const faces = [safe, PDF_FONT_FAMILY, 'Noto Sans', 'Noto Sans Devanagari', 'Arial', 'sans-serif'];
  return [...new Set(faces)].map((f) => (f === 'sans-serif' ? f : `'${f}'`)).join(',');
}

export const orgBrandingSchema = z.object({
  /** Shown in the document brand line, headers and footers. */
  orgName: z.string().trim().max(120).optional(),
  /** Logo image (URL or a small data URL; uploads are resized in the browser). */
  logo: imageSourceSchema.optional(),
  /** Headings, rules and brand line. */
  primary: color,
  /** Cover bars, highlights and table headers. */
  accent: color.optional(),
  fontFamily: z.enum(docFontIds),
  /** Client documents must be approved before they are shared or emailed (default off). */
  requireClientApproval: z.boolean().optional(),
});

export type OrgBranding = z.infer<typeof orgBrandingSchema>;

export const DEFAULT_BRANDING: OrgBranding = { primary: DEFAULT_THEME.primary, fontFamily: PDF_FONT_FAMILY };

/** Logo data URLs are kept small: documents are limited to 3 MB. */
export const MAX_LOGO_DATA_URL = 400_000;

export function validateBranding(raw: unknown): OrgBranding {
  const b = orgBrandingSchema.parse(raw);
  if (b.logo?.kind === 'data' && b.logo.dataUrl.length > MAX_LOGO_DATA_URL) throw new Error('The logo is too large. Use an image under 300 KB.');
  return b;
}

/** Branding from the organisation profile (name and logo URL) when nothing was saved yet. */
export function brandingFromOrganization(org: { name?: string | null; logoUrl?: string | null } | null | undefined): OrgBranding {
  const logo = org?.logoUrl && /^https?:\/\//.test(org.logoUrl) ? { kind: 'url' as const, url: org.logoUrl } : undefined;
  return { ...DEFAULT_BRANDING, ...(org?.name ? { orgName: org.name } : {}), ...(logo ? { logo } : {}) };
}

/** The theme with the branding applied (layout values such as margins are kept). */
export function brandedTheme(theme: DocTheme, b: OrgBranding): DocTheme {
  const next: DocTheme = { ...theme, primary: b.primary, fontFamily: b.fontFamily };
  if (b.accent) next.accent = b.accent;
  else delete next.accent;
  if (b.logo) next.logo = b.logo;
  return next;
}

const same = (a: string | undefined, b: string | undefined) => !!a && !!b && a.toLowerCase() === b.toLowerCase();

/** Element with the old brand colours swapped for the new ones (only colours that came from the theme). */
function recolor(el: PageElement, from: DocTheme, to: DocTheme): PageElement {
  const swap = (c: string | undefined) => (same(c, from.primary) ? to.primary : from.accent && same(c, from.accent) ? (to.accent ?? to.primary) : c);
  switch (el.type) {
    case 'text':
      return {
        ...el,
        style: { ...el.style, color: swap(el.style.color)! },
        blocks: el.blocks.map((b) => ({ ...b, runs: b.runs.map((r) => (r.color ? { ...r, color: swap(r.color) } : r)) })),
      };
    case 'shape':
      return { ...el, ...(el.fill ? { fill: swap(el.fill) } : {}), ...(el.stroke ? { stroke: swap(el.stroke) } : {}) };
    case 'table':
      return { ...el, style: { ...el.style, color: swap(el.style.color)! } };
    default:
      return el;
  }
}

/** Logo element placed at the top right of the first page (inside the top margin area). */
export function logoElement(id: string, page: { w: number }, theme: DocTheme): LogoElement {
  const h = 12;
  const w = 36;
  return { id, type: 'logo', x: roundMm(page.w - theme.margin.right - w), y: roundMm(Math.max(4, theme.margin.top - 4)), w, h, fit: 'contain', source: 'template', group: 'preset.logo' };
}

/**
 * Applies [b] to [doc]: theme colours, font and logo; brand-coloured elements follow the new
 * colours; the brand line shows the organisation name; a logo is added to the first page when
 * the document has none. Locked elements keep their look. Returns a new document.
 */
export function applyBranding(doc: PageDoc, b: OrgBranding, newId: (prefix: string) => string = (p) => `${p}_brand`): PageDoc {
  const from = doc.theme;
  const theme = brandedTheme(from, b);
  const pages = doc.pages.map((p) => ({
    ...p,
    elements: p.elements.map((el) => {
      if (el.locked) return el;
      let next = recolor(el, from, theme);
      if (b.orgName && next.type === 'text' && next.role === 'brand' && next.source !== 'user') {
        next = { ...next, blocks: [{ ...(next.blocks[0] ?? { id: newId('b'), kind: 'paragraph' as const }), runs: [{ text: b.orgName }] }] };
      }
      return next;
    }),
  }));
  const hasLogo = pages.some((p) => p.elements.some((el) => el.type === 'logo'));
  if (theme.logo && !hasLogo && pages[0]) {
    pages[0] = { ...pages[0], elements: [...pages[0].elements, logoElement(newId('el'), pages[0], theme)] };
  }
  return { ...doc, theme, pages };
}

/** The branding a document currently uses (for the branding dialog). */
export function brandingOfDoc(doc: PageDoc, orgName?: string): OrgBranding {
  const font = (docFontIds as string[]).includes(doc.theme.fontFamily) ? doc.theme.fontFamily : DEFAULT_BRANDING.fontFamily;
  return {
    primary: doc.theme.primary.length === 9 ? doc.theme.primary.slice(0, 7) : doc.theme.primary,
    ...(doc.theme.accent ? { accent: doc.theme.accent } : {}),
    fontFamily: font as OrgBranding['fontFamily'],
    ...(doc.theme.logo ? { logo: doc.theme.logo } : {}),
    ...(orgName ? { orgName } : {}),
  };
}
