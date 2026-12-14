/**
 * Organisation PDF templates (pure, client-safe): what a template stores, built-in templates,
 * and applying a template to a document.
 *
 * - "Apply" keeps the document's content and takes the template's look: theme (colours, font,
 *   logo), the header & footer preset and the cover page.
 * - "Start from" replaces the pages with a copy of the template's pages. Generated sections
 *   that disappear are remembered (`deletedKeys`) so AI sync does not add them back on top.
 */

import { z } from 'zod';

import type { DocLanguage } from '../pdf/labels.ts';
import { blockLabels, COVER_GROUP, FOOTER_GROUP, HEADER_GROUP, isCoverPage, withCoverPage, withHeaderFooter, type NewId } from './blocks.ts';
import { applyBranding, brandingOfDoc } from './branding.ts';
import { withTombstones } from './sync.ts';
import { docAudienceSchema, type DocPage, type DocTheme, type PageDoc, type PageElement } from './types.ts';
import { blankPage, DEFAULT_THEME } from './units.ts';

export const templateMetaSchema = z.object({
  name: z.string().trim().min(1, 'Name the template.').max(80),
  description: z.string().trim().max(300).optional(),
  /** Which version it is meant for; empty = both. */
  audience: docAudienceSchema.nullable().optional(),
  /** New documents (of this audience) start with this template's look. */
  isDefault: z.boolean().optional(),
});

export type TemplateMeta = z.infer<typeof templateMetaSchema>;

export interface TemplateSummary {
  id: string;
  name: string;
  description: string;
  audience: 'client' | 'team' | null;
  isDefault: boolean;
  builtIn?: boolean;
  pageCount: number;
  createdBy?: string | null;
  updatedAt?: string;
}

/** A document turned into a template: AI bindings, pending updates and sync data are dropped. */
export function templateContentFromDoc(doc: PageDoc): PageDoc {
  const strip = (el: PageElement): PageElement => {
    const copy = structuredClone(el) as PageElement & { ai?: unknown; pendingAi?: unknown; userEdited?: unknown };
    delete copy.ai;
    delete copy.pendingAi;
    delete copy.userEdited;
    if (copy.source === 'ai') copy.source = 'template';
    if (copy.type === 'text') {
      delete copy.flow;
      copy.blocks = copy.blocks.map(({ ai: _ai, ...b }) => b);
    }
    return copy;
  };
  const { deletedKeys: _d, meta, ...rest } = doc;
  return {
    ...rest,
    pages: doc.pages.map((p) => ({ ...p, elements: p.elements.map(strip) })),
    meta: { ...(meta?.createdAt ? { createdAt: meta.createdAt } : {}), generator: 'template@1' },
  };
}

const cloneWithIds = (el: PageElement, newId: NewId): PageElement => {
  const copy = structuredClone(el) as PageElement;
  copy.id = newId('el');
  if (copy.type === 'text') copy.blocks = copy.blocks.map((b) => ({ ...b, id: newId('b') }));
  return copy;
};

/** Applies a template's look (theme, header & footer, cover page) to [doc], keeping its content. */
export function applyTemplate(doc: PageDoc, template: Pick<PageDoc, 'theme' | 'pages'>, newId: NewId): PageDoc {
  // Theme: colours, font and logo (brand-coloured elements follow the new colours); margins stay.
  const theme: DocTheme = { ...structuredClone(template.theme), margin: doc.theme.margin };
  const branded = applyBranding(doc, brandingOfDoc({ ...doc, theme }), newId);
  let next: PageDoc = { ...branded, theme: { ...theme, ...(theme.logo ?? branded.theme.logo ? { logo: theme.logo ?? branded.theme.logo } : {}) } };

  // Header & footer: copy the template's preset (from its first non-cover page) onto every page.
  const source = template.pages.find((p) => !isCoverPage(p) && p.elements.some((el) => el.group === HEADER_GROUP || el.group === FOOTER_GROUP));
  if (source) {
    const chrome = source.elements.filter((el) => el.group === HEADER_GROUP || el.group === FOOTER_GROUP);
    next = {
      ...next,
      pages: next.pages.map((p) => {
        const kept = p.elements.filter((el) => el.group !== HEADER_GROUP && el.group !== FOOTER_GROUP);
        if (isCoverPage({ ...p, elements: kept })) return { ...p, elements: kept };
        const dy = p.h - source.h;
        return { ...p, elements: [...kept, ...chrome.map((el) => ({ ...cloneWithIds(el, newId), y: el.group === FOOTER_GROUP ? el.y + dy : el.y }) as PageElement)] };
      }),
    };
  }

  // Cover page: the template's cover replaces the document's (if any).
  const cover = template.pages.find(isCoverPage);
  if (cover) {
    const page: DocPage = { ...structuredClone(cover), id: newId('page'), elements: cover.elements.map((el) => cloneWithIds(el, newId)) };
    // Keep the document title on the cover.
    const title = page.elements.find((el) => el.type === 'text' && el.role === 'title');
    if (title && title.type === 'text' && doc.title.trim()) title.blocks = [{ id: newId('b'), kind: 'paragraph', runs: [{ text: doc.title.trim() }] }];
    next = { ...next, pages: [page, ...next.pages.filter((p) => !isCoverPage(p))] };
  }
  return next;
}

/** Replaces [doc]'s pages with a copy of the template's pages (keeps id, scope, audience, language, title). */
export function startFromTemplate(doc: PageDoc, template: Pick<PageDoc, 'theme' | 'pages'>, newId: NewId): PageDoc {
  const pages = template.pages.map((p) => ({ ...structuredClone(p), id: newId('page'), elements: p.elements.map((el) => cloneWithIds(el, newId)) }));
  const next: PageDoc = { ...doc, theme: structuredClone(template.theme), pages: pages.length ? pages : [blankPage(newId('page'))] };
  return withTombstones(doc, next);
}

export interface BuiltInTemplate {
  id: string;
  name: string;
  description: string;
  build: (opts: { theme: DocTheme; language: DocLanguage; title: string; orgName?: string; date?: string }, newId: NewId) => Pick<PageDoc, 'theme' | 'pages'>;
}

function shell(theme: DocTheme, language: DocLanguage, newId: NewId): PageDoc {
  return { schemaVersion: 1, id: 'tpl', title: '', fileTitle: '', scope: { kind: 'project', id: 'tpl' }, audience: 'client', language, theme, pages: [blankPage(newId('page'))] };
}

/** Templates every organisation has. */
export const BUILT_IN_TEMPLATES: BuiltInTemplate[] = [
  {
    id: 'builtin:branded-report',
    name: 'Branded report',
    description: 'Cover page, header with your logo and name, footer with page numbers.',
    build: ({ theme, language, title, orgName, date }, newId) => {
      let d = withHeaderFooter(shell(theme, language, newId), { headerText: orgName, showLogo: true, footerText: orgName, pageNumbers: true }, newId);
      d = withCoverPage(d, { title, orgName, date }, newId);
      return { theme: d.theme, pages: d.pages };
    },
  },
  {
    id: 'builtin:simple-footer',
    name: 'Simple with page numbers',
    description: 'No cover; a quiet footer with your name and page numbers.',
    build: ({ theme, language, orgName }, newId) => {
      const d = withHeaderFooter(shell(theme, language, newId), { footerText: orgName, pageNumbers: true }, newId);
      return { theme: d.theme, pages: d.pages };
    },
  },
  {
    id: 'builtin:classic',
    name: 'Classic (default look)',
    description: 'The standard Briefly look: blue headings, Noto font, no header or footer.',
    build: ({ theme, language }, newId) => {
      const d = shell({ ...DEFAULT_THEME, margin: theme.margin }, language, newId);
      return { theme: d.theme, pages: d.pages };
    },
  },
];

export function builtInTemplateSummaries(): TemplateSummary[] {
  return BUILT_IN_TEMPLATES.map((t) => ({ id: t.id, name: t.name, description: t.description, audience: null, isDefault: false, builtIn: true, pageCount: 0 }));
}

export const isBuiltInTemplateId = (id: string) => id.startsWith('builtin:');

/** Labels used when building the preset (re-exported for the editor). */
export { blockLabels, COVER_GROUP };
