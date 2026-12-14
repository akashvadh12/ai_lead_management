'use client';

import { Suspense } from 'react';

import { PlatformUsersPage } from '@/features/superadmin/PlatformUsersPage';
import { TableSkeleton } from '@/features/superadmin/SuperadminShared';

export default function AdminUsersRoute() {
  return (
    <Suspense fallback={<TableSkeleton rows={6} cols={5} />}>
      <PlatformUsersPage />
    </Suspense>
  );
}
