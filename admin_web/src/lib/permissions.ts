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
  'documents.view',
  'documents.edit',
  'documents.export',
] as const;

export type AppPermission = (typeof ALL_PERMISSIONS)[number];

export interface PermissionMeta {
  key: AppPermission;
  group: string;
  label: string;
}

export const PERMISSION_CATALOGUE: readonly PermissionMeta[] = [
  { key: 'organization.manage', group: 'Organization', label: 'Edit organization profile and settings' },
  { key: 'activity.view', group: 'Organization', label: 'View activity history' },
  { key: 'members.view', group: 'Team', label: 'View team members' },
  { key: 'members.invite', group: 'Team', label: 'Invite members' },
  { key: 'members.manage', group: 'Team', label: 'Change roles, activate, deactivate and remove members' },
  { key: 'roles.manage', group: 'Team', label: 'Configure role permissions' },
  { key: 'leads.view', group: 'Leads', label: 'View leads' },
  { key: 'leads.create', group: 'Leads', label: 'Create leads' },
  { key: 'leads.update', group: 'Leads', label: 'Edit leads' },
  { key: 'leads.assign', group: 'Leads', label: 'Assign leads to members' },
  { key: 'leads.archive', group: 'Leads', label: 'Archive and restore leads' },
  { key: 'leads.delete', group: 'Leads', label: 'Permanently delete leads' },
  { key: 'leads.notes', group: 'Leads', label: 'Add internal notes to leads' },
  { key: 'projects.view', group: 'Projects', label: 'View all projects (otherwise only assigned projects)' },
  { key: 'projects.create', group: 'Projects', label: 'Create projects' },
  { key: 'projects.update', group: 'Projects', label: 'Edit projects' },
  { key: 'projects.manage', group: 'Projects', label: 'Manage project team assignments' },
  { key: 'projects.delete', group: 'Projects', label: 'Permanently delete projects' },
  { key: 'projects.share', group: 'Projects', label: 'Share projects with clients' },
  { key: 'meetings.record', group: 'Meetings', label: 'Record & transcribe meetings' },
  { key: 'meetings.view', group: 'Meetings', label: 'View meetings' },
  { key: 'recordings.download', group: 'Meetings', label: 'Download recordings' },
  { key: 'requirements.create', group: 'Requirements', label: 'Create requirements' },
  { key: 'requirements.update', group: 'Requirements', label: 'Update requirements' },
  { key: 'documents.view', group: 'Documents', label: 'View editable PDF documents' },
  { key: 'documents.edit', group: 'Documents', label: 'Create and edit PDF documents (client and team versions)' },
  { key: 'documents.export', group: 'Documents', label: 'Print and export PDF documents' },
];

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

export const DEFAULT_ROLE_PERMISSIONS: Record<OrgRoleKey, readonly AppPermission[]> = {
  owner: ALL_PERMISSIONS,
  admin: ALL_PERMISSIONS,
  manager: [
    'members.view', 'members.invite', 'activity.view',
    'leads.view', 'leads.create', 'leads.update', 'leads.assign', 'leads.archive', 'leads.delete', 'leads.notes',
    'projects.view', 'projects.create', 'projects.update', 'projects.manage', 'projects.delete', 'projects.share',
    'meetings.record', 'meetings.view', 'recordings.download', 'requirements.create', 'requirements.update',
    'documents.view', 'documents.edit', 'documents.export',
  ],
  sales: [
    'members.view', 'activity.view',
    'leads.view', 'leads.create', 'leads.update', 'leads.notes',
    'projects.view', 'projects.create', 'projects.update',
    'meetings.record', 'meetings.view', 'requirements.create',
    'documents.view', 'documents.edit', 'documents.export',
  ],
  developer: ['members.view', 'meetings.view', 'requirements.update', 'documents.view', 'documents.export'],
  tester: ['members.view', 'meetings.view', 'requirements.update', 'documents.view', 'documents.export'],
  designer: ['members.view', 'meetings.view', 'requirements.update', 'documents.view', 'documents.edit', 'documents.export'],
  viewer: ['members.view', 'leads.view', 'projects.view', 'meetings.view', 'documents.view'],
};

export function hasPermission(
  permissions: readonly string[] | undefined,
  permission: AppPermission,
): boolean {
  if (!permissions || permissions.length === 0) return false;
  return permissions.includes('*') || permissions.includes(permission);
}
