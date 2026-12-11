'use client';

import { useSyncExternalStore } from 'react';

/** Live `matchMedia` result (false on the server). */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      if (typeof window === 'undefined' || !window.matchMedia) return () => undefined;
      const mql = window.matchMedia(query);
      mql.addEventListener('change', onChange);
      return () => mql.removeEventListener('change', onChange);
    },
    () => (typeof window !== 'undefined' && !!window.matchMedia ? window.matchMedia(query).matches : false),
    () => false,
  );
}

/** Phones and portrait tablets: side panels become drawers and the page fits the width. */
export const COMPACT_QUERY = '(max-width: 1023px)';
/** Touch screens: bigger handles, tap-to-select, drag only what is selected. */
export const COARSE_QUERY = '(pointer: coarse)';
