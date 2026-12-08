import { CallableRequest, HttpsError } from "firebase-functions/v2/https";
import { db } from "./firebase";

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

export function memberRef(orgId: string, uid: string) {
  return db.collection("organizations").doc(orgId).collection("members").doc(uid);
}

/** Loads the caller's active membership or throws permission-denied. */
export async function requireMember(orgId: string, uid: string): Promise<MemberRecord> {
  const snap = await memberRef(orgId, uid).get();
  const data = snap.data();
  if (!snap.exists || !data || data.status !== "active") {
    throw new HttpsError("permission-denied", "You are not an active member of this organization.");
  }
  return {
    userId: uid,
    role: String(data.role),
    permissions: Array.isArray(data.permissions) ? data.permissions : [],
    status: String(data.status),
    name: data.name,
    email: data.email,
  };
}

export async function requirePermission(orgId: string, uid: string, permission: string): Promise<MemberRecord> {
  const member = await requireMember(orgId, uid);
  if (!member.permissions.includes(permission)) {
    throw new HttpsError("permission-denied", `Missing permission: ${permission}.`);
  }
  return member;
}
