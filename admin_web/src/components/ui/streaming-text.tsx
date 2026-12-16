'use client';

import { useEffect, useState } from 'react';

import { prefersReducedMotion } from '@/lib/ui/prefers-reduced-motion';

/** Reveals the assistant's actual response progressively; it does not use demo content. */
export default function StreamingText({ text }: { text: string }) {
  const reduce = prefersReducedMotion();
  const words = text.split(/(\s+)/).filter(Boolean);
  const [visibleWords, setVisibleWords] = useState(reduce ? words.length : 0);

  useEffect(() => {
    if (reduce) {
      setVisibleWords(words.length);
      return;
    }
    setVisibleWords(0);
    let count = 0;
    const timer = window.setInterval(() => {
      count += 2;
      setVisibleWords(Math.min(count, words.length));
      if (count >= words.length) window.clearInterval(timer);
    }, 18);
    return () => window.clearInterval(timer);
  }, [text, words.length, reduce]);

  const done = visibleWords >= words.length;
  return (
    <span aria-label={text}>
      {words.slice(0, visibleWords).join('')}
      {!done && (
        <span
          aria-hidden
          className="ml-0.5 inline-block h-[1em] w-[2px] translate-y-[0.1em] rounded-sm bg-[#2563eb] align-baseline shadow-[0_0_8px_2px_rgba(37,99,235,0.55)] animate-pulse"
        />
      )}
    </span>
  );
}
