import type { Metadata } from 'next';
import { Suspense } from 'react';

import { PlansPage } from '@/features/briefly/PlansPage';

export const metadata: Metadata = {
  title: 'Plans & Inbox',
};

export default function PlansRoute() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-[var(--text-muted)]">Loading plans…</div>}>
      <PlansPage />
    </Suspense>
  );
}
