/** Geometry helpers for the page editor: resize handles, rotation and snapping (pure, mm). */

import type { DocPage, PageElement } from '../types.ts';

export type Handle = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const MIN_SIZE = 3;

/** New rectangle after dragging [handle] by (dx, dy) mm. Shift keeps the aspect ratio. */
export function resizeRect(start: Rect, handle: Handle, dx: number, dy: number, keepAspect = false): Rect {
  let { x, y, w, h } = start;
  if (handle.includes('e')) w = start.w + dx;
  if (handle.includes('s')) h = start.h + dy;
  if (handle.includes('w')) {
    w = start.w - dx;
    x = start.x + dx;
  }
  if (handle.includes('n')) {
    h = start.h - dy;
    y = start.y + dy;
  }
  if (keepAspect && start.w > 0 && start.h > 0 && handle.length === 2) {
    const ratio = start.w / start.h;
    if (Math.abs(w / start.w) > Math.abs(h / start.h)) h = w / ratio;
    else w = h * ratio;
    if (handle.includes('w')) x = start.x + start.w - w;
    if (handle.includes('n')) y = start.y + start.h - h;
  }
  if (w < MIN_SIZE) {
    if (handle.includes('w')) x -= MIN_SIZE - w;
    w = MIN_SIZE;
  }
  if (h < MIN_SIZE) {
    if (handle.includes('n')) y -= MIN_SIZE - h;
    h = MIN_SIZE;
  }
  return { x, y, w, h };
}

/** Rotation (degrees) for a pointer at (px, py) around the rect centre; Shift snaps to 15°. */
export function rotationFromPointer(rect: Rect, px: number, py: number, snap = false): number {
  const cx = rect.x + rect.w / 2;
  const cy = rect.y + rect.h / 2;
  let deg = (Math.atan2(py - cy, px - cx) * 180) / Math.PI + 90;
  if (deg > 180) deg -= 360;
  if (snap) deg = Math.round(deg / 15) * 15;
  return Math.round(deg * 10) / 10;
}

export interface Guide {
  axis: 'x' | 'y';
  /** Position in mm. */
  at: number;
}

export const SNAP_MM = 1.5;

/**
 * Snaps a moving rect to page edges, page centre, margins and other elements' edges/centres.
 * Returns the adjusted offset and the guides to draw.
 */
export function snapMove(
  moving: Rect,
  page: Pick<DocPage, 'w' | 'h'>,
  others: ReadonlyArray<Rect>,
  margins?: { top: number; right: number; bottom: number; left: number },
  threshold = SNAP_MM,
): { dx: number; dy: number; guides: Guide[] } {
  const xs = [0, page.w / 2, page.w];
  const ys = [0, page.h / 2, page.h];
  if (margins) {
    xs.push(margins.left, page.w - margins.right);
    ys.push(margins.top, page.h - margins.bottom);
  }
  for (const o of others) {
    xs.push(o.x, o.x + o.w / 2, o.x + o.w);
    ys.push(o.y, o.y + o.h / 2, o.y + o.h);
  }
  const best = (edges: number[], targets: number[]) => {
    let delta = 0;
    let at: number | null = null;
    let dist = threshold + 1e-9;
    for (const e of edges) {
      for (const t of targets) {
        const d = Math.abs(t - e);
        if (d < dist) {
          dist = d;
          delta = t - e;
          at = t;
        }
      }
    }
    return { delta, at };
  };
  const bx = best([moving.x, moving.x + moving.w / 2, moving.x + moving.w], xs);
  const by = best([moving.y, moving.y + moving.h / 2, moving.y + moving.h], ys);
  const guides: Guide[] = [];
  if (bx.at !== null) guides.push({ axis: 'x', at: bx.at });
  if (by.at !== null) guides.push({ axis: 'y', at: by.at });
  return { dx: bx.delta, dy: by.delta, guides };
}

/** Bounding box of several elements. */
export function boundsOf(els: ReadonlyArray<Pick<PageElement, 'x' | 'y' | 'w' | 'h'>>): Rect | null {
  if (!els.length) return null;
  const x = Math.min(...els.map((e) => e.x));
  const y = Math.min(...els.map((e) => e.y));
  const r = Math.max(...els.map((e) => e.x + e.w));
  const b = Math.max(...els.map((e) => e.y + e.h));
  return { x, y, w: r - x, h: b - y };
}

export type Align = 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom';

/** Aligns elements to their shared bounds (or the page when only one is selected). */
export function alignPatches(els: ReadonlyArray<PageElement>, align: Align, page: Pick<DocPage, 'w' | 'h'>): Record<string, { x?: number; y?: number }> {
  const box = els.length > 1 ? boundsOf(els)! : { x: 0, y: 0, w: page.w, h: page.h };
  const out: Record<string, { x?: number; y?: number }> = {};
  for (const el of els) {
    if (align === 'left') out[el.id] = { x: box.x };
    if (align === 'center') out[el.id] = { x: box.x + (box.w - el.w) / 2 };
    if (align === 'right') out[el.id] = { x: box.x + box.w - el.w };
    if (align === 'top') out[el.id] = { y: box.y };
    if (align === 'middle') out[el.id] = { y: box.y + (box.h - el.h) / 2 };
    if (align === 'bottom') out[el.id] = { y: box.y + box.h - el.h };
  }
  return out;
}
