'use client';

import { Suspense } from 'react';

import { PlatformActivityPage } from '@/features/superadmin/PlatformActivityPage';
import { TableSkeleton } from '@/features/superadmin/SuperadminShared';

export default function AdminActivityRoute() {
  return (
    <Suspense fallback={<TableSkeleton rows={6} cols={5} />}>
      <PlatformActivityPage />
    </Suspense>
  );
}
