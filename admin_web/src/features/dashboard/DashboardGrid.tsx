'use client';

/**
 * Compact, drag-sortable masonry used by the dashboard.
 *
 * - A 12-column grid (1 column on narrow screens). Every card has a column span (3-12, so 1/4, 1/3, 1/2, 2/3, full)
 *   and an optional minimum height; cards are packed masonry-style (lowest free position first), so there are
 *   never empty grid cells or tall voids below short cards - only a small, constant gap.
 * - Resize handles (right edge, bottom edge, corner; Shift+arrows on a focused handle) in customize mode. Width snaps to
 *   column spans, height snaps to 8px and can never go below the card's natural content height. The neighbours
 *   reflow live and the new size is committed on release (`onResize`).
 * - Every card is absolutely positioned with a transform, so reordering is a pure transform animation.
 * - In customize mode a card can be picked up by pressing on it (mouse: move 5px; touch / pen: press and hold;
 *   grip handle: immediately). The picked card follows the pointer (lifted: scale + shadow) while the other
 *   cards slide live to open the drop slot. On release the card settles into its slot.
 * - Keyboard: focus the grip, Space/Enter picks up, arrows move, Space/Enter drops, Escape cancels.
 * - No dependency; honours prefers-reduced-motion. Persisting the order is up to the parent (`onReorder`).
 */

import {
  useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState,
  type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode,
} from 'react';

import { cn } from '@/lib/utils';

/** Gap between cards in px. Tighter on phones. */
const GAP_DESKTOP = 14;
const GAP_MOBILE = 10;
/** Container width from which two columns are used. */
const TWELVE_COLUMN_MIN_WIDTH = 860;
const COLUMNS = 12;
/** Narrowest a card may become, in px (the minimum span is derived from it). */
const MIN_CARD_WIDTH = 250;
const HEIGHT_STEP = 8;
const KEYBOARD_HEIGHT_STEP = 16;
const MAX_HEIGHT = 1600;
const MOUSE_DRAG_THRESHOLD = 5;
const TOUCH_HOLD_MS = 260;
const TOUCH_CANCEL_MOVE = 9;
const EDGE_SCROLL_ZONE = 72;
const EDGE_SCROLL_MAX = 18;

export interface GridItemRenderContext {
  /** Spread onto the grip button: immediate pointer drag + keyboard reordering. */
  gripProps: {
    onPointerDown: (event: ReactPointerEvent<HTMLElement>) => void;
    onKeyDown: (event: ReactKeyboardEvent<HTMLElement>) => void;
    'data-grip': string;
    'aria-pressed': boolean;
    'aria-describedby': string;
  };
  dragging: boolean;
  /** The card has a user-chosen height (lists then fill it instead of showing their default row count). */
  customHeight: boolean;
  resizing: boolean;
}

export interface GridSize { span: number; height: number | undefined }

interface Props<Id extends string> {
  ids: Id[];
  /** Chosen column span (1-12). Ignored on narrow screens, where every card is full width. */
  getSpan: (id: Id) => number;
  /** Chosen minimum height in px, or undefined for "as tall as the content". */
  getHeight: (id: Id) => number | undefined;
  customizing: boolean;
  onReorder: (ids: Id[]) => void;
  /** `null` = reset this card to its default size. */
  onResize: (id: Id, size: GridSize | null) => void;
  renderItem: (id: Id, context: GridItemRenderContext) => ReactNode;
  getLabel: (id: Id) => string;
  itemClassName?: (id: Id) => string | undefined;
  onItemClick?: (id: Id, event: React.MouseEvent<HTMLDivElement>) => void;
}

interface Slot { x: number; y: number; w: number; h: number }

function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);
  return reduced;
}

function scrollParent(element: HTMLElement | null): HTMLElement | null {
  let node = element?.parentElement ?? null;
  while (node) {
    const overflowY = getComputedStyle(node).overflowY;
    if ((overflowY === 'auto' || overflowY === 'scroll') && node.scrollHeight > node.clientHeight) return node;
    node = node.parentElement;
  }
  return null;
}

function packSlots<Id extends string>(order: Id[], heights: Map<Id, number>, spanOf: (id: Id) => number, width: number, columns: number, gap: number) {
  const slots = new Map<Id, Slot>();
  const columnWidth = (width - (columns - 1) * gap) / columns;
  const columnHeights = Array.from({ length: columns }, () => 0);
  for (const id of order) {
    const h = heights.get(id) ?? 0;
    const span = columns === 1 ? 1 : Math.min(columns, Math.max(1, spanOf(id)));
    let bestColumn = 0;
    let bestY = Infinity;
    for (let column = 0; column + span <= columns; column++) {
      let y = 0;
      for (let k = column; k < column + span; k++) y = Math.max(y, columnHeights[k]);
      if (y < bestY - 0.5) { bestY = y; bestColumn = column; }
    }
    slots.set(id, { x: bestColumn * (columnWidth + gap), y: bestY, w: span * columnWidth + (span - 1) * gap, h });
    for (let k = bestColumn; k < bestColumn + span; k++) columnHeights[k] = bestY + h + gap;
  }
  return { slots, height: Math.max(0, Math.max(...columnHeights) - gap) };
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const ceilStep = (value: number) => Math.ceil(value / HEIGHT_STEP) * HEIGHT_STEP;

export function DashboardGrid<Id extends string>({ ids, getSpan, getHeight, customizing, onReorder, onResize, renderItem, getLabel, itemClassName, onItemClick }: Props<Id>) {
  const containerRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef(new Map<Id, HTMLDivElement>());
  const reducedMotion = useReducedMotion();

  const [width, setWidth] = useState(0);
  const [heights, setHeights] = useState<Map<Id, number>>(() => new Map());
  const [instant, setInstant] = useState(true);
  const [freshIds, setFreshIds] = useState<Set<Id>>(() => new Set());
  const knownIds = useRef<Set<Id>>(new Set());

  /** Order shown while a drag / keyboard move is in progress. null = use `ids`. */
  const [previewOrder, setPreviewOrder] = useState<Id[] | null>(null);
  const [activeId, setActiveId] = useState<Id | null>(null);
  const [pointerPos, setPointerPos] = useState<{ x: number; y: number } | null>(null);
  const [settlingId, setSettlingId] = useState<Id | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const [keyboardId, setKeyboardId] = useState<Id | null>(null);
  /** DOM order is frozen while a card is held, so moving cards never re-parents (and blurs) the focused grip. */
  const [domOrder, setDomOrder] = useState<Id[] | null>(null);

  const order = previewOrder ?? ids;
  const columns = width >= TWELVE_COLUMN_MIN_WIDTH ? COLUMNS : 1;
  const gap = width >= 640 ? GAP_DESKTOP : GAP_MOBILE;
  const columnWidth = (width - (columns - 1) * gap) / columns;
  const minSpan = columns === 1 ? 1 : clamp(Math.ceil((MIN_CARD_WIDTH + gap) / (columnWidth + gap)), 2, 6);

  /** Size being changed right now (before it is committed on release). */
  const [live, setLive] = useState<{ id: Id; span: number; height: number | undefined } | null>(null);
  const spanOf = useCallback((id: Id) => (columns === 1 ? 1 : clamp(live?.id === id ? live.span : getSpan(id), minSpan, COLUMNS)), [columns, getSpan, live, minSpan]);
  const heightOf = useCallback((id: Id) => (live?.id === id ? live.height : getHeight(id)), [getHeight, live]);

  const { slots, height } = useMemo(
    () => packSlots(order, heights, spanOf, width, columns, gap),
    [order, heights, spanOf, width, columns, gap],
  );
  const geometry = useRef({ columns, columnWidth, gap, minSpan });
  useEffect(() => { geometry.current = { columns, columnWidth, gap, minSpan }; }, [columns, columnWidth, gap, minSpan]);
  const getSpanRef = useRef(getSpan);
  const getHeightRef = useRef(getHeight);
  const onResizeRef = useRef(onResize);
  useEffect(() => { getSpanRef.current = getSpan; getHeightRef.current = getHeight; onResizeRef.current = onResize; }, [getSpan, getHeight, onResize]);
  const resizeRef = useRef<{ id: Id; pointerId: number; mode: 'e' | 's' | 'se'; startX: number; startY: number; startW: number; startH: number; span: number; height: number | undefined } | null>(null);

  const dragRef = useRef<{
    id: Id; pointerId: number; offsetX: number; offsetY: number; clientX: number; clientY: number;
    lastReorderAt: number; lastReorderX: number; lastReorderY: number; original: Id[]; order: Id[];
  } | null>(null);
  const slotsRef = useRef(slots);
  const heightRef = useRef(height);
  useEffect(() => { slotsRef.current = slots; heightRef.current = height; }, [slots, height]);
  const idsRef = useRef(ids);
  useEffect(() => { idsRef.current = ids; }, [ids]);
  const onReorderRef = useRef(onReorder);
  useEffect(() => { onReorderRef.current = onReorder; }, [onReorder]);

  /* ---------- measuring ---------- */
  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    let last = el.getBoundingClientRect().width;
    setWidth(last);
    const ro = new ResizeObserver(([entry]) => {
      const next = Math.round(entry.contentRect.width * 100) / 100;
      if (next === last) return;
      last = next;
      setInstant(true); // a viewport resize re-flows everything at once instead of animating it
      setWidth(next);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useLayoutEffect(() => {
    if (!width) return;
    const measure = () => {
      const next = new Map<Id, number>();
      itemRefs.current.forEach((element, id) => next.set(id, element.offsetHeight));
      setHeights((prev) => {
        if (prev.size === next.size && [...next].every(([id, h]) => prev.get(id) === h)) return prev;
        return next;
      });
    };
    measure();
    const ro = new ResizeObserver(measure);
    itemRefs.current.forEach((element) => ro.observe(element));
    return () => ro.disconnect();
  }, [width, ids, columns, live]);

  // New cards appear in place (no slide-in from 0,0); everything else animates.
  useLayoutEffect(() => {
    const fresh = ids.filter((id) => !knownIds.current.has(id));
    knownIds.current = new Set(ids);
    if (!fresh.length) return;
    setFreshIds(new Set(fresh));
    const raf = requestAnimationFrame(() => requestAnimationFrame(() => setFreshIds(new Set())));
    return () => cancelAnimationFrame(raf);
  }, [ids]);

  useEffect(() => {
    if (!instant) return;
    const raf = requestAnimationFrame(() => requestAnimationFrame(() => setInstant(false)));
    return () => cancelAnimationFrame(raf);
  }, [instant, width]);

  /* ---------- drag mechanics ---------- */
  const containerPoint = useCallback((clientX: number, clientY: number) => {
    const rect = containerRef.current!.getBoundingClientRect();
    return { x: clientX - rect.left, y: clientY - rect.top };
  }, []);

  const moveTo = useCallback((drag: NonNullable<typeof dragRef.current>, targetIndex: number) => {
    const from = drag.order.indexOf(drag.id);
    if (from === targetIndex || targetIndex < 0) return;
    const next = [...drag.order];
    next.splice(from, 1);
    next.splice(targetIndex, 0, drag.id);
    drag.order = next;
    drag.lastReorderAt = performance.now();
    drag.lastReorderX = drag.clientX;
    drag.lastReorderY = drag.clientY;
    setPreviewOrder(next);
  }, []);

  const updateDrag = useCallback((clientX: number, clientY: number) => {
    const drag = dragRef.current;
    if (!drag) return;
    drag.clientX = clientX;
    drag.clientY = clientY;
    const point = containerPoint(clientX, clientY);
    setPointerPos({ x: point.x - drag.offsetX, y: point.y - drag.offsetY });

    // Which slot is the pointer over? (slots of the CURRENT preview order, dragged card's own slot excluded)
    const currentSlots = slotsRef.current;
    const moved = Math.hypot(clientX - drag.lastReorderX, clientY - drag.lastReorderY);
    if (performance.now() - drag.lastReorderAt < 140 && moved < 10) return;
    let hit: Id | null = null;
    for (const [id, slot] of currentSlots) {
      if (id === drag.id) continue;
      if (point.x >= slot.x && point.x <= slot.x + slot.w && point.y >= slot.y && point.y <= slot.y + slot.h) { hit = id; break; }
    }
    if (hit) {
      moveTo(drag, drag.order.indexOf(hit));
    } else if (point.y > heightRef.current + 8) {
      moveTo(drag, drag.order.length - 1);
    } else if (point.y < -8) {
      moveTo(drag, 0);
    } else if (!currentSlots.get(drag.id) || !(point.x >= currentSlots.get(drag.id)!.x && point.x <= currentSlots.get(drag.id)!.x + currentSlots.get(drag.id)!.w && point.y >= currentSlots.get(drag.id)!.y && point.y <= currentSlots.get(drag.id)!.y + currentSlots.get(drag.id)!.h)) {
      // Pointer is in a gap: snap to the nearest slot centre so the drop slot never "gets lost".
      let best: Id | null = null; let bestDistance = Infinity;
      for (const [id, slot] of currentSlots) {
        if (id === drag.id) continue;
        const distance = Math.hypot(point.x - (slot.x + slot.w / 2), point.y - (slot.y + slot.h / 2));
        if (distance < bestDistance) { best = id; bestDistance = distance; }
      }
      if (best && bestDistance < 140) moveTo(drag, drag.order.indexOf(best));
    }
  }, [containerPoint, moveTo]);

  const finishDrag = useCallback((commit: boolean) => {
    const drag = dragRef.current;
    if (!drag) return;
    dragRef.current = null;
    setSettlingId(drag.id);
    window.setTimeout(() => setSettlingId((current) => (current === drag.id ? null : current)), 420);
    setActiveId(null);
    setPointerPos(null);
    setKeyboardId(null);
    document.body.style.removeProperty('user-select');
    document.documentElement.style.removeProperty('cursor');
    if (commit && drag.order.some((id, index) => id !== drag.original[index])) {
      onReorderRef.current(drag.order);
      setAnnouncement(`${getLabel(drag.id)} moved to position ${drag.order.indexOf(drag.id) + 1} of ${drag.order.length}.`);
    } else if (!commit) {
      setAnnouncement(`${getLabel(drag.id)} move cancelled.`);
    }
    // Batched with the parent's order update, so the cards do not flicker between the two.
    setPreviewOrder(null);
    setDomOrder(null);
    if (drag.pointerId === -1) requestAnimationFrame(() => itemRefs.current.get(drag.id)?.querySelector<HTMLElement>('[data-grip]')?.focus({ preventScroll: true }));
  }, [getLabel]);

  const beginDrag = useCallback((id: Id, pointerId: number, clientX: number, clientY: number) => {
    const element = itemRefs.current.get(id);
    if (!element || !containerRef.current) return;
    const rect = element.getBoundingClientRect();
    const point = containerPoint(clientX, clientY);
    dragRef.current = {
      id, pointerId, offsetX: clientX - rect.left, offsetY: clientY - rect.top, clientX, clientY,
      lastReorderAt: 0, lastReorderX: clientX, lastReorderY: clientY, original: [...idsRef.current], order: [...idsRef.current],
    };
    setActiveId(id);
    setPreviewOrder([...idsRef.current]);
    setPointerPos({ x: point.x - (clientX - rect.left), y: point.y - (clientY - rect.top) });
    setDomOrder([...idsRef.current]);
    document.body.style.setProperty('user-select', 'none');
    setAnnouncement(`${getLabel(id)} picked up.`);
  }, [containerPoint, getLabel]);

  // Window-level listeners while a drag is active (and the press that may become one).
  const pressRef = useRef<{ id: Id; pointerId: number; startX: number; startY: number; touch: boolean; immediate: boolean; timer: number | null; started: boolean } | null>(null);
  const autoScroll = useRef<{ raf: number | null }>({ raf: null });

  const stopAutoScroll = () => { if (autoScroll.current.raf) cancelAnimationFrame(autoScroll.current.raf); autoScroll.current.raf = null; };
  const runAutoScroll = useCallback(() => {
    if (autoScroll.current.raf) return;
    const tick = () => {
      const drag = dragRef.current;
      if (!drag) { autoScroll.current.raf = null; return; }
      const parent = scrollParent(containerRef.current);
      if (parent) {
        const rect = parent.getBoundingClientRect();
        let delta = 0;
        if (drag.clientY < rect.top + EDGE_SCROLL_ZONE) delta = -EDGE_SCROLL_MAX * Math.min(1, (rect.top + EDGE_SCROLL_ZONE - drag.clientY) / EDGE_SCROLL_ZONE);
        else if (drag.clientY > rect.bottom - EDGE_SCROLL_ZONE) delta = EDGE_SCROLL_MAX * Math.min(1, (drag.clientY - (rect.bottom - EDGE_SCROLL_ZONE)) / EDGE_SCROLL_ZONE);
        if (delta) {
          const before = parent.scrollTop;
          parent.scrollTop += delta;
          if (parent.scrollTop !== before) updateDrag(drag.clientX, drag.clientY);
        }
      }
      autoScroll.current.raf = requestAnimationFrame(tick);
    };
    autoScroll.current.raf = requestAnimationFrame(tick);
  }, [updateDrag]);

  /* ---------- resize mechanics ---------- */
  const naturalHeight = useCallback((id: Id) => {
    const element = itemRefs.current.get(id);
    if (!element) return HEIGHT_STEP;
    const previous = element.style.minHeight;
    element.style.minHeight = '0px';
    const natural = element.offsetHeight;
    element.style.minHeight = previous;
    return natural;
  }, []);

  const updateResize = useCallback((clientX: number, clientY: number) => {
    const resize = resizeRef.current;
    if (!resize) return;
    const { columns: cols, columnWidth: colW, gap: g, minSpan: min } = geometry.current;
    let { span, height: nextHeight } = resize;
    if (resize.mode.includes('e') && cols > 1) {
      span = clamp(Math.round((resize.startW + (clientX - resize.startX) + g) / (colW + g)), min, COLUMNS);
    }
    if (resize.mode.includes('s')) {
      nextHeight = clamp(Math.round((resize.startH + (clientY - resize.startY)) / HEIGHT_STEP) * HEIGHT_STEP, ceilStep(naturalHeight(resize.id)), MAX_HEIGHT);
    }
    if (span === resize.span && nextHeight === resize.height) return;
    resize.span = span;
    resize.height = nextHeight;
    setLive({ id: resize.id, span, height: nextHeight });
  }, [naturalHeight]);

  const finishResize = useCallback((commit: boolean) => {
    const resize = resizeRef.current;
    if (!resize) return;
    resizeRef.current = null;
    document.body.style.removeProperty('user-select');
    document.documentElement.style.removeProperty('cursor');
    if (commit) {
      onResizeRef.current(resize.id, { span: resize.span, height: resize.height });
      setAnnouncement(`${getLabel(resize.id)} resized to ${resize.span} of 12 columns${resize.height ? `, ${resize.height} pixels tall` : ''}.`);
    }
    setLive(null);
  }, [getLabel]);

  const onHandlePointerDown = (id: Id, mode: 'e' | 's' | 'se') => (event: ReactPointerEvent<HTMLElement>) => {
    event.stopPropagation();
    if (!customizing || event.button > 0 || dragRef.current || resizeRef.current) return;
    event.preventDefault();
    const element = itemRefs.current.get(id);
    const slot = slotsRef.current.get(id);
    if (!element || !slot) return;
    const startH = element.offsetHeight;
    const span = clamp(getSpanRef.current(id), geometry.current.minSpan, COLUMNS);
    const start = mode.includes('s') ? startH : getHeightRef.current(id);
    resizeRef.current = { id, pointerId: event.pointerId, mode, startX: event.clientX, startY: event.clientY, startW: slot.w, startH, span, height: start };
    setLive({ id, span, height: start });
    document.body.style.setProperty('user-select', 'none');
    document.documentElement.style.setProperty('cursor', mode === 'e' ? 'ew-resize' : mode === 's' ? 'ns-resize' : 'nwse-resize');
  };

  const onHandleKeyDown = (id: Id) => (event: ReactKeyboardEvent<HTMLElement>) => {
    if (!customizing || !event.shiftKey || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
    event.preventDefault();
    event.stopPropagation();
    const { columns: cols, minSpan: min } = geometry.current;
    let span = clamp(getSpanRef.current(id), min, COLUMNS);
    let nextHeight = getHeightRef.current(id);
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      if (cols === 1) return;
      span = clamp(span + (event.key === 'ArrowRight' ? 1 : -1), min, COLUMNS);
    } else {
      const base = nextHeight ?? itemRefs.current.get(id)?.offsetHeight ?? 0;
      nextHeight = clamp(base + (event.key === 'ArrowDown' ? KEYBOARD_HEIGHT_STEP : -KEYBOARD_HEIGHT_STEP), ceilStep(naturalHeight(id)), MAX_HEIGHT);
    }
    onResizeRef.current(id, { span, height: nextHeight });
    setAnnouncement(`${getLabel(id)}: ${span} of 12 columns${nextHeight ? `, ${nextHeight} pixels tall` : ', automatic height'}.`);
  };

  useEffect(() => {
    const clearPress = () => {
      const press = pressRef.current;
      if (press?.timer) window.clearTimeout(press.timer);
      pressRef.current = null;
    };
    const onMove = (event: PointerEvent) => {
      const press = pressRef.current;
      if (press && event.pointerId === press.pointerId && !press.started) {
        const distance = Math.hypot(event.clientX - press.startX, event.clientY - press.startY);
        if (press.touch && !press.immediate) {
          if (distance > TOUCH_CANCEL_MOVE) clearPress(); // the user is scrolling the page
        } else if (distance > MOUSE_DRAG_THRESHOLD) {
          press.started = true;
          beginDrag(press.id, press.pointerId, press.startX, press.startY);
          updateDrag(event.clientX, event.clientY);
          runAutoScroll();
        }
        return;
      }
      const resize = resizeRef.current;
      if (resize && event.pointerId === resize.pointerId) {
        event.preventDefault();
        updateResize(event.clientX, event.clientY);
        return;
      }
      const drag = dragRef.current;
      if (drag && event.pointerId === drag.pointerId) {
        event.preventDefault();
        updateDrag(event.clientX, event.clientY);
      }
    };
    const onUp = (event: PointerEvent) => {
      if (resizeRef.current && event.pointerId === resizeRef.current.pointerId) finishResize(event.type === 'pointerup');
      const drag = dragRef.current;
      if (drag && event.pointerId === drag.pointerId) { stopAutoScroll(); finishDrag(event.type === 'pointerup'); }
      if (pressRef.current && event.pointerId === pressRef.current.pointerId) clearPress();
    };
    const onTouchMove = (event: TouchEvent) => { if ((dragRef.current || resizeRef.current) && event.cancelable) event.preventDefault(); };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && resizeRef.current) finishResize(false);
      if (event.key === 'Escape' && dragRef.current && dragRef.current.pointerId !== -1) { stopAutoScroll(); finishDrag(false); }
    };
    window.addEventListener('pointermove', onMove, { passive: false });
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    window.addEventListener('touchmove', onTouchMove, { passive: false });
    const onContextMenu = (event: Event) => { if (dragRef.current || pressRef.current?.touch) event.preventDefault(); };
    window.addEventListener('contextmenu', onContextMenu);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('keydown', onKey);
      stopAutoScroll();
    };
  }, [beginDrag, finishDrag, finishResize, runAutoScroll, updateDrag, updateResize]);

  // Leaving customize mode (or unmounting) drops any drag in flight.
  useEffect(() => {
    if (!customizing && dragRef.current) { stopAutoScroll(); finishDrag(false); }
    if (!customizing && resizeRef.current) finishResize(false);
  }, [customizing, finishDrag, finishResize]);

  const onItemPointerDown = (id: Id, immediate: boolean) => (event: ReactPointerEvent<HTMLElement>) => {
    if (!customizing || event.button > 0 || dragRef.current) return;
    const target = event.target as HTMLElement;
    if (target.closest('[data-resize-handle]')) return;
    if (!immediate && target.closest('button, input, select, textarea, summary, [data-no-drag]')) return;
    const touch = event.pointerType === 'touch' || event.pointerType === 'pen';
    const press = { id, pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, touch, immediate, timer: null as number | null, started: false };
    pressRef.current = press;
    if (immediate) {
      // Grip handle: start right away (it is touch-action:none, so the page does not scroll).
      press.started = true;
      beginDrag(id, event.pointerId, event.clientX, event.clientY);
      runAutoScroll();
    } else if (touch) {
      press.timer = window.setTimeout(() => {
        if (pressRef.current !== press) return;
        press.started = true;
        navigator.vibrate?.(8);
        beginDrag(id, press.pointerId, press.startX, press.startY);
        runAutoScroll();
      }, TOUCH_HOLD_MS);
    }
  };

  /* ---------- keyboard ---------- */
  const onGripKeyDown = (id: Id) => (event: ReactKeyboardEvent<HTMLElement>) => {
    if (!customizing) return;
    const picked = keyboardId === id;
    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault();
      if (!picked) {
        dragRef.current = { id, pointerId: -1, offsetX: 0, offsetY: 0, clientX: 0, clientY: 0, lastReorderAt: 0, lastReorderX: 0, lastReorderY: 0, original: [...ids], order: [...ids] };
        setKeyboardId(id);
        setPreviewOrder([...ids]);
        setDomOrder([...ids]);
        setAnnouncement(`${getLabel(id)} picked up. Use the arrow keys to move it, Space to drop, Escape to cancel.`);
      } else {
        finishDrag(true);
      }
    } else if (picked && event.key === 'Escape') {
      event.preventDefault();
      finishDrag(false);
    } else if (picked && ['ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight'].includes(event.key)) {
      event.preventDefault();
      const drag = dragRef.current;
      if (!drag) return;
      const index = drag.order.indexOf(id);
      const step = event.key === 'ArrowUp' || event.key === 'ArrowLeft' ? -1 : 1;
      const target = Math.min(drag.order.length - 1, Math.max(0, index + step));
      moveTo(drag, target);
      setAnnouncement(`${getLabel(id)} position ${target + 1} of ${drag.order.length}.`);
    }
  };
  useEffect(() => {
    if (!keyboardId) return;
    const onBlur = () => { if (dragRef.current?.pointerId === -1) finishDrag(false); };
    const grip = itemRefs.current.get(keyboardId)?.querySelector('[data-grip]');
    grip?.addEventListener('blur', onBlur);
    return () => grip?.removeEventListener('blur', onBlur);
  }, [keyboardId, finishDrag]);

  useEffect(() => {
    if (!keyboardId) return;
    itemRefs.current.get(keyboardId)?.scrollIntoView({ block: 'nearest', behavior: reducedMotion ? 'auto' : 'smooth' });
  }, [keyboardId, previewOrder, reducedMotion]);

  /* ---------- render ---------- */
  const animate = !reducedMotion && !instant;
  const descriptionId = 'dashboard-grid-instructions';
  return (
    <div ref={containerRef} className="relative w-full" style={{ height: width ? height : undefined, transition: animate ? 'height 260ms cubic-bezier(0.22, 1, 0.36, 1)' : undefined }}>
      <p id={descriptionId} className="sr-only">Press Space or Enter to pick up this widget, use the arrow keys to move it, then Space or Enter to drop it. Escape cancels.</p>
      <div aria-live="assertive" className="sr-only">{announcement}</div>
      {(activeId || keyboardId) && (() => {
        const heldSlot = slots.get((activeId ?? keyboardId) as Id);
        if (!heldSlot) return null;
        return (
          <div
            aria-hidden
            className="pointer-events-none absolute top-0 left-0 rounded-2xl border-2 border-dashed border-blue-400/60 bg-blue-500/5"
            style={{
              width: heldSlot.w, height: heldSlot.h, transform: `translate3d(${heldSlot.x}px, ${heldSlot.y}px, 0)`,
              transition: animate ? 'transform 300ms cubic-bezier(0.2, 0.8, 0.2, 1), width 300ms cubic-bezier(0.2, 0.8, 0.2, 1), height 300ms cubic-bezier(0.2, 0.8, 0.2, 1)' : undefined,
            }}
          />
        );
      })()}
      {(domOrder ?? ids).map((id) => {
        const slot = slots.get(id);
        const lifted = activeId === id && pointerPos != null;
        const keyboardLifted = keyboardId === id;
        const x = lifted ? pointerPos!.x : slot?.x ?? 0;
        const y = lifted ? pointerPos!.y : slot?.y ?? 0;
        const isFresh = freshIds.has(id);
        const resizing = live?.id === id;
        const customHeight = heightOf(id) != null;
        const spanNow = spanOf(id);
        const raised = lifted || keyboardLifted || settlingId === id;
        const style: CSSProperties = {
          position: 'absolute', top: 0, left: 0,
          width: slot?.w ?? '100%',
          minHeight: heightOf(id),
          transform: `translate3d(${x}px, ${y}px, 0) scale(${lifted || keyboardLifted ? 1.025 : 1})`,
          transformOrigin: lifted ? '50% 40%' : '50% 50%',
          zIndex: raised ? 30 : 1,
          visibility: width ? 'visible' : 'hidden',
          touchAction: customizing && lifted ? 'none' : undefined,
          transition: lifted || !animate || isFresh
            ? 'none'
            : 'transform 300ms cubic-bezier(0.2, 0.8, 0.2, 1), width 300ms cubic-bezier(0.2, 0.8, 0.2, 1), box-shadow 220ms ease',
          willChange: lifted ? 'transform' : undefined,
        };
        return (
          <div
            key={id}
            ref={(element) => { if (element) itemRefs.current.set(id, element); else itemRefs.current.delete(id); }}
            data-dashboard-widget={id}
            data-dragging={lifted || keyboardLifted ? 'true' : undefined}
            onPointerDown={onItemPointerDown(id, false)}
            onClick={(event) => onItemClick?.(id, event)}
            onDragStart={(event) => { if (customizing) event.preventDefault(); }}
            style={style}
            className={cn(
              '@container flex min-w-0 flex-col rounded-2xl [&>*]:flex-1',
              resizing && 'ring-2 ring-blue-500',
              customizing && 'cursor-grab select-none',
              customizing && !lifted && 'hover:ring-2 hover:ring-blue-300',
              (lifted || keyboardLifted) && 'cursor-grabbing shadow-[0_18px_40px_-8px_rgba(15,23,42,0.35),0_6px_14px_-6px_rgba(15,23,42,0.25)] ring-2 ring-blue-500 dark:shadow-[0_18px_44px_-8px_rgba(0,0,0,0.75),0_6px_14px_-6px_rgba(0,0,0,0.6)]',
              itemClassName?.(id),
            )}
          >
            {renderItem(id, {
              dragging: lifted || keyboardLifted,
              customHeight,
              resizing,
              gripProps: {
                onPointerDown: (event) => { event.stopPropagation(); onItemPointerDown(id, true)(event); },
                onKeyDown: onGripKeyDown(id),
                'data-grip': '',
                'aria-pressed': keyboardLifted || lifted,
                'aria-describedby': descriptionId,
              },
            })}
            {customizing && !lifted && !keyboardLifted && (
              <>
                {columns > 1 && (
                  <button
                    type="button" tabIndex={-1} data-resize-handle aria-label={`Resize ${getLabel(id)} width (Shift plus Left or Right arrow)`}
                    onPointerDown={onHandlePointerDown(id, 'e')} onKeyDown={onHandleKeyDown(id)} onDoubleClick={() => onResize(id, null)}
                    className="group absolute top-5 -right-3 bottom-5 z-20 flex w-6 cursor-ew-resize touch-none items-center justify-center focus-visible:outline-none"
                  >
                    <span className="h-12 max-h-full w-1.5 rounded-full bg-blue-500/45 shadow-sm ring-1 ring-white/70 transition-colors group-hover:bg-blue-500 group-focus-visible:bg-blue-600 group-active:bg-blue-600 dark:ring-black/40" />
                  </button>
                )}
                <button
                  type="button" tabIndex={columns === 1 ? 0 : -1} data-resize-handle aria-label={`Resize ${getLabel(id)} height (Shift plus Up or Down arrow)`}
                  onPointerDown={onHandlePointerDown(id, 's')} onKeyDown={onHandleKeyDown(id)} onDoubleClick={() => onResize(id, null)}
                  className="group absolute right-5 -bottom-3 left-5 z-20 flex h-6 cursor-ns-resize touch-none items-center justify-center focus-visible:outline-none"
                >
                  <span className="h-1.5 w-12 max-w-full rounded-full bg-blue-500/45 shadow-sm ring-1 ring-white/70 transition-colors group-hover:bg-blue-500 group-focus-visible:bg-blue-600 group-active:bg-blue-600 dark:ring-black/40" />
                </button>
                {columns > 1 && (
                  <button
                    type="button" data-resize-handle aria-label={`Resize ${getLabel(id)} (Shift plus arrow keys; double-click resets)`}
                    onPointerDown={onHandlePointerDown(id, 'se')} onKeyDown={onHandleKeyDown(id)} onDoubleClick={() => onResize(id, null)}
                    className="group absolute -right-3 -bottom-3 z-30 flex h-7 w-7 cursor-nwse-resize touch-none items-center justify-center focus-visible:outline-none"
                  >
                    <span className="flex h-4 w-4 items-center justify-center rounded-full bg-blue-500 text-white shadow ring-2 ring-white transition-transform group-hover:scale-110 group-focus-visible:ring-blue-300 group-active:scale-110 dark:ring-[var(--bg-card)]">
                      <svg viewBox="0 0 10 10" className="h-2 w-2" aria-hidden><path d="M9 3 3 9M9 6 6 9" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" fill="none" /></svg>
                    </span>
                  </button>
                )}
              </>
            )}
            {resizing && (
              <div className="pointer-events-none absolute right-3 bottom-4 z-40 rounded-md bg-blue-600 px-1.5 py-0.5 text-[10px] font-semibold text-white tabular-nums shadow">
                {columns > 1 ? `${spanNow}/12 · ` : ''}{customHeight ? `${live?.height}px` : 'auto'}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
