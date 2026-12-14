'use client';

import { useEffect, useState } from 'react';

/** Reveals the assistant's actual response progressively; it does not use demo content. */
export default function StreamingText({ text }: { text: string }) {
  const [visibleWords, setVisibleWords] = useState(0);
  const words = text.split(/(\s+)/).filter(Boolean);
  useEffect(() => {
    setVisibleWords(0);
    let count = 0;
    const timer = window.setInterval(() => {
      count += 2;
      setVisibleWords(Math.min(count, words.length));
      if (count >= words.length) window.clearInterval(timer);
    }, 18);
    return () => window.clearInterval(timer);
  }, [text, words.length]);
  return <span aria-label={text}>{words.slice(0, visibleWords).join('')}</span>;
}
