import 'server-only';
import { z } from 'zod';

import { ALL_PERMISSIONS } from '../../lib/permissions.ts';
import type { AuthContext } from '../auth/context.ts';
import { adminAuth, gqlRead, gqlWrite } from '../firebase/admin.ts';
import { ApiError } from '../http/errors.ts';
import { dcUuidSchema } from '../http/validation.ts';
import { scheduleRealtimeSignal } from '../realtime/signals.ts';
import { recordActivity } from './activity.service.ts';

export const deleteAccountSchema = z.object({
  confirmation: z.string().trim().email(),
  ownershipTransfers: z.array(z.object({
    organizationId: dcUuidSchema,
    newOwnerUid: z.string().trim().min(1).max(128),
  })).max(5),
});

export async function deleteAccount(ctx: AuthContext, input: z.infer<typeof deleteAccountSchema>) {
  if (input.confirmation.toLowerCase() !== ctx.email.toLowerCase()) {
    throw new ApiError(400, 'BAD_REQUEST', 'Enter the signed-in account email to confirm deletion.');
  }

  const response = await gqlRead<{
    organizationMembers: Array<{ organizationId: string }>;
    organizations: Array<{
      id: string;
      name: string;
      ownerUid: string;
      organizationMembers_on_organization: Array<{ userUid: string; role: string; status: string }>;
    }>;
  }>(
    `query AccountDeletionOwnedOrganizations($uid: String!) {
      organizationMembers(where: { userUid: { eq: $uid } }) { organizationId }
      organizations(where: { ownerUid: { eq: $uid } }) {
        id
        name
        ownerUid
        organizationMembers_on_organization { userUid role status }
      }
    }`,
    { uid: ctx.uid },
  );
  const ownedOrganizations = response.organizations ?? [];
  const transfers = new Map(input.ownershipTransfers.map((transfer) => [transfer.organizationId, transfer.newOwnerUid]));
  if (transfers.size !== input.ownershipTransfers.length) {
    throw new ApiError(400, 'BAD_REQUEST', 'Each organization must have one ownership transfer.');
  }
  if (transfers.size !== ownedOrganizations.length || ownedOrganizations.some((org) => !transfers.has(org.id))) {
    throw new ApiError(400, 'BAD_REQUEST', 'Choose a new owner for every organization you own before deleting your account.');
  }

  const transferTargets = ownedOrganizations.map((organization) => {
    const newOwnerUid = transfers.get(organization.id)!;
    const newOwner = organization.organizationMembers_on_organization.find(
      (candidate) => candidate.userUid === newOwnerUid && candidate.userUid !== ctx.uid && candidate.status === 'active',
    );
    if (!newOwner) {
      throw new ApiError(400, 'BAD_REQUEST', `Select an active member of ${organization.name} as its new owner.`);
    }
    return { organization, newOwnerUid };
  });

  for (const { organization, newOwnerUid } of transferTargets) {
    const ownerPermissions = ALL_PERMISSIONS.map((permission) => ({
      organizationId: organization.id,
      userUid: newOwnerUid,
      permission,
      allowed: true,
    }));
    await gqlWrite(
      `mutation TransferOwnerBeforeAccountDeletion(
        $orgId: UUID!
        $newOwnerUid: String!
        $updatedByUid: String!
        $ownerPermissions: [OrganizationMemberPermission_Data!]!
      ) @transaction {
        organization_update(id: $orgId, data: {
          ownerUid: $newOwnerUid
          updatedByUid: $updatedByUid
          updatedAt_expr: "request.time"
        })
        organizationMember_update(key: { organizationId: $orgId, userUid: $updatedByUid }, data: {
          role: "admin"
          updatedAt_expr: "request.time"
        })
        organizationMember_upsert(data: {
          organizationId: $orgId
          userUid: $newOwnerUid
          role: "owner"
          status: "active"
        })
        organizationMemberPermission_deleteMany(where: {
          organizationId: { eq: $orgId }
          userUid: { eq: $newOwnerUid }
        })
        organizationMemberPermission_insertMany(data: $ownerPermissions)
      }`,
      { orgId: organization.id, newOwnerUid, updatedByUid: ctx.uid, ownerPermissions },
    );

    await recordActivity(organization.id, {
      action: 'organization.ownership_transferred',
      entityType: 'organization',
      entityId: organization.id,
      actorUid: ctx.uid,
      summary: 'Workspace ownership was transferred before account deletion',
    });
    scheduleRealtimeSignal({
      organizationId: organization.id,
      channels: ['organizations', 'team'],
      entityType: 'organization',
      entityId: organization.id,
      actorUid: ctx.uid,
      source: 'server',
    });
  }

  await gqlWrite(
    `mutation DeleteUserProfile($uid: String!) {
      userProfile_delete(key: { uid: $uid })
    }`,
    { uid: ctx.uid },
  );

  try {
    await adminAuth.deleteUser(ctx.uid);
  } catch (error) {
    if ((error as { code?: string })?.code !== 'auth/user-not-found') {
      console.error('Account auth deletion failed after profile data was removed', {
        uid: ctx.uid,
        code: (error as { code?: string })?.code,
      });
      throw new ApiError(503, 'ACCOUNT_DELETE_INCOMPLETE', 'Workspace ownership was transferred, but login removal did not complete. Contact support to finish account deletion.');
    }
  }

  for (const organizationId of new Set((response.organizationMembers ?? []).map((membership) => membership.organizationId))) {
    scheduleRealtimeSignal({
      organizationId,
      channels: ['organizations', 'team'],
      entityType: 'member',
      entityId: ctx.uid,
      actorUid: ctx.uid,
      source: 'server',
    });
  }

  return { deleted: true, preservedOrganizations: ownedOrganizations.length };
}
