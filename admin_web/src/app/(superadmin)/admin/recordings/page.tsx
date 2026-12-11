'use client';

import { Suspense } from 'react';

import { PlatformRecordingsPage } from '@/features/superadmin/PlatformRecordingsPage';
import { TableSkeleton } from '@/features/superadmin/SuperadminShared';

export default function AdminRecordingsRoute() {
  return (
    <Suspense fallback={<TableSkeleton rows={6} cols={6} />}>
      <PlatformRecordingsPage />
    </Suspense>
  );
}
