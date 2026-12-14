import { redirect } from 'next/navigation';

export default function LegacySuperadminOrganizationsPage() {
  redirect('/admin/organizations');
}
