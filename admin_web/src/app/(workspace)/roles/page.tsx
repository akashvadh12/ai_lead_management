import type { Metadata } from 'next';

import { RequirePermission } from '@/components/auth/RequirePermission';
import { RolePermissionsPage } from '@/features/team/RolePermissionsPage';

export const metadata: Metadata = {
  title: 'Role Permissions',
};

export default function RolesRoute() {
  return (
    <RequirePermission permission="roles.manage" title="Role management restricted">
      <RolePermissionsPage />
    </RequirePermission>
  );
}
