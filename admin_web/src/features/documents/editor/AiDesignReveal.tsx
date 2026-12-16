'use client';

import { DesignCursor } from 'react-design-cursor';
import { useEffect, useRef } from 'react';

import { prefersReducedMotion } from '@/lib/ui/prefers-reduced-motion';

/**
 * One-shot AI "designing" reveal over tagged canvas nodes (`[data-ai-reveal]`).
 * When inactive or reduced-motion, children render normally and onComplete fires.
 */
export function AiDesignReveal({
  active,
  onComplete,
  children,
}: {
  active: boolean;
  onComplete: () => void;
  children: React.ReactNode;
}) {
  const completed = useRef(false);
  const finish = () => {
    if (completed.current) return;
    completed.current = true;
    onComplete();
  };

  useEffect(() => {
    completed.current = false;
  }, [active]);

  useEffect(() => {
    if (!active) return;
    if (prefersReducedMotion()) {
      finish();
      return;
    }
    // Safety: if DesignCursor never fires (no matching nodes), unblock after a wait.
    const t = window.setTimeout(finish, 12_000);
    return () => window.clearTimeout(t);
    // finish is stable enough for this mount cycle; intentional omit from deps
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one-shot per active cycle
  }, [active]);

  if (!active || prefersReducedMotion()) {
    return <>{children}</>;
  }

  return (
    <DesignCursor
      variant="gradient"
      color="#2563eb"
      label="AI"
      loop={false}
      replay={false}
      speed={1.35}
      startDelay={120}
      trigger="mount"
      selector="[data-ai-reveal]"
      maxSteps={14}
      box={{ showName: true, showSize: false }}
      onComplete={finish}
      className="relative"
    >
      {children}
    </DesignCursor>
  );
}
