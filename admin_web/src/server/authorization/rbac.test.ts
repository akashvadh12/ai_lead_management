import test from 'node:test';
import assert from 'node:assert/strict';
import {
  assertHasPermission,
  canManageTargetRole,
  memberRowsToPermissions,
  resolveEffectivePermissions,
  roleRowsToOverrideMap,
  sanitizePermissions,
} from './rbac.ts';

test('inactive member receives empty permission list regardless of role', () => {
  const perms = resolveEffectivePermissions({
    role: 'admin',
    status: 'inactive',
    orgRoleOverrides: {},
  });
  assert.deepEqual(perms, []);
  assert.throws(() => assertHasPermission(perms, 'leads.view'), /Missing required permission/);
});

test('owner retains all permissions even with restrictive overrides', () => {
  const perms = resolveEffectivePermissions({
    role: 'owner',
    status: 'active',
    orgRoleOverrides: { owner: ['leads.view'] },
  });
  assert.equal(perms.includes('roles.manage'), true);
  assert.equal(perms.includes('organization.manage'), true);
});

test('org role overrides replace defaults and strip unknown keys', () => {
  const perms = resolveEffectivePermissions({
    role: 'developer',
    status: 'active',
    orgRoleOverrides: { developer: ['projects.view', 'invalid.perm', 'leads.view'] },
  });
  assert.deepEqual(perms, ['leads.view', 'projects.view']);
});

test('canManageTargetRole enforces strict authority and protects owner', () => {
  assert.equal(canManageTargetRole('owner', 'admin'), true);
  assert.equal(canManageTargetRole('admin', 'owner'), false);
  assert.equal(canManageTargetRole('admin', 'admin'), false);
  assert.equal(canManageTargetRole('admin', 'manager'), true);
  assert.equal(canManageTargetRole('developer', 'viewer'), true);
  assert.equal(canManageTargetRole('sales', 'developer'), false);
});

test('sanitizePermissions preserves canonical order', () => {
  assert.deepEqual(sanitizePermissions(['leads.view', 'organization.manage', 'leads.view']), [
    'organization.manage',
    'leads.view',
  ]);
});

test('roleRowsToOverrideMap groups allowed rows and preserves explicit empty override', () => {
  const overrides = roleRowsToOverrideMap([
    { role: 'developer', permission: 'projects.view', allowed: true },
    { role: 'developer', permission: 'leads.view', allowed: false },
    { role: 'viewer', permission: 'leads.view', allowed: false },
  ]);
  assert.deepEqual(overrides, {
    developer: ['projects.view'],
    viewer: [],
  });

  // Unoverridden role falls back to defaults; explicit empty override grants nothing
  const salesPerms = resolveEffectivePermissions({
    role: 'sales',
    status: 'active',
    orgRoleOverrides: overrides,
  });
  assert.equal(salesPerms.includes('leads.view'), true);

  const viewerPerms = resolveEffectivePermissions({
    role: 'viewer',
    status: 'active',
    orgRoleOverrides: overrides,
  });
  assert.deepEqual(viewerPerms, []);
});

test('memberRowsToPermissions returns only allowed valid permissions in canonical order', () => {
  const perms = memberRowsToPermissions([
    { permission: 'projects.view', allowed: true },
    { permission: 'leads.view', allowed: false },
    { permission: 'organization.manage', allowed: true },
    { permission: 'unknown.perm', allowed: true },
  ]);
  assert.deepEqual(perms, ['organization.manage', 'projects.view']);
});
