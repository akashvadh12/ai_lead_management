import { redirect } from 'next/navigation';

export default function LegacySuperadminUsersPage() {
  redirect('/admin/users');
}
