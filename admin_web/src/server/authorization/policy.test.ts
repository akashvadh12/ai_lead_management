import test from 'node:test';
import assert from 'node:assert/strict';
import { ApiError } from '../http/errors.ts';
import {
  assertTenantMatch,
  deterministicInvitationId,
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
      assignedTeam: [{ userId: 'u3' }],
    }),
    false,
  );
  assert.equal(
    isProjectVisibleToMember({
      canViewAllProjects: false,
      uid: 'u3',
      createdBy: 'u2',
      assignedTeam: [{ userId: 'u3' }],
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

test('deterministicInvitationId isolates identical emails across organizations', () => {
  const a = deterministicInvitationId('org-1', 'Alice@Example.com');
  const aDup = deterministicInvitationId('org-1', 'alice@example.com');
  const b = deterministicInvitationId('org-2', 'alice@example.com');
  assert.equal(a, aDup);
  assert.notEqual(a, b);
});
