'use client';

import { Suspense } from 'react';

import { MobileVersionsPage } from '@/features/superadmin/MobileVersionsPage';
import { TableSkeleton } from '@/features/superadmin/SuperadminShared';

export default function AdminVersionsRoute() {
  return (
    <Suspense fallback={<TableSkeleton rows={6} cols={7} />}>
      <MobileVersionsPage />
    </Suspense>
  );
}
