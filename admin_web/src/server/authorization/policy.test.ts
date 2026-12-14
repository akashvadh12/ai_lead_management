import test from 'node:test';
import assert from 'node:assert/strict';
import { ApiError } from '../http/errors.ts';
import {
  assertTenantMatch,
  isProjectVisibleToMember,
} from './policy.ts';

test('assertTenantMatch rejects cross-organization record access', () => {
  assertTenantMatch('org-a', 'org-a', 'Lead');
  assert.throws(() => assertTenantMatch('org-b', 'org-a', 'Lead'), ApiError);
  assert.throws(() => assertTenantMatch(null, 'org-a', 'Project'), ApiError);
});

test('isProjectVisibleToMember restricts unprivileged members to assigned or created projects', () => {
  assert.equal(
    isProjectVisibleToMember({
      canViewAllProjects: false,
      uid: 'u1',
      createdBy: 'u2',
      assignedTeam: ['u3'],
    }),
    false,
  );
  assert.equal(
    isProjectVisibleToMember({
      canViewAllProjects: false,
      uid: 'u3',
      createdBy: 'u2',
      assignedTeam: ['u3'],
    }),
    true,
  );
  assert.equal(
    isProjectVisibleToMember({
      canViewAllProjects: true,
      uid: 'u1',
      createdBy: 'u2',
      assignedTeam: [],
    }),
    true,
  );
});
