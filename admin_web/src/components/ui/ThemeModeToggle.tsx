'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import type { ThemePreference } from '@/app/theme';
import { cn } from '@/lib/utils';

type ResolvedTheme = 'light' | 'dark';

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

/** 16x16 sharp dot-matrix glyphs. Only "#" pixels are ever drawn. */
const matrices: Record<ThemePreference, string[]> = {
  dark: [
    '................',
    '................',
    '....#####.......',
    '...#######...#..',
    '..#####.....###.',
    '..####.......#..',
    '.#####..........',
    '.#####..........',
    '.#####.......#..',
    '.#####..........',
    '..#####.........',
    '..#######...#...',
    '...#########....',
    '....#######.....',
    '................',
    '................',
  ],
  system: [
    '................',
    '................',
    '.##############.',
    '.#............#.',
    '.#............#.',
    '.#............#.',
    '.#............#.',
    '.#............#.',
    '.#............#.',
    '.#............#.',
    '.##############.',
    '.......##.......',
    '.......##.......',
    '....########....',
    '................',
    '................',
  ],
  light: [
    '.......##.......',
    '.......##.......',
    '..#....##....#..',
    '...#........#...',
    '.....######.....',
    '.....######.....',
    '....########....',
    '##..########..##',
    '##..########..##',
    '....########....',
    '.....######.....',
    '.....######.....',
    '...#........#...',
    '..#....##....#..',
    '.......##.......',
    '.......##.......',
  ],
};

const GRID = 16;

type ToggleSize = 'default' | 'compact';

/** step = pitch of one dot (dot + gap). Gap is ~1/4 of the dot. */
const sizes: Record<ToggleSize, { step: number; zoneW: number; zoneH: number }> = {
  default: { step: 2.125, zoneW: 44, zoneH: 48 }, // 34px icon in a 44x48 drop zone
  compact: { step: 1.75, zoneW: 36, zoneH: 40 }, // 28px icon in a 36x40 drop zone
};

type Pixel = { col: number; row: number; x: number; y: number; jitter: number; drift: number };

// Timings (ms)
const OUT_ROW_STAGGER = 13; // bottom rows leave first
const OUT_FADE = 300;
const OUT_GRAVITY = 1800; // px/s^2
const IN_BASE = 330; // landing time of the bottom row
const IN_ROW_STAGGER = 13; // upper rows land a bit later
const IN_GRAVITY = 2200;
const TOTAL_MS = 660;

function pixelsFor(mode: ThemePreference, step: number, zoneW: number, zoneH: number): Pixel[] {
  const originX = (zoneW - step * GRID) / 2;
  const originY = (zoneH - step * GRID) / 2;
  const pixels: Pixel[] = [];
  matrices[mode].forEach((line, row) => {
    [...line].forEach((cell, col) => {
      if (cell !== '#') return;
      pixels.push({
        col,
        row,
        x: originX + col * step,
        y: originY + row * step,
        jitter: Math.random(),
        drift: (Math.random() - 0.5) * 7,
      });
    });
  });
  return pixels;
}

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

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const { step, zoneW, zoneH } = sizes[size];
    const cell = step * 0.8;
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    canvas.width = Math.round(zoneW * dpr);
    canvas.height = Math.round(zoneH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const lightInk = darkSurface || resolvedTheme === 'dark';
    const color = lightInk ? '#ffffff' : '#15130e';
    // Glow only for white pixels on a dark theme; the sun stays matte.
    const glow = lightInk && mode !== 'light';

    const snap = (v: number) => Math.round(v * dpr) / dpr;
    const drawPixel = (x: number, y: number, alpha: number, still: boolean) => {
      if (alpha <= 0.01) return;
      ctx.globalAlpha = Math.min(alpha, 1);
      ctx.fillRect(still ? snap(x) : x, still ? snap(y) : y, cell, cell);
    };
    const begin = () => {
      ctx.clearRect(0, 0, zoneW, zoneH);
      ctx.fillStyle = color;
      ctx.shadowColor = glow ? 'rgba(255,255,255,0.65)' : 'transparent';
      ctx.shadowBlur = glow ? 3.5 : 0;
    };
    const end = () => {
      ctx.globalAlpha = 1;
      ctx.shadowBlur = 0;
    };

    const incoming = pixelsFor(mode, step, zoneW, zoneH);
    const drawStatic = () => {
      begin();
      for (const p of incoming) drawPixel(p.x, p.y, 1, true);
      end();
    };

    const reduceMotion = window.matchMedia
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false;
    const previousMode = lastMode.current;
    lastMode.current = mode;

    if (previousMode === null || previousMode === mode || reduceMotion) {
      drawStatic();
      return;
    }

    const outgoing = pixelsFor(previousMode, step, zoneW, zoneH);
    let frame = 0;
    let startTime = 0;

    const animate = (time: number) => {
      if (!startTime) startTime = time;
      const elapsed = time - startTime;
      if (elapsed >= TOTAL_MS) {
        drawStatic();
        return;
      }
      begin();

      // Phase 1: old pixels let go bottom-first, fall like sand and switch off.
      for (const p of outgoing) {
        const delay = (GRID - 1 - p.row) * OUT_ROW_STAGGER + p.jitter * 50;
        const t = (elapsed - delay) / 1000;
        if (t < 0) {
          drawPixel(p.x, p.y, 1, true);
          continue;
        }
        const y = p.y + 0.5 * OUT_GRAVITY * t * t;
        const x = p.x + p.drift * t;
        if (y > zoneH) continue;
        drawPixel(x, y, 1 - (t * 1000) / OUT_FADE, false);
      }

      // Phase 2: new pixels drop in from the top edge of the drop zone only.
      for (const p of incoming) {
        const fall = Math.sqrt((2 * (p.y + cell + 2)) / IN_GRAVITY) * 1000;
        const land = IN_BASE + p.row * IN_ROW_STAGGER + p.jitter * 45;
        const t = elapsed - (land - fall);
        if (t < 0) continue;
        if (t >= fall) {
          drawPixel(p.x, p.y, 1, true);
          continue;
        }
        // Constant gravity from just above the top edge down to the target row.
        const seconds = t / 1000;
        const startY = -(cell + 2);
        const y = startY + 0.5 * IN_GRAVITY * seconds * seconds;
        drawPixel(p.x, y, Math.min(1, t / (fall * 0.4)), false);
      }

      end();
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
      </button>
    </div>
  );
}
