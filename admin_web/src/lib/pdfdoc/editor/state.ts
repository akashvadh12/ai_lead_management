/**
 * Editor state and commands for page documents (pure, framework-free).
 *
 * Every change goes through `editorReducer`, which records undo history (coalescing rapid
 * changes such as drags and typing into one step) and keeps AI bindings honest: editing
 * AI-bound text sets `userEdited` only while the text differs from the AI base hash.
 */

import { blockText } from '../text.ts';
import { acceptAllPendingUpdates, acceptPendingUpdate, dismissPendingUpdate, mergePendingUpdate, withTombstones } from '../sync.ts';
import { moveSectionTo, setSectionHidden } from '../structure.ts';
import { withTranscripts } from '../transcripts.ts';
import { blankPage, contentHash, hashText, roundMm } from '../units.ts';
import type { DocPage, PageDoc, PageElement, TextBlock, TextElement } from '../types.ts';

export interface EditorState {
  doc: PageDoc;
  pageIndex: number;
  selection: string[];
  past: PageDoc[];
  future: PageDoc[];
  /** Coalescing key of the last change (same key within the window → one undo step). */
  lastKey: string | null;
  lastAt: number;
  clipboard: PageElement[];
  /** Bumped on every document change; the auto-saver watches it. */
  version: number;
}

export const HISTORY_LIMIT = 100;
export const COALESCE_MS = 800;
/** Smallest width/height an element can be patched to (mm). */
export const MIN_ELEMENT_MM = 0.2;

/** A transcript never shows in the editor: it waits (switched off) in the document until it is opted into at export. */
export function createEditorState(saved: PageDoc): EditorState {
  const doc = withTranscripts(saved, false);
  return { doc, pageIndex: 0, selection: [], past: [], future: [], lastKey: null, lastAt: 0, clipboard: [], version: 0 };
}

let idCounter = 0;
/** Unique id for new elements, blocks and pages. */
export function newId(prefix: string): string {
  idCounter += 1;
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}${rand}${idCounter}`;
}

export type ElementPatch = Partial<Pick<PageElement, 'x' | 'y' | 'w' | 'h' | 'rotation' | 'opacity' | 'hidden'>>;

export type EditorAction =
  | { type: 'select'; ids: string[]; additive?: boolean }
  | { type: 'setPage'; index: number }
  | { type: 'patchElements'; patches: Record<string, ElementPatch>; key?: string }
  | { type: 'updateElement'; id: string; element: PageElement; key?: string }
  | { type: 'setTextBlocks'; id: string; blocks: TextBlock[]; key?: string }
  | { type: 'nudge'; dx: number; dy: number }
  | { type: 'addElement'; element: PageElement }
  /** Adds several elements to the current page (ready-made blocks) and selects them. */
  | { type: 'addElements'; elements: PageElement[] }
  /** Replaces the whole document as one undoable step (branding, templates, cover / header presets). */
  | { type: 'applyDoc'; doc: PageDoc; pageIndex?: number }
  /**
   * AI rewrite: replaces one block ([blockIndex]) or all blocks of a text box with [blocks];
   * the box counts as edited by the user (AI sync then offers updates instead of overwriting).
   */
  | { type: 'rewriteText'; id: string; blocks: TextBlock[]; blockIndex: number | null }
  | { type: 'deleteSelected' }
  | { type: 'duplicateSelected' }
  | { type: 'copy' }
  | { type: 'paste' }
  | { type: 'zOrder'; dir: 'front' | 'back' | 'forward' | 'backward' }
  | { type: 'toggleLock' }
  | { type: 'addPage'; after?: number }
  | { type: 'duplicatePage'; index: number }
  | { type: 'movePage'; from: number; to: number }
  | { type: 'deletePage'; index: number }
  | { type: 'setSectionHidden'; key: string; hidden: boolean }
  | { type: 'moveSection'; key: string; to: number }
  | { type: 'replaceDoc'; doc: PageDoc; resetHistory?: boolean }
  | { type: 'undo' }
  | { type: 'redo' }
  | { type: 'acceptAi'; id: string }
  | { type: 'mergeAi'; id: string }
  | { type: 'dismissAi'; id: string }
  | { type: 'acceptAllAi' }
  | { type: 'setTitle'; title: string }
  | { type: 'patchPage'; index: number; patch: Partial<Pick<DocPage, 'background'>> };

function currentPage(state: EditorState): DocPage {
  return state.doc.pages[state.pageIndex] ?? state.doc.pages[0]!;
}

function mapPage(doc: PageDoc, index: number, fn: (p: DocPage) => DocPage): PageDoc {
  return { ...doc, pages: doc.pages.map((p, i) => (i === index ? fn(p) : p)) };
}

/** Applies [nextDoc] as one history step (or merges into the previous one when [key] repeats). */
function commit(state: EditorState, nextDoc: PageDoc, key: string | null, extra: Partial<EditorState> = {}, now = Date.now()): EditorState {
  if (nextDoc === state.doc) return { ...state, ...extra };
  const coalesce = key !== null && key === state.lastKey && now - state.lastAt < COALESCE_MS;
  const past = coalesce ? state.past : [...state.past, state.doc].slice(-HISTORY_LIMIT);
  return { ...state, ...extra, doc: nextDoc, past, future: [], lastKey: key, lastAt: now, version: state.version + 1 };
}

/** Recomputes `userEdited` for a text element from its blocks' AI base hashes. */
export function withEditFlags(el: TextElement): TextElement {
  const blocks = el.blocks.map((b) => b);
  const edited = blocks.some((b) => b.ai && hashText(blockText(b)) !== b.ai.baseHash);
  const aiBlocks = blocks.filter((b) => b.ai);
  // Removing or adding paragraphs inside an AI box also counts as an edit.
  const structural = el.ai ? el.ai.baseText !== undefined && contentHash(blocks.map(blockText).join('\n')) !== el.ai.baseHash && aiBlocks.length === 0 : false;
  const userEdited = edited || structural || (el.source === 'ai' && blocks.some((b) => !b.ai && blockText(b).trim() !== ''));
  if (!el.ai && !aiBlocks.length) return el;
  return { ...el, userEdited: userEdited || undefined };
}

/** Is this block's text different from its AI base? */
export function isBlockEdited(b: TextBlock): boolean {
  return !!b.ai && hashText(blockText(b)) !== b.ai.baseHash;
}

function cloneElement(el: PageElement, offset: number): PageElement {
  const copy = structuredClone(el) as PageElement;
  copy.id = newId('el');
  copy.x = roundMm(copy.x + offset);
  copy.y = roundMm(copy.y + offset);
  if (copy.type === 'text') {
    copy.blocks = copy.blocks.map((b) => ({ ...b, id: newId('b') }));
    delete copy.flow;
  }
  return copy;
}

export function editorReducer(state: EditorState, action: EditorAction, now = Date.now()): EditorState {
  const page = currentPage(state);
  switch (action.type) {
    case 'select': {
      if (!action.additive) return { ...state, selection: action.ids };
      const set = new Set(state.selection);
      for (const id of action.ids) {
        if (set.has(id)) set.delete(id);
        else set.add(id);
      }
      return { ...state, selection: [...set] };
    }
    case 'setPage':
      return { ...state, pageIndex: Math.max(0, Math.min(action.index, state.doc.pages.length - 1)), selection: [] };
    case 'patchElements': {
      const next = mapPage(state.doc, state.pageIndex, (p) => ({
        ...p,
        elements: p.elements.map((el) => {
          const patch = action.patches[el.id];
          if (!patch || el.locked) return el;
          const out = { ...el, ...patch } as PageElement;
          // Clamp only what changed, so thin elements (lines) keep their thickness when moved.
          for (const k of ['x', 'y', 'w', 'h'] as const) {
            if (patch[k] !== undefined) out[k] = roundMm(Math.max(k === 'w' || k === 'h' ? MIN_ELEMENT_MM : -1000, out[k]));
          }
          if (patch.rotation !== undefined) out.rotation = Math.round(patch.rotation * 10) / 10 || undefined;
          return out;
        }),
      }));
      return commit(state, next, action.key ?? null, {}, now);
    }
    case 'updateElement': {
      const next = mapPage(state.doc, state.pageIndex, (p) => ({
        ...p,
        elements: p.elements.map((el) => (el.id === action.id ? (action.element.type === 'text' ? withEditFlags(action.element) : action.element) : el)),
      }));
      return commit(state, next, action.key ?? null, {}, now);
    }
    case 'setTextBlocks': {
      const next = mapPage(state.doc, state.pageIndex, (p) => ({
        ...p,
        elements: p.elements.map((el) => (el.id === action.id && el.type === 'text' ? withEditFlags({ ...el, blocks: action.blocks }) : el)),
      }));
      return commit(state, next, action.key ?? `text:${action.id}`, {}, now);
    }
    case 'nudge': {
      if (!state.selection.length) return state;
      const patches: Record<string, ElementPatch> = {};
      for (const el of page.elements) if (state.selection.includes(el.id)) patches[el.id] = { x: el.x + action.dx, y: el.y + action.dy };
      return editorReducer(state, { type: 'patchElements', patches, key: 'nudge' }, now);
    }
    case 'addElement': {
      const next = mapPage(state.doc, state.pageIndex, (p) => ({ ...p, elements: [...p.elements, action.element] }));
      return commit(state, next, null, { selection: [action.element.id] }, now);
    }
    case 'addElements': {
      if (!action.elements.length) return state;
      const next = mapPage(state.doc, state.pageIndex, (p) => ({ ...p, elements: [...p.elements, ...action.elements] }));
      return commit(state, next, null, { selection: action.elements.map((e) => e.id) }, now);
    }
    case 'applyDoc': {
      const doc = withTranscripts(action.doc, false);
      const pageIndex = Math.max(0, Math.min(action.pageIndex ?? state.pageIndex, doc.pages.length - 1));
      return commit(state, doc, null, { pageIndex, selection: [] }, now);
    }
    case 'rewriteText': {
      if (!action.blocks.length) return state;
      let found = false;
      const pages = state.doc.pages.map((p) => ({
        ...p,
        elements: p.elements.map((el) => {
          if (el.id !== action.id || el.type !== 'text' || el.locked) return el;
          found = true;
          const blocks = action.blockIndex === null || !el.blocks[action.blockIndex] ? action.blocks : [...el.blocks.slice(0, action.blockIndex), ...action.blocks, ...el.blocks.slice(action.blockIndex + 1)];
          const next: TextElement = { ...el, blocks };
          if (el.ai || el.source === 'ai' || el.blocks.some((b) => b.ai)) next.userEdited = true;
          return next;
        }),
      }));
      return found ? commit(state, { ...state.doc, pages }, null, {}, now) : state;
    }
    case 'deleteSelected': {
      const sel = new Set(state.selection);
      if (!sel.size) return state;
      const next = mapPage(state.doc, state.pageIndex, (p) => ({ ...p, elements: p.elements.filter((el) => !sel.has(el.id) || el.locked) }));
      // Deleted AI sections are remembered so AI sync never brings them back.
      return commit(state, withTombstones(state.doc, next), null, { selection: [] }, now);
    }
    case 'duplicateSelected': {
      const copies = page.elements.filter((el) => state.selection.includes(el.id)).map((el) => cloneElement(el, 4));
      if (!copies.length) return state;
      const next = mapPage(state.doc, state.pageIndex, (p) => ({ ...p, elements: [...p.elements, ...copies] }));
      return commit(state, next, null, { selection: copies.map((c) => c.id) }, now);
    }
    case 'copy':
      return { ...state, clipboard: page.elements.filter((el) => state.selection.includes(el.id)).map((el) => structuredClone(el) as PageElement) };
    case 'paste': {
      if (!state.clipboard.length) return state;
      // Same page: offset so the copy is visible; another page: keep the position.
      const samePage = state.clipboard.some((c) => page.elements.some((el) => el.id === c.id));
      const copies = state.clipboard.map((el) => cloneElement(el, samePage ? 4 : 0));
      const next = mapPage(state.doc, state.pageIndex, (p) => ({ ...p, elements: [...p.elements, ...copies] }));
      return commit(state, next, null, { selection: copies.map((c) => c.id), clipboard: copies.map((c) => structuredClone(c) as PageElement) }, now);
    }
    case 'zOrder': {
      const sel = new Set(state.selection);
      if (!sel.size) return state;
      const els = [...page.elements];
      let ordered: PageElement[];
      if (action.dir === 'front') ordered = [...els.filter((e) => !sel.has(e.id)), ...els.filter((e) => sel.has(e.id))];
      else if (action.dir === 'back') ordered = [...els.filter((e) => sel.has(e.id)), ...els.filter((e) => !sel.has(e.id))];
      else {
        ordered = els;
        const step = action.dir === 'forward' ? 1 : -1;
        const idx = els.map((e, i) => (sel.has(e.id) ? i : -1)).filter((i) => i >= 0);
        if (step > 0) idx.reverse();
        for (const i of idx) {
          const j = i + step;
          if (j < 0 || j >= ordered.length || sel.has(ordered[j]!.id)) continue;
          [ordered[i], ordered[j]] = [ordered[j]!, ordered[i]!];
        }
      }
      const next = mapPage(state.doc, state.pageIndex, (p) => ({ ...p, elements: ordered }));
      return commit(state, next, null, {}, now);
    }
    case 'toggleLock': {
      const sel = new Set(state.selection);
      if (!sel.size) return state;
      const lock = page.elements.some((el) => sel.has(el.id) && !el.locked);
      const next = mapPage(state.doc, state.pageIndex, (p) => ({
        ...p,
        elements: p.elements.map((el) => (sel.has(el.id) ? ({ ...el, locked: lock || undefined } as PageElement) : el)),
      }));
      return commit(state, next, null, {}, now);
    }
    // "AI has an update": the doc-level helpers grow the box and reflow what is below it.
    case 'acceptAi': {
      const next = acceptPendingUpdate(state.doc, action.id, { newId });
      return next === state.doc ? state : commit(state, next, null, { pageIndex: Math.min(state.pageIndex, next.pages.length - 1) }, now);
    }
    case 'mergeAi': {
      const next = mergePendingUpdate(state.doc, action.id, { newId });
      return next === state.doc ? state : commit(state, next, null, { pageIndex: Math.min(state.pageIndex, next.pages.length - 1) }, now);
    }
    case 'dismissAi': {
      // Keep the user's text; the pending AI text becomes the new merge base so it is not offered again.
      const next = dismissPendingUpdate(state.doc, action.id);
      return next === state.doc ? state : commit(state, next, null, {}, now);
    }
    case 'acceptAllAi': {
      const next = acceptAllPendingUpdates(state.doc, { newId });
      return next === state.doc ? state : commit(state, next, null, { pageIndex: Math.min(state.pageIndex, next.pages.length - 1), selection: [] }, now);
    }
    case 'patchPage': {
      if (!state.doc.pages[action.index]) return state;
      const next = mapPage(state.doc, action.index, (p) => ({ ...p, ...action.patch }));
      return commit(state, next, `page:${action.index}`, {}, now);
    }
    case 'setTitle': {
      const title = action.title.slice(0, 200);
      if (title === state.doc.title) return state;
      return commit(state, { ...state.doc, title, fileTitle: title || state.doc.fileTitle }, 'title', {}, now);
    }
    case 'addPage': {
      const at = (action.after ?? state.pageIndex) + 1;
      const first = state.doc.pages[0]!;
      const pg = { ...blankPage(newId('page')), w: first.w, h: first.h };
      const pages = [...state.doc.pages.slice(0, at), pg, ...state.doc.pages.slice(at)];
      return commit(state, { ...state.doc, pages }, null, { pageIndex: at, selection: [] }, now);
    }
    case 'duplicatePage': {
      const src = state.doc.pages[action.index];
      if (!src) return state;
      const copy: DocPage = { ...structuredClone(src), id: newId('page'), elements: src.elements.map((el) => cloneElement(el, 0)) };
      const pages = [...state.doc.pages.slice(0, action.index + 1), copy, ...state.doc.pages.slice(action.index + 1)];
      return commit(state, { ...state.doc, pages }, null, { pageIndex: action.index + 1, selection: [] }, now);
    }
    case 'movePage': {
      const { from, to } = action;
      const n = state.doc.pages.length;
      if (from === to || from < 0 || to < 0 || from >= n || to >= n) return state;
      const pages = [...state.doc.pages];
      const [moved] = pages.splice(from, 1);
      pages.splice(to, 0, moved!);
      const currentId = page.id;
      return commit(state, { ...state.doc, pages }, null, { pageIndex: pages.findIndex((p) => p.id === currentId) }, now);
    }
    case 'deletePage': {
      if (state.doc.pages.length <= 1) return state;
      const pages = state.doc.pages.filter((_, i) => i !== action.index);
      return commit(state, withTombstones(state.doc, { ...state.doc, pages }), null, { pageIndex: Math.min(state.pageIndex, pages.length - 1), selection: [] }, now);
    }
    case 'setSectionHidden':
      return commit(state, setSectionHidden(state.doc, action.key, action.hidden, { newId }), null, { pageIndex: 0, selection: [] }, now);
    case 'moveSection':
      return commit(state, moveSectionTo(state.doc, action.key, action.to, { newId }), null, { pageIndex: 0, selection: [] }, now);
    case 'replaceDoc':
      if (action.resetHistory) return { ...createEditorState(action.doc), version: state.version + 1 };
      {
        const doc = withTranscripts(action.doc, false);
        return commit(state, doc, null, { pageIndex: Math.min(state.pageIndex, doc.pages.length - 1), selection: [] }, now);
      }
    case 'undo': {
      const prev = state.past[state.past.length - 1];
      if (!prev) return state;
      return {
        ...state,
        doc: prev,
        past: state.past.slice(0, -1),
        future: [state.doc, ...state.future],
        lastKey: null,
        pageIndex: Math.min(state.pageIndex, prev.pages.length - 1),
        selection: [],
        version: state.version + 1,
      };
    }
    case 'redo': {
      const next = state.future[0];
      if (!next) return state;
      return {
        ...state,
        doc: next,
        past: [...state.past, state.doc],
        future: state.future.slice(1),
        lastKey: null,
        pageIndex: Math.min(state.pageIndex, next.pages.length - 1),
        selection: [],
        version: state.version + 1,
      };
    }
  }
}
