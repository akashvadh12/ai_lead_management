import { CallableRequest, HttpsError } from "firebase-functions/v2/https";
import { gqlRead } from "./dataconnect";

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
      permissionsJson: string;
      status: string;
      name: string;
      email: string;
    } | null;
  }>(
    `query GetMember($orgId: UUID!, $uid: String!) {
      organizationMember(key: { organizationId: $orgId, userUid: $uid }) {
        userUid
        role
        permissionsJson
        status
        name
        email
      }
    }`,
    { orgId, uid },
  );
  const row = data.organizationMember;
  if (!row || row.status !== "active") {
    throw new HttpsError("permission-denied", "You are not an active member of this organization.");
  }
  let permissions: string[] = [];
  try {
    const parsed = JSON.parse(row.permissionsJson);
    if (Array.isArray(parsed)) permissions = parsed.map(String);
  } catch {
    permissions = [];
  }
  return {
    userId: row.userUid,
    role: row.role,
    permissions,
    status: row.status,
    name: row.name,
    email: row.email,
  };
}

export async function requirePermission(orgId: string, uid: string, permission: string): Promise<MemberRecord> {
  const member = await requireMember(orgId, uid);
  if (!member.permissions.includes(permission)) {
    throw new HttpsError("permission-denied", `Missing permission: ${permission}.`);
  }
  return member;
}

export function requireSuperadmin(request: CallableRequest<unknown>): Caller {
  const caller = requireAuth(request);
  if (request.auth?.token.superadmin !== true) {
    throw new HttpsError("permission-denied", "Superadmin access required.");
  }
  return caller;
}
