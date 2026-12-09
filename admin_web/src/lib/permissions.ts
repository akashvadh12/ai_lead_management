export const ALL_PERMISSIONS = [
  'organization.manage',
  'members.view',
  'members.invite',
  'members.manage',
  'roles.manage',
  'activity.view',
  'leads.view',
  'leads.create',
  'leads.update',
  'leads.assign',
  'leads.archive',
  'leads.delete',
  'leads.notes',
  'projects.view',
  'projects.create',
  'projects.update',
  'projects.manage',
  'projects.delete',
  'projects.share',
  'meetings.record',
  'meetings.view',
  'recordings.download',
  'requirements.create',
  'requirements.update',
] as const;

export type AppPermission = (typeof ALL_PERMISSIONS)[number];

export type OrgRoleKey =
  | 'owner'
  | 'admin'
  | 'manager'
  | 'sales'
  | 'developer'
  | 'tester'
  | 'designer'
  | 'viewer';

export const ROLE_LABELS: Record<OrgRoleKey, string> = {
  owner: 'Organization Owner',
  admin: 'Admin',
  manager: 'Manager',
  sales: 'Sales',
  developer: 'Developer',
  tester: 'Tester / QA',
  designer: 'Designer',
  viewer: 'Viewer',
};

export const ROLE_RANKS: Record<OrgRoleKey, number> = {
  owner: 0,
  admin: 1,
  manager: 2,
  sales: 3,
  developer: 3,
  tester: 3,
  designer: 3,
  viewer: 4,
};

export function hasPermission(
  permissions: readonly string[] | undefined,
  permission: AppPermission,
): boolean {
  if (!permissions || permissions.length === 0) return false;
  return permissions.includes('*') || permissions.includes(permission);
}
