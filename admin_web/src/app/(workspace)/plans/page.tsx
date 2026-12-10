import { Suspense } from 'react';

import { PlansPage } from '@/features/briefly/PlansPage';

export default function PlansRoute() {
  return (
    <Suspense>
      <PlansPage />
    </Suspense>
  );
}
