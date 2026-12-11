'use client';

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';

/** Radius of the concave ("inverted") corners above and below the active pill. */
const CORNER = 12;
/** Horizontal padding of the sidebar <nav> (px-2.5). The pill sits this far from the left edge. */
const SIDE_INSET = 10;

export interface LiquidNavTarget {
  /** Identity of the active item. A change here triggers the bubble animation. */
  key: string | null;
  top: number;
  height: number;
  ready: boolean;
}

type Speed = 'instant' | 'follow' | 'stretch' | 'settle';

// Phase durations (ms): detach -> stretch -> settle -> attach.
const DETACH_MS = 190;
const STRETCH_MS = 150;
const SETTLE_MS = 380;
const ATTACH_MS = 260;

const TOP_HEIGHT_TRANSITION: Record<Speed, string> = {
  instant: 'top 0s, height 0s',
  follow: 'top 180ms ease, height 180ms ease',
  stretch: `top ${STRETCH_MS}ms ease-out, height ${STRETCH_MS}ms ease-out`,
  // Overshooting curve gives the springy, gooey landing.
  settle: `top ${SETTLE_MS}ms cubic-bezier(0.34, 1.56, 0.64, 1), height ${SETTLE_MS}ms cubic-bezier(0.34, 1.56, 0.64, 1)`,
};

function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

const cornerMask = (origin: 'top' | 'bottom'): CSSProperties => {
  const gradient = `radial-gradient(circle at 0 ${origin === 'top' ? '0' : '100%'}, transparent ${CORNER - 0.5}px, #000 ${CORNER}px)`;
  return { WebkitMaskImage: gradient, maskImage: gradient };
};

/**
 * A single shared indicator for the active sidebar item. At rest it is filled with the page
 * background colour and merges into the content area with concave corners. When the selection
 * changes it detaches into a bubble, slides (stretching) to the new item and flows back out.
 * Must be rendered inside a `relative` nav that extends to the sidebar's right edge.
 */
export function LiquidNavIndicator({ target }: { target: LiquidNavTarget }) {
  const [box, setBox] = useState({ top: 0, height: 0 });
  const [connected, setConnected] = useState(true);
  const [speed, setSpeed] = useState<Speed>('instant');
  const [visible, setVisible] = useState(false);

  const boxRef = useRef(box);
  const initializedRef = useRef(false);
  const lastKeyRef = useRef<string | null>(null);
  const animatingRef = useRef(false);
  const pendingRef = useRef<LiquidNavTarget | null>(null);
  const timersRef = useRef<number[]>([]);

  const commitBox = (next: { top: number; height: number }) => {
    boxRef.current = next;
    setBox(next);
  };

  useEffect(() => {
    const timers = timersRef;
    return () => {
      timers.current.forEach((t) => window.clearTimeout(t));
      timers.current = [];
    };
  }, []);

  // Layout effect: the pill is placed before the first paint, so there is no frame with a label but no pill.
  useLayoutEffect(() => {
    if (!target.ready) {
      setVisible(false);
      initializedRef.current = false;
      return;
    }

    const place = (t: LiquidNavTarget, nextSpeed: Speed) => {
      setSpeed(nextSpeed);
      commitBox({ top: t.top, height: t.height });
    };

    if (!initializedRef.current || prefersReducedMotion()) {
      initializedRef.current = true;
      lastKeyRef.current = target.key;
      timersRef.current.forEach((t) => window.clearTimeout(t));
      timersRef.current = [];
      animatingRef.current = false;
      setConnected(true);
      place(target, 'instant');
      setVisible(true);
      return;
    }

    if (animatingRef.current) {
      // Keep the latest target; it is applied once the running animation finishes.
      pendingRef.current = target;
      lastKeyRef.current = target.key;
      return;
    }

    if (target.key === lastKeyRef.current) {
      // Layout changed (sidebar collapsed/expanded, resize) but the selection didn't.
      place(target, 'follow');
      return;
    }

    lastKeyRef.current = target.key;
    animatingRef.current = true;
    pendingRef.current = null;
    const later = (fn: () => void, ms: number) => timersRef.current.push(window.setTimeout(fn, ms));

    // 1. Concave joins retract and the pill detaches from the edge into a bubble.
    setConnected(false);

    // 2. The bubble stretches towards the new item, then 3. snaps/springs into place.
    later(() => {
      const from = boxRef.current;
      const movingDown = (pendingRef.current ?? target).top >= from.top;
      const final = pendingRef.current ?? target;
      setSpeed('stretch');
      commitBox(
        movingDown
          ? { top: from.top, height: final.top + final.height - from.top }
          : { top: final.top, height: from.top + from.height - final.top },
      );
    }, DETACH_MS);

    later(() => {
      setSpeed('settle');
      commitBox({ top: (pendingRef.current ?? target).top, height: (pendingRef.current ?? target).height });
    }, DETACH_MS + STRETCH_MS);

    // 4. It flows back out and reconnects with the page background.
    later(() => {
      setConnected(true);
    }, DETACH_MS + STRETCH_MS + SETTLE_MS * 0.7);

    later(() => {
      animatingRef.current = false;
      const pending = pendingRef.current;
      pendingRef.current = null;
      if (pending) place(pending, 'follow');
    }, DETACH_MS + STRETCH_MS + SETTLE_MS * 0.7 + ATTACH_MS);
  }, [target]);

  const shapeMs = connected ? ATTACH_MS : DETACH_MS;
  const shapeTransition = `right ${shapeMs}ms cubic-bezier(0.22, 1, 0.36, 1), border-radius ${shapeMs}ms ease`;
  const cornerTransition = `transform ${connected ? ATTACH_MS : DETACH_MS}ms cubic-bezier(0.22, 1, 0.36, 1), opacity ${connected ? ATTACH_MS : DETACH_MS}ms ease`;
  const cornerBase: CSSProperties = {
    position: 'absolute',
    right: 0,
    width: CORNER,
    // 1px overlap into the pill so no anti-aliasing hairline shows where the join meets it.
    height: CORNER + 1,
    backgroundColor: 'var(--admin-canvas, var(--bg-ground))',
    transform: connected ? 'scale(1)' : 'scale(0)',
    opacity: connected ? 1 : 0,
    transition: cornerTransition,
  };

  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute z-0 will-change-[top,height]"
      style={{
        top: box.top,
        height: box.height,
        left: SIDE_INSET,
        right: connected ? 0 : SIDE_INSET,
        opacity: visible ? 1 : 0,
        transition: `${TOP_HEIGHT_TRANSITION[speed]}, ${shapeTransition}`,
      }}
    >
      <span
        className="absolute inset-0 bg-[var(--admin-canvas,var(--bg-ground))]"
        style={{
          borderRadius: connected ? `${CORNER}px 0 0 ${CORNER}px` : `${CORNER}px`,
          transition: `border-radius ${shapeMs}ms ease`,
        }}
      />
      <span
        style={{ ...cornerBase, top: -CORNER, transformOrigin: '100% 100%', ...cornerMask('top') }}
      />
      <span
        style={{ ...cornerBase, bottom: -CORNER, transformOrigin: '100% 0', ...cornerMask('bottom') }}
      />
    </span>
  );
}
