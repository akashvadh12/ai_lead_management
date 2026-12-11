'use client';

import { useEffect, useState } from 'react';

function fmt(ms: number) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Live "m:ss" countdown to an ISO time (0:00 once it is due). */
export function Countdown({ at }: { at?: string | null }) {
  const target = at ? Date.parse(at) : NaN;
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!Number.isFinite(target)) return;
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [target]);
  if (!Number.isFinite(target)) return <>soon</>;
  return <>{fmt(target - now)}</>;
}

export const QUEUE_AMBER_CHIP = 'bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300';
export const QUEUE_BANNER_TEXT = 'AI limit reached — parts are queued and will continue automatically';
