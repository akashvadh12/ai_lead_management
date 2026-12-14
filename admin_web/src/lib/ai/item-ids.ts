/**
 * Stable ids for the list items of a meeting analysis (pure).
 *
 * The AI returns plain lists (decisions, risks, requirements, …) without ids, and list
 * positions shift whenever an item is added or removed. Before an analysis is saved, every
 * item gets an id in `analysis.itemIds[<list>][<index>]`:
 *  - an item that matches an item of an earlier analysis (the same meeting re-analysed, or
 *    another meeting of the project) carries that item's id forward. Matching is by
 *    normalised text first, then by word overlap, so a reworded item keeps its id;
 *  - any other item gets a deterministic id from its list and normalised text.
 * Editable PDF documents key their AI blocks by these ids, so the sync step can recognise
 * an updated item instead of treating it as a new one.
 */

import { hashText, normalizeForKey } from '../pdfdoc/units.ts';

export const ANALYSIS_ID_LISTS = [
  'keyPoints',
  'clientObjectives',
  'decisions',
  'requirements',
  'technologyStack',
  'integrations',
  'designPreferences',
  'deliverables',
  'actionItems',
  'pendingQuestions',
  'risks',
  'dependencies',
  'scopeChanges',
] as const;

export type AnalysisListField = (typeof ANALYSIS_ID_LISTS)[number];
export type AnalysisItemIds = Partial<Record<AnalysisListField, string[]>>;

const PREFIX: Record<AnalysisListField, string> = {
  keyPoints: 'kp',
  clientObjectives: 'obj',
  decisions: 'dec',
  requirements: 'req',
  technologyStack: 'tech',
  integrations: 'int',
  designPreferences: 'des',
  deliverables: 'del',
  actionItems: 'act',
  pendingQuestions: 'q',
  risks: 'risk',
  dependencies: 'dep',
  scopeChanges: 'scope',
};

/** Minimum word overlap (Jaccard) for a reworded item to keep an earlier id. */
export const SIMILARITY_THRESHOLD = 0.5;

/** The text that identifies an item: the string itself, a requirement's title, an action's task. */
export function analysisItemText(field: AnalysisListField, item: unknown): string {
  if (typeof item === 'string') return item.trim();
  if (!item || typeof item !== 'object') return '';
  const r = item as Record<string, unknown>;
  if (field === 'requirements') return `${String(r.title ?? '').trim()} ${String(r.description ?? '').trim()}`.trim();
  if (field === 'actionItems') return String(r.task ?? '').trim();
  return String(r.title ?? r.text ?? '').trim();
}

function words(text: string): Set<string> {
  return new Set(
    normalizeForKey(text)
      .replace(/[^\p{L}\p{N}\s]/gu, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 1),
  );
}

export function similarity(a: string, b: string): number {
  const wa = words(a);
  const wb = words(b);
  if (!wa.size || !wb.size) return 0;
  let common = 0;
  for (const w of wa) if (wb.has(w)) common += 1;
  return common / (wa.size + wb.size - common);
}

/** Deterministic id for an item without an earlier match. */
export function deterministicItemId(field: AnalysisListField, text: string): string {
  return `${PREFIX[field]}_${hashText(normalizeForKey(text))}`;
}

interface Known {
  id: string;
  text: string;
  norm: string;
}

/** Items (with ids) of an earlier analysis; analyses saved before ids existed get deterministic ids. */
function knownItems(field: AnalysisListField, analysis: Record<string, unknown> | null | undefined): Known[] {
  if (!analysis) return [];
  const list = analysis[field];
  if (!Array.isArray(list)) return [];
  const ids = (analysis.itemIds as AnalysisItemIds | undefined)?.[field];
  return list.flatMap((item, i) => {
    const text = analysisItemText(field, item);
    if (!text) return [];
    return [{ id: ids?.[i] || deterministicItemId(field, text), text, norm: normalizeForKey(text) }];
  });
}

/**
 * Returns [analysis] with `itemIds` filled in (one id per list item, '' for empty items).
 * [previous] are earlier analyses, most relevant first (this meeting's last analysis, then the
 * project's other meetings); their ids win in that order.
 */
export function assignStableItemIds<T extends Record<string, unknown>>(analysis: T, previous: ReadonlyArray<Record<string, unknown> | null | undefined> = []): T & { itemIds: AnalysisItemIds } {
  const itemIds: AnalysisItemIds = {};
  for (const field of ANALYSIS_ID_LISTS) {
    const list = analysis[field];
    if (!Array.isArray(list) || !list.length) continue;
    const pool: Known[] = [];
    const seenIds = new Set<string>();
    for (const prev of previous) {
      for (const k of knownItems(field, prev)) {
        if (seenIds.has(k.id)) continue;
        seenIds.add(k.id);
        pool.push(k);
      }
    }
    const used = new Set<string>();
    const texts = list.map((item) => analysisItemText(field, item));
    const ids: string[] = texts.map(() => '');
    // Pass 1: exact (normalised) matches.
    texts.forEach((text, i) => {
      if (!text) return;
      const norm = normalizeForKey(text);
      const hit = pool.find((k) => !used.has(k.id) && k.norm === norm);
      if (hit) {
        ids[i] = hit.id;
        used.add(hit.id);
      }
    });
    // Pass 2: reworded items keep the most similar unused earlier id.
    texts.forEach((text, i) => {
      if (!text || ids[i]) return;
      let best: Known | null = null;
      let score = SIMILARITY_THRESHOLD;
      for (const k of pool) {
        if (used.has(k.id)) continue;
        const s = similarity(text, k.text);
        if (s >= score) {
          best = k;
          score = s;
        }
      }
      if (best) {
        ids[i] = best.id;
        used.add(best.id);
      }
    });
    // Pass 3: new items get deterministic ids, made unique within the list.
    texts.forEach((text, i) => {
      if (!text || ids[i]) return;
      let id = deterministicItemId(field, text);
      for (let n = 2; used.has(id); n += 1) id = `${deterministicItemId(field, text)}~${n}`;
      ids[i] = id;
      used.add(id);
    });
    itemIds[field] = ids;
  }
  return { ...analysis, itemIds };
}
