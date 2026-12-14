import { redirect } from 'next/navigation';

export default function LegacySuperadminSettingsPage() {
  redirect('/admin/settings');
}
