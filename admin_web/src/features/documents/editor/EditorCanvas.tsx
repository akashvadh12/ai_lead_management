'use client';

import { ImageIcon, Lock, Sparkles } from 'lucide-react';
import {
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from 'react';

import { boundsOf, resizeRect, rotationFromPointer, snapMove, type Guide, type Handle, type Rect } from '@/lib/pdfdoc/editor/geometry';
import { blocksToEditableHtml, domToBlocks } from '@/lib/pdfdoc/editor/richtext';
import type { ElementPatch, EditorAction } from '@/lib/pdfdoc/editor/state';
import { MM_PX, pageElementsHtml } from '@/lib/pdfdoc/editor/view';
import { textStyleCss } from '@/lib/pdfdoc/text';
import type { DocPage, PageDoc, PageElement, TextElement } from '@/lib/pdfdoc/types';

const HANDLES: Record<Handle, { left: string; top: string; cursor: string }> = {
  nw: { left: '0%', top: '0%', cursor: 'nwse-resize' },
  n: { left: '50%', top: '0%', cursor: 'ns-resize' },
  ne: { left: '100%', top: '0%', cursor: 'nesw-resize' },
  e: { left: '100%', top: '50%', cursor: 'ew-resize' },
  se: { left: '100%', top: '100%', cursor: 'nwse-resize' },
  s: { left: '50%', top: '100%', cursor: 'ns-resize' },
  sw: { left: '0%', top: '100%', cursor: 'nesw-resize' },
  w: { left: '0%', top: '50%', cursor: 'ew-resize' },
};
const ALL_HANDLES = Object.keys(HANDLES) as Handle[];
/** Smallest clickable height (mm) so thin lines can still be grabbed. */
const MIN_HIT_MM = 2.5;
/** Pointer travel (CSS px) before a press becomes a drag. */
const DRAG_THRESHOLD_PX = 3;
const DOUBLE_TAP_MS = 350;

/** Follows the pointer until it is released (window listeners, so fast drags never escape). */
function track(onMove: (e: PointerEvent) => void, onEnd: (e: PointerEvent) => void) {
  const move = (e: PointerEvent) => {
    e.preventDefault();
    onMove(e);
  };
  const up = (e: PointerEvent) => {
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', up);
    window.removeEventListener('pointercancel', up);
    onEnd(e);
  };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', up);
}

function sameHeights(a: Record<string, number>, b: Record<string, number>): boolean {
  const ka = Object.keys(a);
  if (ka.length !== Object.keys(b).length) return false;
  return ka.every((k) => Math.abs((a[k] ?? 0) - (b[k] ?? -1)) < 0.05);
}

function intersects(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export interface EditorCanvasProps {
  doc: PageDoc;
  page: DocPage;
  selection: string[];
  dispatch: (action: EditorAction) => void;
  zoom: number;
  readOnly: boolean;
  showMarkers: boolean;
  resolveAsset: (assetId: string) => string | undefined;
  editingId: string | null;
  setEditingId: (id: string | null) => void;
  /** The contentEditable root while a text box is being edited (for the format toolbar). */
  editableRef: RefObject<HTMLDivElement | null>;
  /** Called after typing so the format toolbar can refresh its active states. */
  onTextSelectionChange?: () => void;
  /** Opens the "Your version / New AI version" review for a box with a pending AI update. */
  onOpenAiUpdate?: (elementId: string) => void;
  /** Touch / coarse pointer: bigger handles; a tap selects, dragging a selected element moves it, double-tap edits text. */
  coarse?: boolean;
  /** Element ids to tag for AI DesignCursor reveal (`data-ai-reveal` on rendered `[data-id]` nodes). */
  revealIds?: string[];
}

/** The A4 page: print-exact rendering plus selection, drag, resize, rotate, snapping and in-place text editing. */
export function EditorCanvas({
  doc,
  page,
  selection,
  dispatch,
  zoom,
  readOnly,
  showMarkers,
  resolveAsset,
  editingId,
  setEditingId,
  editableRef,
  onTextSelectionChange,
  onOpenAiUpdate,
  coarse = false,
  revealIds,
}: EditorCanvasProps) {
  const pageRef = useRef<HTMLDivElement>(null);
  const staticRef = useRef<HTMLDivElement>(null);
  const [guides, setGuides] = useState<Guide[]>([]);
  const [marquee, setMarquee] = useState<Rect | null>(null);
  const [measured, setMeasured] = useState<Record<string, number>>({});
  const lastTap = useRef<{ id: string; at: number } | null>(null);
  const scale = MM_PX * zoom;
  const px = (n: number) => `${n / zoom}px`;

  const html = useMemo(
    () => pageElementsHtml(page, doc.theme, { resolveAsset, excludeId: editingId, showHidden: true, pageNumber: { page: doc.pages.indexOf(page) + 1, pages: doc.pages.length } }),
    [page, doc.theme, doc.pages, resolveAsset, editingId],
  );

  // Text boxes that grow and tables are taller than their stored height; measure what was drawn.
  useLayoutEffect(() => {
    const root = staticRef.current;
    if (!root) return;
    const next: Record<string, number> = {};
    root.querySelectorAll<HTMLElement>('[data-id]').forEach((node) => {
      if (node.dataset.id) next[node.dataset.id] = node.offsetHeight / MM_PX;
    });
    setMeasured((prev) => (sameHeights(prev, next) ? prev : next));
  }, [html]);

  useLayoutEffect(() => {
    const root = staticRef.current;
    if (!root) return;
    root.querySelectorAll<HTMLElement>('[data-ai-reveal]').forEach((n) => {
      n.removeAttribute('data-ai-reveal');
      n.removeAttribute('data-dc-name');
    });
    for (const id of revealIds ?? []) {
      const node = root.querySelector<HTMLElement>(`[data-id="${CSS.escape(id)}"]`);
      if (!node) continue;
      node.setAttribute('data-ai-reveal', '1');
      node.setAttribute('data-dc-name', 'AI');
    }
  }, [html, revealIds]);

  const heightOf = (el: PageElement) => Math.max(el.h, measured[el.id] ?? 0);
  const rectOf = (el: PageElement): Rect => ({ x: el.x, y: el.y, w: el.w, h: heightOf(el) });

  const pointerMm = (e: { clientX: number; clientY: number }) => {
    const r = pageRef.current!.getBoundingClientRect();
    return { x: (e.clientX - r.left) / scale, y: (e.clientY - r.top) / scale };
  };

  const editingEl = editingId ? page.elements.find((el): el is TextElement => el.id === editingId && el.type === 'text') : undefined;

  function startMove(e: ReactPointerEvent, el: PageElement) {
    if (e.button !== 0) return;
    e.stopPropagation();
    if (editingId) setEditingId(null);
    if (e.shiftKey || e.metaKey || e.ctrlKey) {
      dispatch({ type: 'select', ids: [el.id], additive: true });
      return;
    }
    if (e.pointerType === 'touch' || e.pointerType === 'pen') {
      // Double-tap edits a text box (dblclick is unreliable on touch screens).
      const now = Date.now();
      const prev = lastTap.current;
      lastTap.current = { id: el.id, at: now };
      if (prev && prev.id === el.id && now - prev.at < DOUBLE_TAP_MS) {
        lastTap.current = null;
        startEditing(el);
        return;
      }
      // A tap on an unselected element only selects it, so a swipe over the page still scrolls.
      if (!selection.includes(el.id)) {
        dispatch({ type: 'select', ids: [el.id] });
        return;
      }
    }
    let ids = selection;
    if (!selection.includes(el.id)) {
      ids = [el.id];
      dispatch({ type: 'select', ids });
    }
    if (readOnly) return;
    const movers = page.elements.filter((x) => ids.includes(x.id) && !x.locked);
    if (!movers.length) return;
    const start = pointerMm(e);
    const starts = movers.map((m) => ({ id: m.id, x: m.x, y: m.y }));
    const bounds = boundsOf(movers.map(rectOf))!;
    const others = page.elements.filter((x) => !ids.includes(x.id) && !x.hidden).map(rectOf);
    const key = `move:${Date.now()}`;
    let dragging = false;
    track(
      (ev) => {
        const p = pointerMm(ev);
        let dx = p.x - start.x;
        let dy = p.y - start.y;
        if (!dragging && Math.hypot(dx, dy) * scale < DRAG_THRESHOLD_PX) return;
        dragging = true;
        let next: Guide[] = [];
        if (!ev.altKey) {
          const snap = snapMove({ ...bounds, x: bounds.x + dx, y: bounds.y + dy }, page, others, doc.theme.margin);
          dx += snap.dx;
          dy += snap.dy;
          next = snap.guides;
        }
        setGuides(next);
        const patches: Record<string, ElementPatch> = {};
        for (const s of starts) patches[s.id] = { x: s.x + dx, y: s.y + dy };
        dispatch({ type: 'patchElements', patches, key });
      },
      () => setGuides([]),
    );
  }

  function startResize(e: ReactPointerEvent, el: PageElement, handle: Handle) {
    e.stopPropagation();
    e.preventDefault();
    const start = pointerMm(e);
    const rect = { x: el.x, y: el.y, w: el.w, h: el.h };
    const rad = ((el.rotation ?? 0) * Math.PI) / 180;
    const isLine = el.type === 'shape' && el.shape === 'line';
    const key = `resize:${Date.now()}`;
    track(
      (ev) => {
        const p = pointerMm(ev);
        const dx = p.x - start.x;
        const dy = p.y - start.y;
        // Work in the element's own (unrotated) frame.
        const lx = dx * Math.cos(rad) + dy * Math.sin(rad);
        const ly = -dx * Math.sin(rad) + dy * Math.cos(rad);
        const keepAspect = ev.shiftKey || ((el.type === 'image' || el.type === 'logo') && handle.length === 2);
        const r = resizeRect(rect, handle, lx, ly, keepAspect);
        dispatch({ type: 'patchElements', key, patches: { [el.id]: isLine ? { x: r.x, w: r.w } : r } });
      },
      () => undefined,
    );
  }

  function startRotate(e: ReactPointerEvent, el: PageElement) {
    e.stopPropagation();
    e.preventDefault();
    const rect = rectOf(el);
    const key = `rotate:${Date.now()}`;
    track(
      (ev) => {
        const p = pointerMm(ev);
        let deg = rotationFromPointer(rect, p.x, p.y, ev.shiftKey);
        if (Math.abs(deg) < 2) deg = 0;
        dispatch({ type: 'patchElements', key, patches: { [el.id]: { rotation: deg } } });
      },
      () => undefined,
    );
  }

  function startMarquee(e: ReactPointerEvent) {
    if (e.button !== 0 || e.target !== e.currentTarget) return;
    if (editingId) setEditingId(null);
    const additive = e.shiftKey || e.metaKey || e.ctrlKey;
    if (!additive) dispatch({ type: 'select', ids: [] });
    // Touch: tapping empty paper clears the selection; swiping scrolls the page instead of drawing a marquee.
    if (e.pointerType === 'touch') return;
    const start = pointerMm(e);
    let rect: Rect | null = null;
    track(
      (ev) => {
        const p = pointerMm(ev);
        rect = { x: Math.min(start.x, p.x), y: Math.min(start.y, p.y), w: Math.abs(p.x - start.x), h: Math.abs(p.y - start.y) };
        setMarquee(rect);
      },
      () => {
        setMarquee(null);
        const box = rect as Rect | null;
        if (!box || box.w * scale < DRAG_THRESHOLD_PX || box.h * scale < DRAG_THRESHOLD_PX) return;
        const ids = page.elements.filter((el) => !el.hidden && intersects(rectOf(el), box)).map((el) => el.id);
        if (ids.length) dispatch({ type: 'select', ids, additive });
      },
    );
  }

  function startEditing(el: PageElement) {
    if (readOnly || el.locked || el.type !== 'text') return;
    dispatch({ type: 'select', ids: [el.id] });
    setEditingId(el.id);
  }

  // Comfortable touch targets (~22px handles) on coarse pointers.
  const handlePx = coarse ? 22 : 9;
  const rotatePx = coarse ? 26 : 12;
  const stemPx = coarse ? 30 : 20;

  const single = selection.length === 1 ? page.elements.find((el) => el.id === selection[0]) : undefined;
  const chip = (bg: string, fg = '#fff'): CSSProperties => ({
    position: 'absolute',
    display: 'inline-flex',
    alignItems: 'center',
    gap: px(3),
    padding: `${px(1)} ${px(5)}`,
    borderRadius: px(6),
    fontSize: px(10),
    lineHeight: 1.3,
    fontWeight: 600,
    fontFamily: 'Inter, system-ui, sans-serif',
    whiteSpace: 'nowrap',
    background: bg,
    color: fg,
    pointerEvents: 'none',
  });

  return (
    <div className="relative shrink-0 shadow-[0_2px_18px_rgba(15,23,42,0.18)]" style={{ width: page.w * scale, height: page.h * scale }}>
      <div
        ref={pageRef}
        className="pdoc absolute top-0 left-0"
        style={{ width: `${page.w}mm`, height: `${page.h}mm`, transform: `scale(${zoom})`, transformOrigin: '0 0', background: page.background ?? '#fff' }}
      >
        <div ref={staticRef} className="pointer-events-none absolute inset-0" dangerouslySetInnerHTML={{ __html: html }} />

        <div className="absolute inset-0" onPointerDown={startMarquee} style={{ touchAction: 'manipulation' }} data-testid="pdf-page-overlay">
          {page.elements.map((el) => {
            if (el.id === editingId) return null;
            const h = heightOf(el);
            const hitH = Math.max(h, MIN_HIT_MM);
            const isSel = selection.includes(el.id);
            const missingImage =
              (el.type === 'image' && el.src.kind === 'asset' && !resolveAsset(el.src.assetId)) || (el.type === 'logo' && !doc.theme.logo);
            const aiEdited = el.source === 'ai' && el.userEdited;
            const aiClean = el.source === 'ai' && !el.userEdited;
            const markerColor = el.pendingAi ? '#2563eb' : aiEdited ? '#d97706' : '#7c3aed';
            return (
              <div
                key={el.id}
                data-hit={el.id}
                title={el.locked ? 'Locked' : el.pendingAi ? 'AI has an update' : aiEdited ? 'AI text you edited' : aiClean ? 'AI text (not edited)' : undefined}
                onPointerDown={(e) => startMove(e, el)}
                onDoubleClick={() => startEditing(el)}
                style={{
                  position: 'absolute',
                  left: `${el.x}mm`,
                  top: `${el.y - (hitH - h) / 2}mm`,
                  width: `${el.w}mm`,
                  height: `${hitH}mm`,
                  transform: el.rotation ? `rotate(${el.rotation}deg)` : undefined,
                  cursor: readOnly || el.locked ? 'default' : 'move',
                  // Selected, movable elements take the gesture; others let the page scroll / pinch.
                  touchAction: isSel && !readOnly && !el.locked ? 'none' : 'manipulation',
                  outline:
                    !isSel && showMarkers && (el.source === 'ai' || el.pendingAi)
                      ? `${px(1)} dashed ${markerColor}`
                      : undefined,
                  outlineOffset: px(1),
                }}
                className={isSel ? undefined : 'hover:outline hover:outline-1 hover:outline-[#93c5fd]'}
              >
                {missingImage && (
                  <div
                    className="flex h-full w-full items-center justify-center gap-1 border border-dashed border-slate-300 bg-slate-50 text-slate-400"
                    style={{ fontSize: px(11) }}
                  >
                    <ImageIcon style={{ width: px(14), height: px(14) }} /> {el.type === 'logo' ? 'Logo' : 'Image'}
                  </div>
                )}
                {showMarkers && (aiClean || aiEdited) && !el.pendingAi && isSel && (
                  <span style={{ ...chip(aiEdited ? '#d97706' : '#7c3aed'), left: 0, top: px(-16) }}>
                    {aiEdited ? 'Edited' : 'AI'}
                  </span>
                )}
                {el.pendingAi && (
                  <button
                    type="button"
                    data-testid="ai-update-badge"
                    title="Compare your version with the new AI version"
                    style={{ ...chip('#2563eb'), right: 0, top: px(-16), cursor: 'pointer', pointerEvents: 'auto', border: 0 }}
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenAiUpdate?.(el.id);
                    }}
                  >
                    <Sparkles style={{ width: px(10), height: px(10) }} /> AI has an update
                  </button>
                )}
                {el.locked && (
                  <span style={{ ...chip('#334155'), right: 0, top: px(-16) }}>
                    <Lock style={{ width: px(10), height: px(10) }} />
                  </span>
                )}
              </div>
            );
          })}

          {selection.map((id) => {
            const el = page.elements.find((x) => x.id === id);
            if (!el || el.id === editingId) return null;
            const h = Math.max(heightOf(el), 0.5);
            const showHandles = single?.id === el.id && !el.locked && !readOnly;
            const isLine = el.type === 'shape' && el.shape === 'line';
            const handles = isLine ? (['w', 'e'] as Handle[]) : ALL_HANDLES;
            return (
              <div
                key={`sel-${id}`}
                className="pointer-events-none absolute"
                style={{
                  left: `${el.x}mm`,
                  top: `${el.y}mm`,
                  width: `${el.w}mm`,
                  height: `${h}mm`,
                  transform: el.rotation ? `rotate(${el.rotation}deg)` : undefined,
                  boxShadow: `0 0 0 ${px(1.5)} ${el.locked ? '#64748b' : '#2563eb'}`,
                }}
              >
                {showHandles &&
                  handles.map((hd) => (
                    <span
                      key={hd}
                      role="presentation"
                      data-handle={hd}
                      onPointerDown={(e) => startResize(e, el, hd)}
                      className="pointer-events-auto absolute rounded-[2px] border border-[#2563eb] bg-white"
                      style={{
                        left: HANDLES[hd].left,
                        top: HANDLES[hd].top,
                        width: px(handlePx),
                        height: px(handlePx),
                        marginLeft: px(-handlePx / 2),
                        marginTop: px(-handlePx / 2),
                        cursor: HANDLES[hd].cursor,
                        touchAction: 'none',
                      }}
                    />
                  ))}
                {showHandles && !isLine && (
                  <>
                    <span className="absolute bg-[#2563eb]" style={{ left: '50%', top: px(-stemPx), width: px(1), height: px(stemPx) }} />
                    <span
                      role="presentation"
                      data-handle="rotate"
                      title="Rotate (Shift snaps to 15°)"
                      onPointerDown={(e) => startRotate(e, el)}
                      className="pointer-events-auto absolute rounded-full border border-[#2563eb] bg-white"
                      style={{ left: '50%', top: px(-stemPx - rotatePx / 2), width: px(rotatePx), height: px(rotatePx), marginLeft: px(-rotatePx / 2), cursor: 'grab', touchAction: 'none' }}
                    />
                  </>
                )}
              </div>
            );
          })}

          {guides.map((g, i) => (
            <div
              key={`g${i}`}
              className="pointer-events-none absolute bg-[#ec4899]"
              style={g.axis === 'x' ? { left: `${g.at}mm`, top: 0, bottom: 0, width: px(1) } : { top: `${g.at}mm`, left: 0, right: 0, height: px(1) }}
            />
          ))}

          {marquee && (
            <div
              className="pointer-events-none absolute border border-[#2563eb] bg-[#2563eb]/10"
              style={{ left: `${marquee.x}mm`, top: `${marquee.y}mm`, width: `${marquee.w}mm`, height: `${marquee.h}mm` }}
            />
          )}
        </div>

        {editingEl && (
          <TextBoxEditor
            key={editingEl.id}
            el={editingEl}
            zoom={zoom}
            dispatch={dispatch}
            editableRef={editableRef}
            onExit={() => setEditingId(null)}
            onSelectionChange={onTextSelectionChange}
          />
        )}
      </div>
    </div>
  );
}

/** In-place rich text editing for one text box (uncontrolled contentEditable synced to blocks). */
function TextBoxEditor({
  el,
  zoom,
  dispatch,
  editableRef,
  onExit,
  onSelectionChange,
}: {
  el: TextElement;
  zoom: number;
  dispatch: (action: EditorAction) => void;
  editableRef: RefObject<HTMLDivElement | null>;
  onExit: () => void;
  onSelectionChange?: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const blocksRef = useRef(el.blocks);
  useLayoutEffect(() => {
    blocksRef.current = el.blocks;
  });

  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;
    node.innerHTML = blocksToEditableHtml(blocksRef.current);
    editableRef.current = node;
    node.focus({ preventScroll: true });
    const range = document.createRange();
    range.selectNodeContents(node);
    range.collapse(false);
    const sel = window.getSelection();
    sel?.removeAllRanges();
    sel?.addRange(range);
    return () => {
      if (editableRef.current === node) editableRef.current = null;
    };
  }, [editableRef]);

  const box = `left:${el.x}mm;top:${el.y}mm;width:${el.w}mm;min-height:${el.h}mm;${el.rotation ? `transform:rotate(${el.rotation}deg);` : ''}`;
  const css = `position:absolute;outline:none;cursor:text;box-shadow:0 0 0 ${2 / zoom}px #2563eb;background:rgba(255,255,255,0.01);${box}${textStyleCss(el.style)}`;
  useLayoutEffect(() => {
    if (ref.current) ref.current.style.cssText = css;
  }, [css]);

  return (
    <div
      ref={ref}
      contentEditable
      suppressContentEditableWarning
      spellCheck
      role="textbox"
      aria-multiline="true"
      aria-label="Text box"
      data-editing="true"
      className={el.style.preWrap ? 'tb pre' : 'tb'}
      data-role={el.role ?? 'free'}
      onInput={() => {
        if (ref.current) dispatch({ type: 'setTextBlocks', id: el.id, blocks: domToBlocks(ref.current, blocksRef.current) });
        onSelectionChange?.();
      }}
      onKeyUp={() => onSelectionChange?.()}
      onPointerUp={() => onSelectionChange?.()}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          onExit();
        }
        e.stopPropagation();
      }}
      onPointerDown={(e) => e.stopPropagation()}
      onPaste={(e) => {
        // Paste as plain text so foreign styles never leak into the document.
        e.preventDefault();
        document.execCommand('insertText', false, e.clipboardData.getData('text/plain'));
      }}
    />
  );
}
