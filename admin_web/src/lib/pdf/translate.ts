/**
 * Two-pass translation helper (pure).
 *
 * A section builder calls `tr(id, text)` for every piece of free text. Pass 1
 * (`collectTexts`) records the originals so they can be translated in one batch;
 * pass 2 builds again with a `tr` that returns the translations. Headings and
 * enum values never go through the AI: they come from `labels.ts`.
 */

export type Tr = (id: string, text: string) => string;

export function collectTexts<T>(build: (tr: Tr) => T): { value: T; texts: Record<string, string> } {
  const texts: Record<string, string> = {};
  const value = build((id, text) => {
    if (text.trim()) texts[id] = text;
    return text;
  });
  return { value, texts };
}

export function translatorFrom(map: Record<string, string> | null | undefined): Tr {
  return (id, text) => {
    const t = map?.[id];
    return typeof t === 'string' && t.trim() ? t : text;
  };
}

/** Splits id→text pairs into batches that fit one model call. */
export function chunkTexts(
  items: ReadonlyArray<{ id: string; text: string }>,
  maxChars = 6000,
  maxItems = 60,
): Array<Array<{ id: string; text: string }>> {
  const batches: Array<Array<{ id: string; text: string }>> = [];
  let current: Array<{ id: string; text: string }> = [];
  let chars = 0;
  for (const item of items) {
    if (current.length && (chars + item.text.length > maxChars || current.length >= maxItems)) {
      batches.push(current);
      current = [];
      chars = 0;
    }
    current.push(item);
    chars += item.text.length;
  }
  if (current.length) batches.push(current);
  return batches;
}
