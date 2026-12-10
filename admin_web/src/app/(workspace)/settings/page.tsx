import type { Metadata } from 'next';

import { RequirePermission } from '@/components/auth/RequirePermission';
import { OrganizationSettingsPage } from '@/features/organizations/OrganizationSettingsPage';

export const metadata: Metadata = {
  title: 'Organization Settings',
};

export default function SettingsRoute() {
  return (
    <RequirePermission permission="organization.manage" title="Organization settings restricted">
      <OrganizationSettingsPage />
    </RequirePermission>
  );
}
