'use client';

import { Suspense } from 'react';

import { OrganizationsDirectoryPage } from '@/features/superadmin/OrganizationsDirectoryPage';
import { TableSkeleton } from '@/features/superadmin/SuperadminShared';

export default function AdminOrganizationsRoute() {
  return (
    <Suspense fallback={<TableSkeleton rows={6} cols={6} />}>
      <OrganizationsDirectoryPage />
    </Suspense>
  );
}
