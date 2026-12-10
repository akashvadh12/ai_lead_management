import type { Metadata } from 'next';

import { OrganizationsDirectoryPage } from '@/features/superadmin/OrganizationsDirectoryPage';

export const metadata: Metadata = {
  title: 'Organizations',
};

export default function SuperadminOrganizationsRoute() {
  return <OrganizationsDirectoryPage />;
}
