import type { Metadata } from 'next';

import { AiSettingsPage } from '@/features/ai/AiSettingsPage';

export const metadata: Metadata = {
  title: 'AI Settings',
};

export default function AiSettingsRoute() {
  return <AiSettingsPage />;
}
