'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { auth } from '@/app/firebase';
import { apiGet, apiPatch } from '@/lib/api/client';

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

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!mq) return;
    setSystemTheme(mq.matches ? 'dark' : 'light');
    const onChange = () => setSystemTheme(mq.matches ? 'dark' : 'light');
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const resolved: 'light' | 'dark' = preference === 'system' ? systemTheme : preference;

  useEffect(() => {
    document.documentElement.classList.toggle('dark', resolved === 'dark');
  }, [resolved]);

  const syncFromSql = useCallback(async () => {
    if (!auth.currentUser) {
      setPreferenceState('system');
      return;
    }
    try {
      const me = await apiGet<{ profile?: { themeMode?: string } | null }>('/me');
      const mode = me.profile?.themeMode;
      if (mode === 'light' || mode === 'dark' || mode === 'system') {
        setPreferenceState(mode);
      }
    } catch {
      // ignore offline or unauthenticated sync attempt
    }
  }, []);

  const setPreference = useCallback((pref: ThemePreference) => {
    setPreferenceState(pref);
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
