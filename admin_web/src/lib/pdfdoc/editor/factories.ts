/** New elements added from the editor toolbar (pure). */

import { styles } from '../layout.ts';
import type { DocTheme, ImageElement, ImageSource, ShapeElement, TableElement, TextElement } from '../types.ts';
import { newId } from './state.ts';

export function newTextBox(theme: DocTheme, at: { x: number; y: number }, text = 'Type something'): TextElement {
  return {
    id: newId('el'),
    type: 'text',
    role: 'free',
    x: at.x,
    y: at.y,
    w: 80,
    h: 12,
    source: 'user',
    autoGrow: true,
    style: styles(theme).body,
    blocks: [{ id: newId('b'), kind: 'paragraph', runs: [{ text }] }],
  };
}

export function newImage(src: ImageSource, at: { x: number; y: number }, size: { w: number; h: number }, alt = ''): ImageElement {
  return { id: newId('el'), type: 'image', x: at.x, y: at.y, w: size.w, h: size.h, source: 'user', fit: 'contain', src, alt };
}

export function newShape(theme: DocTheme, shape: ShapeElement['shape'], at: { x: number; y: number }): ShapeElement {
  if (shape === 'line') return { id: newId('el'), type: 'shape', shape, x: at.x, y: at.y, w: 60, h: 0.6, stroke: theme.primary, strokeWidth: 0.6, source: 'user' };
  return { id: newId('el'), type: 'shape', shape, x: at.x, y: at.y, w: 40, h: 25, fill: '#dbeafe', stroke: theme.primary, strokeWidth: 0.4, radius: shape === 'rect' ? 2 : undefined, source: 'user' };
}

export function newTable(theme: DocTheme, at: { x: number; y: number }, cols = 3, rows = 3): TableElement {
  return {
    id: newId('el'),
    type: 'table',
    x: at.x,
    y: at.y,
    w: 120,
    h: rows * 8,
    source: 'user',
    columns: Array.from({ length: cols }, () => 1),
    rows: Array.from({ length: rows }, (_, r) => ({ id: newId('row'), cells: Array.from({ length: cols }, (_, c) => ({ runs: [{ text: r === 0 ? `Column ${c + 1}` : '' }] })) })),
    headerRow: true,
    style: { ...styles(theme).body, fontSize: 10, lineHeight: 1.4 },
    borderColor: theme.rule,
    headerFill: '#eff6ff',
  };
}

/** Reads an image file's natural size and fits it inside [max] mm. */
export function fitImageSize(naturalW: number, naturalH: number, max = { w: 120, h: 120 }): { w: number; h: number } {
  if (!naturalW || !naturalH) return { w: 60, h: 40 };
  const pxToMm = 25.4 / 96;
  let w = naturalW * pxToMm;
  let h = naturalH * pxToMm;
  // Shrink big images to fit; blow tiny ones (icons, 1x pixel art) up to a usable 30 mm.
  const longest = Math.max(w, h);
  const scale = longest < 30 ? 30 / longest : Math.min(1, max.w / w, max.h / h);
  w *= scale;
  h *= scale;
  return { w: Math.round(w * 10) / 10, h: Math.round(h * 10) / 10 };
}
