import { redirect } from 'next/navigation';

export default function LegacySuperadminRecordingsPage() {
  redirect('/admin/recordings');
}
