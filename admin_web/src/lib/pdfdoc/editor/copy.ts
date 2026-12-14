/**
 * "Copy to other version": copies elements or whole pages from a client document into its
 * team member sibling (or back) (pure).
 *
 * Copies become the user's own content in the target: AI bindings, pending AI updates and flow
 * chains are dropped, so AI sync in the target never rewrites or duplicates them. Uploaded
 * images belong to one document, so their asset ids are remapped to copies made in the target.
 */

import type { DocAudience, DocPage, PageDoc, PageElement } from '../types.ts';
import { roundMm } from '../units.ts';
import { newId } from './state.ts';

export type CopyPayload =
  | { kind: 'elements'; pageIndex: number; elements: PageElement[] }
  | { kind: 'pages'; pages: DocPage[] };

export interface CopyResult {
  doc: PageDoc;
  /** Page of the target that received the copy (the first one for pages). */
  pageIndex: number;
  /** Number of elements or pages copied. */
  count: number;
}

export function siblingAudience(a: DocAudience): DocAudience {
  return a === 'client' ? 'team' : 'client';
}

export function audienceLabel(a: DocAudience): string {
  return a === 'client' ? 'Client version' : 'Team member version';
}

/** Uploaded asset ids used by [payload] (they must be copied into the target first). */
export function payloadAssetIds(payload: CopyPayload): string[] {
  const els = payload.kind === 'elements' ? payload.elements : payload.pages.flatMap((p) => p.elements);
  return [...new Set(els.flatMap((el) => (el.type === 'image' && el.src.kind === 'asset' ? [el.src.assetId] : [])))];
}

/** A copy of [el] with fresh ids, owned by the user (no AI binding), with remapped images. */
export function toUserCopy(el: PageElement, assetMap: Readonly<Record<string, string>> = {}): PageElement {
  const copy = structuredClone(el) as PageElement;
  copy.id = newId('el');
  copy.source = 'user';
  delete copy.ai;
  delete copy.pendingAi;
  delete copy.userEdited;
  if (copy.type === 'text') {
    delete copy.flow;
    copy.blocks = copy.blocks.map((b) => {
      const { ai: _ai, ...rest } = b;
      return { ...rest, id: newId('b') };
    });
  } else if (copy.type === 'table') {
    copy.rows = copy.rows.map((r) => ({ ...r, id: newId('row') }));
  } else if (copy.type === 'image' && copy.src.kind === 'asset') {
    const mapped = assetMap[copy.src.assetId];
    if (mapped) copy.src = { kind: 'asset', assetId: mapped };
  }
  return copy;
}

/** Keeps a copied element on the target page (pages can differ in size). */
function fitOnPage(el: PageElement, page: DocPage): PageElement {
  const w = Math.min(el.w, page.w);
  const h = Math.min(el.h, page.h);
  return { ...el, w, h, x: roundMm(Math.min(Math.max(0, el.x), page.w - w)), y: roundMm(Math.min(Math.max(0, el.y), page.h - h)) } as PageElement;
}

/**
 * Puts [payload] into [target]: elements go on the same page number (or the last page) on top
 * of what is there; pages are appended at the end.
 */
export function copyIntoDocument(target: PageDoc, payload: CopyPayload, assetMap: Readonly<Record<string, string>> = {}): CopyResult {
  const doc = structuredClone(target);
  if (payload.kind === 'elements') {
    const pageIndex = Math.max(0, Math.min(payload.pageIndex, doc.pages.length - 1));
    const page = doc.pages[pageIndex]!;
    const copies = payload.elements.map((el) => fitOnPage(toUserCopy(el, assetMap), page));
    page.elements.push(...copies);
    return { doc, pageIndex, count: copies.length };
  }
  const pageIndex = doc.pages.length;
  for (const src of payload.pages) {
    doc.pages.push({ ...structuredClone(src), id: newId('page'), elements: src.elements.map((el) => toUserCopy(el, assetMap)) });
  }
  return { doc, pageIndex, count: payload.pages.length };
}

/** One-line feedback after a copy. */
export function copySummary(payload: CopyPayload, result: CopyResult, targetAudience: DocAudience): string {
  const where = audienceLabel(targetAudience);
  if (payload.kind === 'elements') {
    return `Copied ${result.count} item${result.count === 1 ? '' : 's'} to page ${result.pageIndex + 1} of the ${where}.`;
  }
  const last = result.pageIndex + result.count;
  return result.count === 1
    ? `Copied the page to the ${where} as page ${result.pageIndex + 1}.`
    : `Copied ${result.count} pages to the ${where} as pages ${result.pageIndex + 1}–${last}.`;
}
