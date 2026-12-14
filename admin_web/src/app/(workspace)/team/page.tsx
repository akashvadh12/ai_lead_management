import type { Metadata } from 'next';

import { RequirePermission } from '@/components/auth/RequirePermission';
import { TeamPage } from '@/features/team/TeamPage';

export const metadata: Metadata = {
  title: 'Team',
};

export default function TeamRoute() {
  return (
    <RequirePermission permission="members.view" title="Team directory restricted">
      <TeamPage />
    </RequirePermission>
  );
}
