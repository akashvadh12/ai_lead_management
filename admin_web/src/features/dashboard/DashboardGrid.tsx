'use client';

/**
 * Compact, drag-sortable masonry used by the dashboard.
 *
 * - Cards are packed into 1 or 2 columns (shortest column first, "wide" cards span both), so there are
 *   never empty grid cells or tall voids below short cards - only a small, constant gap.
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
const TWO_COLUMN_MIN_WIDTH = 860;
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
}

interface Props<Id extends string> {
  ids: Id[];
  isWide: (id: Id) => boolean;
  customizing: boolean;
  onReorder: (ids: Id[]) => void;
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

function packSlots<Id extends string>(order: Id[], heights: Map<Id, number>, wide: (id: Id) => boolean, width: number, columns: number, gap: number) {
  const slots = new Map<Id, Slot>();
  const columnWidth = columns === 1 ? width : (width - gap) / 2;
  const columnHeights = Array.from({ length: columns }, () => 0);
  for (const id of order) {
    const h = heights.get(id) ?? 0;
    if (columns === 1 || wide(id)) {
      const y = Math.max(...columnHeights);
      slots.set(id, { x: 0, y, w: width, h });
      columnHeights.fill(y + h + gap);
    } else {
      const column = columnHeights[0] <= columnHeights[1] ? 0 : 1;
      slots.set(id, { x: column * (columnWidth + gap), y: columnHeights[column], w: columnWidth, h });
      columnHeights[column] += h + gap;
    }
  }
  return { slots, height: Math.max(0, Math.max(...columnHeights) - gap) };
}

export function DashboardGrid<Id extends string>({ ids, isWide, customizing, onReorder, renderItem, getLabel, itemClassName, onItemClick }: Props<Id>) {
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
  const columns = width >= TWO_COLUMN_MIN_WIDTH ? 2 : 1;
  const gap = width >= 640 ? GAP_DESKTOP : GAP_MOBILE;

  const { slots, height } = useMemo(
    () => packSlots(order, heights, isWide, width, columns, gap),
    [order, heights, isWide, width, columns, gap],
  );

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
  }, [width, ids, columns]);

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
      const drag = dragRef.current;
      if (drag && event.pointerId === drag.pointerId) {
        event.preventDefault();
        updateDrag(event.clientX, event.clientY);
      }
    };
    const onUp = (event: PointerEvent) => {
      const drag = dragRef.current;
      if (drag && event.pointerId === drag.pointerId) { stopAutoScroll(); finishDrag(event.type === 'pointerup'); }
      if (pressRef.current && event.pointerId === pressRef.current.pointerId) clearPress();
    };
    const onTouchMove = (event: TouchEvent) => { if (dragRef.current && event.cancelable) event.preventDefault(); };
    const onKey = (event: KeyboardEvent) => {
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
  }, [beginDrag, finishDrag, runAutoScroll, updateDrag]);

  // Leaving customize mode (or unmounting) drops any drag in flight.
  useEffect(() => {
    if (!customizing && dragRef.current) { stopAutoScroll(); finishDrag(false); }
  }, [customizing, finishDrag]);

  const onItemPointerDown = (id: Id, immediate: boolean) => (event: ReactPointerEvent<HTMLElement>) => {
    if (!customizing || event.button > 0 || dragRef.current) return;
    const target = event.target as HTMLElement;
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
        const raised = lifted || keyboardLifted || settlingId === id;
        const style: CSSProperties = {
          position: 'absolute', top: 0, left: 0,
          width: slot?.w ?? '100%',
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
              'min-w-0 rounded-2xl',
              customizing && 'cursor-grab select-none',
              customizing && !lifted && 'hover:ring-2 hover:ring-blue-300',
              (lifted || keyboardLifted) && 'cursor-grabbing shadow-[0_18px_40px_-8px_rgba(15,23,42,0.35),0_6px_14px_-6px_rgba(15,23,42,0.25)] ring-2 ring-blue-500 dark:shadow-[0_18px_44px_-8px_rgba(0,0,0,0.75),0_6px_14px_-6px_rgba(0,0,0,0.6)]',
              itemClassName?.(id),
            )}
          >
            {renderItem(id, {
              dragging: lifted || keyboardLifted,
              gripProps: {
                onPointerDown: (event) => { event.stopPropagation(); onItemPointerDown(id, true)(event); },
                onKeyDown: onGripKeyDown(id),
                'data-grip': '',
                'aria-pressed': keyboardLifted || lifted,
                'aria-describedby': descriptionId,
              },
            })}
          </div>
        );
      })}
    </div>
  );
}
