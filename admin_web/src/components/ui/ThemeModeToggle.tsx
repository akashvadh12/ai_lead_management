'use client';

import type { CSSProperties } from 'react';

import type { ThemePreference } from '@/app/theme';
import { cn } from '@/lib/utils';

const modes: Array<{ value: ThemePreference; label: string }> = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

const glyphs: Record<ThemePreference, string[]> = {
  system: [
    '..#####',
    '.#.....',
    '.#.....',
    '.#.....',
    '..####.',
    '....#..',
    '...###.',
  ],
  light: [
    '...#...',
    '.#.#.#.',
    '..###..',
    '.#####.',
    '..###..',
    '.#.#.#.',
    '...#...',
  ],
  dark: [
    '..####.',
    '.#####.',
    '#####..',
    '####...',
    '####...',
    '.###...',
    '..##...',
  ],
};

function PixelGlyph({ mode }: { mode: ThemePreference }) {
  const lit = glyphs[mode].join('');

  return (
    <span className="theme-pixel-glyph" aria-hidden="true">
      {Array.from({ length: 49 }, (_, index) => (
        <i
          key={index}
          className={cn('theme-pixel', lit[index] === '#' && 'theme-pixel--lit')}
          style={
            {
              '--pixel-index': index,
              '--pixel-dx': `${((index * 17) % 11) - 5}px`,
              '--pixel-dy': `${((index * 23) % 11) - 5}px`,
            } as CSSProperties
          }
        />
      ))}
    </span>
  );
}

function ThemeOrbit({ mode }: { mode: ThemePreference }) {
  return (
    <svg className="theme-orbit" viewBox="0 0 64 64" aria-hidden="true">
      <path className="theme-orbit__violet" d="M 48 7 A 25 25 0 0 0 7 48" />
      <path className="theme-orbit__gold" d="M 16 57 A 25 25 0 0 0 57 16" />
      <circle className="theme-orbit__spark" cx={mode === 'light' ? 57 : 7} cy={mode === 'light' ? 16 : 48} r="1.5" />
    </svg>
  );
}

export function ThemeModeToggle({
  value,
  onChange,
  className,
}: {
  value: ThemePreference;
  onChange: (value: ThemePreference) => void;
  className?: string;
}) {
  const activeMode = modes.find((mode) => mode.value === value) ?? modes[0];

  return (
    <div className={cn('theme-mode-toggle', className)}>
      <div className="theme-mode-toggle__track" role="radiogroup" aria-label="Color theme">
        <span className="theme-mode-toggle__thumb" data-active={activeMode.value} aria-hidden="true">
          <ThemeOrbit mode={activeMode.value} />
          <PixelGlyph key={activeMode.value} mode={activeMode.value} />
        </span>
        {modes.map(({ value: mode, label }) => (
          <button
            key={mode}
            type="button"
            role="radio"
            aria-checked={value === mode}
            aria-label={`${label} theme`}
            title={`${label} theme`}
            onClick={() => onChange(mode)}
            className="theme-mode-toggle__option"
          />
        ))}
      </div>
      <span className="theme-mode-toggle__label" aria-live="polite">{activeMode.label}</span>
    </div>
  );
}
