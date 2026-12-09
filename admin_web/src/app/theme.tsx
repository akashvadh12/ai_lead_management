import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { auth, dataConnect } from '@/app/firebase';
import { getMyProfile, updateMyPreferences } from '@/dataconnect-generated';

export type ThemePreference = 'light' | 'dark' | 'system';

interface ThemeContextValue {
  preference: ThemePreference;
  resolved: 'light' | 'dark';
  setPreference: (pref: ThemePreference) => void;
  syncFromSql: () => Promise<void>;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function resolveSystem(): 'light' | 'dark' {
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [preference, setPreferenceState] = useState<ThemePreference>('system');
  const [systemTheme, setSystemTheme] = useState<'light' | 'dark'>(resolveSystem);

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!mq) return;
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
      const res = await getMyProfile(dataConnect);
      const mode = res.data.userProfile?.themeMode;
      if (mode === 'light' || mode === 'dark' || mode === 'system') {
        setPreferenceState(mode);
      }
    } catch {}
  }, []);

  const setPreference = useCallback((pref: ThemePreference) => {
    setPreferenceState(pref);
    if (auth.currentUser) {
      void updateMyPreferences(dataConnect, { themeMode: pref }).catch(() => {});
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
