import { createHash } from 'node:crypto';
import { ApiError } from '../http/errors.ts';

export function assertTenantMatch(
  recordOrganizationId: string | null | undefined,
  expectedOrganizationId: string,
  entityLabel = 'Resource',
): void {
  if (!recordOrganizationId || recordOrganizationId !== expectedOrganizationId) {
    throw new ApiError(404, 'NOT_FOUND', `${entityLabel} not found.`);
  }
}

export function isProjectVisibleToMember(input: {
  canViewAllProjects: boolean;
  uid: string;
  createdBy: string;
  assignedTeam: readonly { userId: string }[];
}): boolean {
  if (input.canViewAllProjects) return true;
  if (input.createdBy === input.uid) return true;
  return input.assignedTeam.some((m) => m.userId === input.uid);
}

export function deterministicInvitationId(orgId: string, email: string): string {
  return createHash('sha256')
    .update(`${orgId}:${email.trim().toLowerCase()}`)
    .digest('hex')
    .slice(0, 32);
}
