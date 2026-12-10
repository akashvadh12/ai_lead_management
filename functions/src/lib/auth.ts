import { CallableRequest, HttpsError } from "firebase-functions/v2/https";
import { gqlRead } from "./dataconnect";
import {
  ALL_PERMISSIONS,
  effectivePermissions,
  memberRowsToPermissions,
  roleRowsToOverrideMap,
} from "./permissions";

export interface Caller {
  uid: string;
  email: string | null;
  emailVerified: boolean;
  name: string;
}

export function requireAuth(request: CallableRequest<unknown>, opts: { verifiedEmail?: boolean } = {}): Caller {
  const auth = request.auth;
  if (!auth) throw new HttpsError("unauthenticated", "Sign in to continue.");
  const token = auth.token;
  const emailVerified = token.email_verified === true;
  if (opts.verifiedEmail && !emailVerified) {
    throw new HttpsError("failed-precondition", "Verify your email address first.");
  }
  const email = typeof token.email === "string" ? token.email.toLowerCase() : null;
  const name = typeof token.name === "string" && token.name ? token.name : (email ?? "").split("@")[0];
  return { uid: auth.uid, email, emailVerified, name };
}

export interface MemberRecord {
  userId: string;
  role: string;
  permissions: string[];
  status: string;
  name?: string;
  email?: string;
}

/** Loads the caller's active membership from SQL Connect or throws permission-denied. */
export async function requireMember(orgId: string, uid: string): Promise<MemberRecord> {
  const data = await gqlRead<{
    organizationMember?: {
      userUid: string;
      role: string;
      status: string;
      user?: { name: string; email: string } | null;
    } | null;
    organizationMemberPermissions?: Array<{ permission: string; allowed: boolean }>;
    organizationRolePermissions?: Array<{ role: string; permission: string; allowed: boolean }>;
  }>(
    `query GetMember($orgId: UUID!, $uid: String!) {
      organizationMember(key: { organizationId: $orgId, userUid: $uid }) {
        userUid
        role
        status
        user {
          name
          email
        }
      }
      organizationMemberPermissions(where: { organizationId: { eq: $orgId }, userUid: { eq: $uid } }) {
        permission
        allowed
      }
      organizationRolePermissions(where: { organizationId: { eq: $orgId } }) {
        role
        permission
        allowed
      }
    }`,
    { orgId, uid },
  );
  const row = data.organizationMember;
  if (!row || row.status !== "active") {
    throw new HttpsError("permission-denied", "You are not an active member of this organization.");
  }
  const memberRows = data.organizationMemberPermissions ?? [];
  const permissions =
    row.role === "owner"
      ? [...ALL_PERMISSIONS]
      : memberRows.length > 0
        ? memberRowsToPermissions(memberRows)
        : effectivePermissions(row.role, roleRowsToOverrideMap(data.organizationRolePermissions ?? []));

  return {
    userId: row.userUid,
    role: row.role,
    permissions,
    status: row.status,
    name: row.user?.name ?? "",
    email: row.user?.email ?? "",
  };
}

export async function requirePermission(orgId: string, uid: string, permission: string): Promise<MemberRecord> {
  const member = await requireMember(orgId, uid);
  if (!member.permissions.includes(permission)) {
    throw new HttpsError("permission-denied", `Missing permission: ${permission}.`);
  }
  return member;
}

export async function requireSuperadmin(request: CallableRequest<unknown>): Promise<Caller> {
  const caller = requireAuth(request);
  if (request.auth?.token.superadmin !== true) {
    throw new HttpsError("permission-denied", "Superadmin access required.");
  }
  const res = await gqlRead<{
    userProfile?: { isPlatformAdmin: boolean; status: string } | null;
  }>(
    `query CheckPlatformAdmin($uid: String!) {
      userProfile(key: { uid: $uid }) {
        isPlatformAdmin
        status
      }
    }`,
    { uid: caller.uid },
  );
  if (res.userProfile && (!res.userProfile.isPlatformAdmin || res.userProfile.status !== "active")) {
    throw new HttpsError("permission-denied", "Superadmin access has been revoked.");
  }
  return caller;
}
