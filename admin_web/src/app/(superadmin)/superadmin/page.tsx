import type { Metadata } from 'next';

import { SuperadminDashboardPage } from '@/features/superadmin/SuperadminDashboardPage';

export const metadata: Metadata = {
  title: 'Platform Overview',
};

export default function SuperadminHomeRoute() {
  return <SuperadminDashboardPage />;
}
