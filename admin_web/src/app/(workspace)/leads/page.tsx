import { Suspense } from 'react';

import { LeadsPage } from '@/features/leads/LeadsPage';

export default function LeadsRoute() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-[var(--text-muted)]">Loading leads…</div>}>
      <LeadsPage />
    </Suspense>
  );
}
