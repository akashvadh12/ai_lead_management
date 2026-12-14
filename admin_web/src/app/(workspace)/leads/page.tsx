import type { Metadata } from 'next';
import { Suspense } from 'react';

import { RequirePermission } from '@/components/auth/RequirePermission';
import { LeadsPage } from '@/features/leads/LeadsPage';

export const metadata: Metadata = {
  title: 'Leads',
};

export default function LeadsRoute() {
  return (
    <RequirePermission permission="leads.view" title="Leads access restricted">
      <Suspense fallback={<div className="p-6 text-sm text-[var(--text-muted)]">Loading leads…</div>}>
        <LeadsPage />
      </Suspense>
    </RequirePermission>
  );
}
