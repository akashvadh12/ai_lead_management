import { Suspense } from 'react';

import { MeetingsPage } from '@/features/meetings/MeetingsPage';

export default function MeetingsRoute() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-[var(--text-muted)]">Loading meetings…</div>}>
      <MeetingsPage />
    </Suspense>
  );
}
