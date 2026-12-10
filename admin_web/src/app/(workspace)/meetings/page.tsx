import type { Metadata } from 'next';
import { Suspense } from 'react';

import { RequirePermission } from '@/components/auth/RequirePermission';
import { MeetingsPage } from '@/features/meetings/MeetingsPage';

export const metadata: Metadata = {
  title: 'Sessions',
};

export default function MeetingsRoute() {
  return (
    <RequirePermission permission="meetings.view" title="Sessions access restricted">
      <Suspense fallback={<div className="p-6 text-sm text-[var(--text-muted)]">Loading sessions…</div>}>
        <MeetingsPage />
      </Suspense>
    </RequirePermission>
  );
}
