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
  className?: string;
};

const modes: ThemePreference[] = ['dark', 'system', 'light'];

const matrices: Record<ThemePreference, string[]> = {
  dark: [
    '.......#.',
    '....#....',
    '...#####.',
    '..######.',
    '.#######.',
    '.#####...',
    '..####...',
    '...##....',
    '.........',
  ],
  system: [
    '.........',
    '.#######.',
    '.#.....#.',
    '.#.....#.',
    '.#.....#.',
    '.#######.',
    '...###...',
    '..#####..',
    '.........',
  ],
  light: [
    '....#....',
    '...#.#...',
    '..#####..',
    '.##...##.',
    '.##...##.',
    '..#####..',
    '...#.#...',
    '....#....',
    '.........',
  ],
};

type Particle = { x: number; y: number; vx: number; vy: number; tx: number; ty: number };

function pointsFor(mode: ThemePreference) {
  const points: Array<{ x: number; y: number }> = [];
  matrices[mode].forEach((row, y) => {
    [...row].forEach((cell, x) => {
      if (cell === '#') points.push({ x: (x + 0.5) / 9, y: (y + 0.5) / 9 });
    });
  });
  return points;
}

function PixelParticleCanvas({
  mode,
  resolvedTheme,
  darkSurface,
}: {
  mode: ThemePreference;
  resolvedTheme: ResolvedTheme;
  darkSurface: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const particlesRef = useRef<Particle[]>([]);
  const lastMode = useRef<ThemePreference | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const bounds = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    canvas.width = Math.round(bounds.width * dpr);
    canvas.height = Math.round(bounds.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const width = bounds.width;
    const height = bounds.height;
    const inset = 3;
    const targets = pointsFor(mode);
    const previous = particlesRef.current;
    const reduceMotion = window.matchMedia
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false;
    const shouldAnimate = lastMode.current !== null && lastMode.current !== mode && !reduceMotion;
    lastMode.current = mode;
    const particles: Particle[] = targets.map((target, index) => {
      const source = previous[index % Math.max(previous.length, 1)];
      const angle = Math.random() * Math.PI * 2;
      const spread = 0.2 + Math.random() * 0.38;
      const start = !shouldAnimate || !source
        ? { x: target.x, y: target.y }
        : { x: source.x + Math.cos(angle) * spread, y: source.y + Math.sin(angle) * spread };
      return {
        x: start.x,
        y: start.y,
        vx: shouldAnimate ? (Math.random() - 0.5) * 0.045 : 0,
        vy: shouldAnimate ? (Math.random() - 0.5) * 0.045 : 0,
        tx: target.x,
        ty: target.y,
      };
    });
    particlesRef.current = particles;

    const color = darkSurface || resolvedTheme === 'dark' ? '#f5f3ef' : '#3f3a31';
    const draw = (motion = 0) => {
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = color;
      ctx.strokeStyle = color;
      ctx.shadowColor = color;
      ctx.shadowBlur = 1.2 + motion * 7;
      ctx.lineWidth = 1.2;
      if (motion > 0.03) {
        ctx.globalAlpha = motion * 0.3;
        for (const particle of particlesRef.current) {
          const x = inset + particle.x * (width - inset * 2);
          const y = inset + particle.y * (height - inset * 2);
          ctx.beginPath();
          ctx.moveTo(x - particle.vx * width * 25, y - particle.vy * height * 25);
          ctx.lineTo(x, y);
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
      for (const particle of particlesRef.current) {
        const x = inset + particle.x * (width - inset * 2);
        const y = inset + particle.y * (height - inset * 2);
        ctx.fillRect(x - 1, y - 1, 2, 2);
      }
      ctx.shadowBlur = 0;
    };

    let startTime = 0;
    let frame = 0;
    const animate = (time: number) => {
      if (!startTime) startTime = time;
      const elapsed = time - startTime;
      if (elapsed >= 780) {
        for (const particle of particlesRef.current) {
          particle.x = particle.tx;
          particle.y = particle.ty;
          particle.vx = 0;
          particle.vy = 0;
        }
        canvas.classList.remove('is-morphing');
        draw();
        return;
      }
      const energy = 1 - elapsed / 780;
      for (const particle of particlesRef.current) {
        const jitter = 0.0022 * energy;
        particle.vx = (particle.vx + (particle.tx - particle.x) * 0.12 + (Math.random() - 0.5) * jitter) * 0.77;
        particle.vy = (particle.vy + (particle.ty - particle.y) * 0.12 + (Math.random() - 0.5) * jitter) * 0.77;
        particle.x += particle.vx;
        particle.y += particle.vy;
      }
      draw(energy);
      frame = requestAnimationFrame(animate);
    };

    if (shouldAnimate && previous.length > 0) {
      canvas.classList.add('is-morphing');
      frame = requestAnimationFrame(animate);
    } else {
      canvas.classList.remove('is-morphing');
      draw();
    }
    return () => {
      cancelAnimationFrame(frame);
      canvas.classList.remove('is-morphing');
    };
  }, [mode, resolvedTheme, darkSurface]);

  return <canvas ref={canvasRef} className="theme-mode-toggle__glyph" aria-hidden="true" />;
}

export function ThemeModeToggle({
  value,
  onChange,
  defaultValue = 'system',
  resolvedTheme,
  onThemeChange,
  surface = 'default',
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
        <PixelParticleCanvas
          mode={selected}
          resolvedTheme={resolve(selected)}
          darkSurface={surface === 'sidebar'}
        />
      </button>
    </div>
  );
}
