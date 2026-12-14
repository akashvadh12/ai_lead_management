import type { Metadata } from 'next';

import { RequirePermission } from '@/components/auth/RequirePermission';
import { ActivityPage } from '@/features/activity/ActivityPage';

export const metadata: Metadata = {
  title: 'Activity Log',
};

export default function ActivityRoute() {
  return (
    <RequirePermission permission="activity.view" title="Activity log restricted">
      <ActivityPage />
    </RequirePermission>
  );
}
