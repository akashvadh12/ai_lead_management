import type { Metadata } from 'next';

import { PlatformUsersPage } from '@/features/superadmin/PlatformUsersPage';

export const metadata: Metadata = {
  title: 'Platform People',
};

export default function SuperadminUsersRoute() {
  return <PlatformUsersPage />;
}
