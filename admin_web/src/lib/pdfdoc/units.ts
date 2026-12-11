/** Units, hashing, ids and the default theme for page documents (pure). */

import { PDF_FONT_FAMILY } from '../pdf/document.ts';
import { A4, type DocPage, type DocTheme } from './types.ts';

/** CSS pixel (1/96 in) in millimetres. */
export const PX = 25.4 / 96;
/** Point (1/72 in) in millimetres. */
export const PT = 25.4 / 72;

/** Rounds to 0.01 mm so stored documents stay small and stable. */
export function roundMm(v: number): number {
  return Math.round(v * 100) / 100;
}

/** 32-bit FNV-1a hash as 8 hex characters (stable across runtimes; not cryptographic). */
export function hashText(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

/** Normalises text before hashing: Unicode NFC, collapsed whitespace, lower case. */
export function normalizeForKey(text: string): string {
  return text.normalize('NFC').replace(/\s+/g, ' ').trim().toLowerCase();
}

/**
 * Hash of a section's content for AI sync, insensitive to whitespace and line breaks (a
 * paragraph split across pages hashes the same as the original).
 */
export function contentHash(text: string): string {
  return hashText(text.normalize('NFC').replace(/\s+/g, ' ').trim());
}

/** Deterministic id generator for generated documents (`el1`, `el2`, …). */
export function createIdFactory(): (prefix: string) => string {
  const counts = new Map<string, number>();
  return (prefix) => {
    const n = (counts.get(prefix) ?? 0) + 1;
    counts.set(prefix, n);
    return `${prefix}${n}`;
  };
}

/** The look of today's PDFs: blue accent, Noto font, 18 × 16 mm margins. */
export const DEFAULT_THEME: DocTheme = {
  fontFamily: PDF_FONT_FAMILY,
  primary: '#2563eb',
  text: '#1b1428',
  muted: '#5f5a72',
  faint: '#9a96ad',
  rule: '#e7e4ef',
  margin: { top: 18, right: 16, bottom: 18, left: 16 },
};

export function blankPage(id: string): DocPage {
  return { id, w: A4.w, h: A4.h, elements: [] };
}
