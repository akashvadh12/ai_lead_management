'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import type { ThemePreference } from '@/app/theme';
import { cn } from '@/lib/utils';

type ResolvedTheme = 'light' | 'dark';
type ToggleSize = 'default' | 'compact';

type ThemeModeToggleProps = {
  /** Pass value and onChange for controlled use. */
  value?: ThemePreference;
  onChange?: (value: ThemePreference) => void;
  /** Used for uncontrolled use. */
  defaultValue?: ThemePreference;
  /** The effective appearance, useful when value is "system". */
  resolvedTheme?: ResolvedTheme;
  /** Reports both the selected preference and its effective appearance. */
  onThemeChange?: (change: { theme: ThemePreference; resolvedTheme: ResolvedTheme }) => void;
  /** Matches the always-dark admin navigation rail. */
  surface?: 'default' | 'sidebar';
  /** "compact" is a smaller icon and drop zone for tight spots like the login page. */
  size?: ToggleSize;
  className?: string;
};

const modes: ThemePreference[] = ['dark', 'system', 'light'];
const modeLabels: Record<ThemePreference, string> = { dark: 'DARK', system: 'SYSTEM', light: 'LIGHT' };

/** 16x16 shaded dot-matrix glyphs. Each value is the pixel's base shade/opacity in [0, 1]. */
const glyphs: Record<ThemePreference, number[][]> = {
  dark: [
    [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
    [0,0,0,0,0,0,0,0,0,0,0,0,0.4,0,0,0],
    [0,0,0,0,0,0,0,0,0,0,0,0.4,1,0.4,0,0],
    [0,0,0,0,0,0.13,0.18,0,0,0,0,0,0.4,0,0,0],
    [0,0,0,0.08,0.59,0.64,0.19,0,0,0,0,0,0,0,0,0],
    [0,0,0.03,0.81,0.8,0.59,0.04,0,0,0,0,0,0,0,0,0],
    [0,0,0.5,0.98,0.8,0.59,0.03,0,0,0,0,0,0,0,0.4,0],
    [0,0,0.86,0.99,0.83,0.63,0.14,0,0,0,0,0,0,0.4,1,0.4],
    [0,0,1,1,0.89,0.7,0.42,0,0,0,0,0,0,0,0.4,0],
    [0,0,1,1,0.96,0.8,0.64,0.32,0.01,0,0,0,0,0,0,0],
    [0,0,0.81,1,1,0.93,0.78,0.65,0.5,0.31,0.26,0.31,0.27,0,0,0],
    [0,0,0.39,1,1,1,0.94,0.83,0.74,0.69,0.67,0.69,0.11,0,0,0],
    [0,0,0,0.69,1,1,1,0.98,0.94,0.89,0.88,0.43,0,0,0,0],
    [0,0,0,0.03,0.5,0.94,1,1,1,0.89,0.36,0,0,0,0,0],
    [0,0,0,0,0,0.06,0.28,0.33,0.25,0.03,0,0,0,0,0,0],
    [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
  ],
  system: [
    [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
    [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
    [0,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
    [0,1,0.26,0.26,0.26,0.37,0.37,0.26,0.26,0.26,0.26,0.26,0.26,0.26,0.26,1],
    [0,1,0.26,0.26,0.26,0.26,0.37,0.37,0.26,0.26,0.26,0.26,0.26,0.26,0.26,1],
    [0,1,0.26,0.26,0.26,0.26,0.26,0.37,0.37,0.26,0.26,0.26,0.26,0.26,0.26,1],
    [0,1,0.26,0.26,0.26,0.26,0.26,0.26,0.37,0.37,0.26,0.26,0.26,0.26,0.26,1],
    [0,1,0.26,0.26,0.26,0.26,0.26,0.26,0.26,0.37,0.37,0.26,0.26,0.26,0.26,1],
    [0,1,0.26,0.26,0.26,0.26,0.26,0.26,0.26,0.26,0.37,0.37,0.26,0.26,0.26,1],
    [0,1,0.26,0.26,0.26,0.26,0.26,0.26,0.26,0.26,0.26,0.37,0.37,0.26,0.26,1],
    [0,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
    [0,0,0,0,0,0,0,1,1,1,0,0,0,0,0,0],
    [0,0,0,0,0,0,0,1,1,1,0,0,0,0,0,0],
    [0,0,0,0,0,1,1,1,1,1,1,1,0,0,0,0],
    [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
    [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
  ],
  light: [
    [0,0,0,0,0,0,0,0.06,0.06,0,0,0,0,0,0,0],
    [0,0,0,0,0,0,0,0.26,0.26,0,0,0,0,0,0,0],
    [0,0,0.04,0.09,0,0,0,0.35,0.35,0,0,0,0.09,0.04,0,0],
    [0,0,0.09,0.52,0.19,0,0,0.44,0.44,0,0,0.19,0.52,0.09,0,0],
    [0,0,0,0.19,0.76,0.23,0.06,0.37,0.37,0.06,0.23,0.76,0.19,0,0,0],
    [0,0,0,0,0.23,0.41,0.74,0.9,0.9,0.74,0.41,0.23,0,0,0,0],
    [0,0,0,0,0.06,0.74,0.99,1,1,0.99,0.74,0.06,0,0,0,0],
    [0.06,0.26,0.35,0.44,0.37,0.9,1,1,1,1,0.9,0.37,0.44,0.35,0.26,0.06],
    [0.06,0.26,0.35,0.44,0.37,0.9,1,1,1,1,0.9,0.37,0.44,0.35,0.26,0.06],
    [0,0,0,0,0.06,0.74,0.99,1,1,0.99,0.74,0.06,0,0,0,0],
    [0,0,0,0,0.23,0.41,0.74,0.9,0.9,0.74,0.41,0.23,0,0,0,0],
    [0,0,0,0.19,0.76,0.23,0.06,0.37,0.37,0.06,0.23,0.76,0.19,0,0,0],
    [0,0,0.09,0.52,0.19,0,0,0.44,0.44,0,0,0.19,0.52,0.09,0,0],
    [0,0,0.04,0.09,0,0,0,0.35,0.35,0,0,0,0.09,0.04,0,0],
    [0,0,0,0,0,0,0,0.26,0.26,0,0,0,0,0,0,0],
    [0,0,0,0,0,0,0,0.06,0.06,0,0,0,0,0,0,0],
  ],
};

/** Bold dot-matrix mode labels: 4x5 letters (I is 3, M is 5 wide), 1 column gap. */
const labelFont: Record<ThemePreference, string[]> = {
  dark: ['###...##..###..#..#', '#..#.#..#.#..#.#.#.', '#..#.####.###..##..', '#..#.#..#.#.#..#.#.', '###..#..#.#..#.#..#'],
  system: [
    '.###.#..#..###.####.####.#...#',
    '#....#..#.#.....##..#....##.##',
    '.##...##...##...##..###..#.#.#',
    '...#...#.....#..##..#....#...#',
    '###....#..###...##..####.#...#',
  ],
  light: ['#....###..###.#..#.####', '#.....#..#....#..#..##.', '#.....#..#.##.####..##.', '#.....#..#..#.#..#..##.', '####.###..###.#..#..##.'],
};
const LABEL_SHADE = 1;

const GRID = 16;

type SizeSpec = { step: number; labelStep: number; zoneW: number; zoneH: number; iconTop: number; labelTop: number };
const sizes: Record<ToggleSize, SizeSpec> = {
  // 16 x 1.5625 = 25px icon; label pitch 1.8px (1.45px dots), SYSTEM = 54px wide
  default: { step: 1.5625, labelStep: 1.8, zoneW: 58, zoneH: 46, iconTop: 1.5, labelTop: 33 },
  // 16 x 1.3125 = 21px icon; label pitch 1.4px (1.12px dots), SYSTEM = 42px wide
  compact: { step: 1.3125, labelStep: 1.4, zoneW: 46, zoneH: 38, iconTop: 1, labelTop: 27.5 },
};

type Pixel = {
  col: number;
  row: number;
  x: number;
  y: number;
  size: number;
  shade: number;
  label: boolean;
  /** Per-tap random motion, re-rolled on every change. */
  outDelay: number;
  outSpeed: number;
  drift: number;
  inDelay: number;
  inSpeed: number;
  inLift: number;
};
type RGB = [number, number, number];

// Timings (ms)
const TOTAL_MS = 700;
const OUT_RANDOM_DELAY = 160; // wide random start per grain
const OUT_BOTTOM_BIAS = 25; // only a gentle bias: lower grains let go slightly sooner
const OUT_DURATION = 300; // fade-out length of one falling grain
const OUT_GRAVITY = 1500; // px/s^2
const IN_START = 150; // fall-in overlaps the fall-out
const IN_RANDOM_DELAY = 220; // wide random arrival per grain (no row wipe)
const IN_DURATION = 260; // flight time of one incoming grain
const IN_MIN_DISTANCE = 20;
const LAST_ROW = GRID + 4;
const COLOR_EASE_MS = 350;

function pixelsFor(mode: ThemePreference, spec: SizeSpec, seed: number): Pixel[] {
  const { step, labelStep, zoneW, iconTop, labelTop } = spec;
  const dot = step * 0.8;
  const labelDot = labelStep * 0.8;
  const originX = (zoneW - step * GRID) / 2;
  const pixels: Pixel[] = [];
  let id = 0;
  // Seeded PRNG: stable across frames of one transition, fresh on every tap.
  const rand = (salt: number) => {
    const v = Math.sin((id + 1) * 12.9898 + salt * 78.233 + seed * 37.719) * 43758.5453;
    return v - Math.floor(v);
  };
  const push = (col: number, row: number, x: number, y: number, size: number, shade: number, label: boolean) => {
    id += 1;
    const depth = row / LAST_ROW; // 0 at the top, 1 at the bottom
    pixels.push({
      col,
      row,
      x,
      y,
      size,
      shade,
      label,
      outDelay: rand(1) * OUT_RANDOM_DELAY + (1 - depth) * OUT_BOTTOM_BIAS,
      outSpeed: 0.75 + rand(2) * 0.6,
      drift: (rand(3) - 0.5) * 3,
      inDelay: IN_START + rand(4) * IN_RANDOM_DELAY,
      inSpeed: 0.8 + rand(5) * 0.45,
      inLift: rand(6) * 8,
    });
  };
  glyphs[mode].forEach((line, row) => {
    line.forEach((shade, col) => {
      if (shade <= 0.02) return;
      push(col, row, originX + col * step, iconTop + row * step, dot, shade, false);
    });
  });
  const font = labelFont[mode];
  const cols = font[0].length;
  const labelX = (zoneW - cols * labelStep) / 2;
  font.forEach((line, row) => {
    [...line].forEach((cell, col) => {
      if (cell !== '#') return;
      push(col, GRID + row, labelX + col * labelStep + labelStep * 0.1, labelTop + row * labelStep, labelDot, LABEL_SHADE, true);
    });
  });
  return pixels;
}

const easeOutCubic = (p: number) => 1 - Math.pow(1 - p, 3);
const easeOutQuad = (p: number) => 1 - (1 - p) * (1 - p);
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

const mix = (a: RGB, b: RGB, t: number): RGB => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

function PixelSandCanvas({
  mode,
  resolvedTheme,
  darkSurface,
  size,
}: {
  mode: ThemePreference;
  resolvedTheme: ResolvedTheme;
  darkSurface: boolean;
  size: ToggleSize;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const lastMode = useRef<ThemePreference | null>(null);
  const colorRef = useRef<RGB | null>(null);
  const seedRef = useRef(1);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const spec = sizes[size];
    const { zoneW, zoneH } = spec;
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    canvas.width = Math.round(zoneW * dpr);
    canvas.height = Math.round(zoneH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const lightInk = darkSurface || resolvedTheme === 'dark';
    const targetColor: RGB = lightInk ? [255, 255, 255] : [21, 19, 14];
    // Glow only for white pixels on a dark theme; the sun stays matte.
    const glow = lightInk && mode !== 'light';
    const startColor = colorRef.current ?? targetColor;

    const snap = (v: number) => Math.round(v * dpr) / dpr;
    const drawPixel = (p: Pixel, x: number, y: number, alpha: number, still: boolean) => {
      const a = p.shade * alpha;
      if (a <= 0.01) return;
      ctx.globalAlpha = Math.min(a, 1);
      ctx.fillRect(still ? snap(x) : x, still ? snap(y) : y, p.size, p.size);
    };
    const applyColor = (c: RGB) => {
      const css = `rgb(${Math.round(c[0])}, ${Math.round(c[1])}, ${Math.round(c[2])})`;
      ctx.fillStyle = css;
      ctx.shadowColor = glow ? css : 'transparent';
      ctx.shadowBlur = glow ? 2.5 : 0;
    };
    const drawFrame = (
      outgoing: Pixel[] | null,
      incoming: Pixel[],
      elapsed: number,
      colorT: number,
    ) => {
      ctx.clearRect(0, 0, zoneW, zoneH);
      applyColor(mix(startColor, targetColor, colorT));

      if (outgoing) {
        // Phase 1: old pixels (icon + label) let go bottom-first, fall like sand and switch off.
        for (const p of outgoing) {
          const t = (elapsed - p.outDelay) / OUT_DURATION;
          if (t < 0) {
            drawPixel(p, p.x, p.y, 1, true);
            continue;
          }
          if (t >= 1) continue;
          const seconds = (t * OUT_DURATION) / 1000;
          const y = p.y + 0.5 * OUT_GRAVITY * p.outSpeed * seconds * seconds * 1.6;
          if (y > zoneH) continue;
          drawPixel(p, p.x + p.drift * t, y, 1 - easeOutQuad(t) * 0.35 - t * t * 0.65, false);
        }

        // Phase 2: new pixels drop in from the top edge of the drop zone and settle with ease-out.
        for (const p of incoming) {
          const t = (elapsed - p.inDelay) / (IN_DURATION / p.inSpeed);
          if (t < 0) continue;
          if (t >= 1) {
            drawPixel(p, p.x, p.y, 1, true);
            continue;
          }
          const distance = Math.max(IN_MIN_DISTANCE, p.y + p.size + 2) + p.inLift;
          const y = p.y - distance * (1 - easeOutCubic(t));
          drawPixel(p, p.x, y, easeOutQuad(clamp01(t / 0.45)), false);
        }
      } else {
        for (const p of incoming) drawPixel(p, p.x, p.y, 1, true);
      }
      ctx.globalAlpha = 1;
      ctx.shadowBlur = 0;
    };

    seedRef.current = (seedRef.current * 9301 + 49297 + Math.floor(Math.random() * 1000)) % 233280;
    const seed = seedRef.current;
    const incoming = pixelsFor(mode, spec, seed);
    const reduceMotion = window.matchMedia
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false;
    const previousMode = lastMode.current;
    lastMode.current = mode;
    const animating = previousMode !== null && previousMode !== mode && !reduceMotion;

    let frame = 0;
    if (!animating) {
      // Still ease the ink color if the theme changed underneath (e.g. system theme flip).
      const start = performance.now();
      const tick = (now: number) => {
        const t = clamp01((now - start) / COLOR_EASE_MS);
        const c = mix(startColor, targetColor, easeOutCubic(t));
        colorRef.current = c;
        drawFrame(null, incoming, 0, easeOutCubic(t));
        if (t < 1) frame = requestAnimationFrame(tick);
      };
      if (previousMode === null || reduceMotion) {
        colorRef.current = targetColor;
        drawFrame(null, incoming, 0, 1);
      } else {
        tick(start);
      }
      return () => cancelAnimationFrame(frame);
    }

    const outgoing = pixelsFor(previousMode, spec, seed + 17);
    let startTime = 0;
    const animate = (time: number) => {
      if (!startTime) startTime = time;
      const elapsed = time - startTime;
      const colorT = easeOutCubic(clamp01(elapsed / COLOR_EASE_MS));
      colorRef.current = mix(startColor, targetColor, colorT);
      if (elapsed >= TOTAL_MS) {
        drawFrame(null, incoming, 0, colorT);
        if (colorT < 1) frame = requestAnimationFrame(animate);
        else colorRef.current = targetColor;
        return;
      }
      drawFrame(outgoing, incoming, elapsed, colorT);
      frame = requestAnimationFrame(animate);
    };
    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, [mode, resolvedTheme, darkSurface, size]);

  const { zoneW, zoneH } = sizes[size];
  return (
    <canvas
      ref={canvasRef}
      className="theme-mode-toggle__glyph"
      style={{ width: zoneW, height: zoneH }}
      aria-hidden="true"
    />
  );
}

export function ThemeModeToggle({
  value,
  onChange,
  defaultValue = 'system',
  resolvedTheme,
  onThemeChange,
  surface = 'default',
  size = 'default',
  className,
}: ThemeModeToggleProps) {
  const [uncontrolledValue, setUncontrolledValue] = useState(defaultValue);
  const [systemResolved, setSystemResolved] = useState<ResolvedTheme>('light');
  const selected = value ?? uncontrolledValue;
  const activeIndex = modes.indexOf(selected);
  const next = modes[(activeIndex + 1) % modes.length];

  useEffect(() => {
    const media = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!media) return;
    const update = () => setSystemResolved(media.matches ? 'dark' : 'light');
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  const resolve = useCallback((theme: ThemePreference) =>
    theme === 'system' ? (resolvedTheme ?? systemResolved) : theme, [resolvedTheme, systemResolved]);

  const activate = () => {
    if (value === undefined) setUncontrolledValue(next);
    onChange?.(next);
    onThemeChange?.({
      theme: next,
      resolvedTheme: next === 'system' ? systemResolved : next,
    });
  };

  return (
    <div className={cn('theme-mode-toggle', surface === 'sidebar' && 'theme-mode-toggle--sidebar', className)}>
      <button
        type="button"
        className="theme-mode-toggle__button"
        data-mode={selected}
        aria-label={`Current theme: ${selected}. Switch to ${next}.`}
        title={`Current theme: ${selected}. Switch to ${next}.`}
        onClick={activate}
      >
        <PixelSandCanvas
          mode={selected}
          resolvedTheme={resolve(selected)}
          darkSurface={surface === 'sidebar'}
          size={size}
        />
        <span className="theme-mode-toggle__sr-label">{modeLabels[selected]}</span>
      </button>
    </div>
  );
}
