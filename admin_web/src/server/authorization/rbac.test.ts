import test from 'node:test';
import assert from 'node:assert/strict';
import {
  assertHasPermission,
  canManageTargetRole,
  resolveEffectivePermissions,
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
