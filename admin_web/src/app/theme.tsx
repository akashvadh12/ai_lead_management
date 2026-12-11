'use client';

import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { auth } from '@/app/firebase';
import { apiPatch } from '@/lib/api/client';
import { getMeCached } from '@/lib/api/meCache';

export type ThemePreference = 'light' | 'dark' | 'system';

interface ThemeContextValue {
  preference: ThemePreference;
  resolved: 'light' | 'dark';
  setPreference: (pref: ThemePreference) => void;
  syncFromSql: () => Promise<void>;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [preference, setPreferenceState] = useState<ThemePreference>('system');
  const [systemTheme, setSystemTheme] = useState<'light' | 'dark'>('light');
  const [hydrated, setHydrated] = useState(false);
  const previousResolved = useRef<'light' | 'dark' | null>(null);
  const transitionTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem('briefly_theme');
      if (saved === 'light' || saved === 'dark' || saved === 'system') {
        setPreferenceState(saved);
      }
    } catch {
      // ignore
    }
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (mq) {
      setSystemTheme(mq.matches ? 'dark' : 'light');
      const onChange = () => setSystemTheme(mq.matches ? 'dark' : 'light');
      mq.addEventListener('change', onChange);
      setHydrated(true);
      return () => mq.removeEventListener('change', onChange);
    }
    setHydrated(true);
  }, []);

  const resolved: 'light' | 'dark' = preference === 'system' ? systemTheme : preference;

  useLayoutEffect(() => {
    if (!hydrated) return;
    if (previousResolved.current && previousResolved.current !== resolved) {
      const root = document.documentElement;
      root.classList.add('theme-transitioning');
      if (transitionTimeout.current) clearTimeout(transitionTimeout.current);
      transitionTimeout.current = setTimeout(() => {
        root.classList.remove('theme-transitioning');
      }, 460);
    }
    document.documentElement.classList.toggle('dark', resolved === 'dark');
    previousResolved.current = resolved;
  }, [resolved, hydrated]);

  useEffect(() => () => {
    if (transitionTimeout.current) clearTimeout(transitionTimeout.current);
    document.documentElement.classList.remove('theme-transitioning');
  }, []);

  const syncFromSql = useCallback(async () => {
    if (!auth.currentUser) {
      setPreferenceState('system');
      return;
    }
    try {
      const me = await getMeCached();
      const mode = me.profile?.themeMode;
      if (mode === 'light' || mode === 'dark' || mode === 'system') {
        setPreferenceState(mode);
        try {
          window.localStorage.setItem('briefly_theme', mode);
        } catch {
          // ignore
        }
      }
    } catch {
      // ignore offline or unauthenticated sync attempt
    }
  }, []);

  const setPreference = useCallback((pref: ThemePreference) => {
    setPreferenceState(pref);
    try {
      window.localStorage.setItem('briefly_theme', pref);
    } catch {
      // ignore
    }
    if (auth.currentUser) {
      void apiPatch('/me/preferences', { themeMode: pref }).catch(() => {});
    }
  }, []);

  const value = useMemo(
    () => ({ preference, resolved, setPreference, syncFromSql }),
    [preference, resolved, setPreference, syncFromSql],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside ThemeProvider');
  return ctx;
}
