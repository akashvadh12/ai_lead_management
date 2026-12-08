import { createHash } from "node:crypto";
import { HttpsError } from "firebase-functions/v2/https";

export function requireString(data: Record<string, unknown>, key: string, opts: { max?: number; optional?: boolean } = {}): string {
  const raw = data[key];
  if (raw === undefined || raw === null || raw === "") {
    if (opts.optional) return "";
    throw new HttpsError("invalid-argument", `${key} is required.`);
  }
  if (typeof raw !== "string") throw new HttpsError("invalid-argument", `${key} must be a string.`);
  const value = raw.trim();
  if (!opts.optional && value.length === 0) throw new HttpsError("invalid-argument", `${key} is required.`);
  if (opts.max && value.length > opts.max) throw new HttpsError("invalid-argument", `${key} is too long (max ${opts.max}).`);
  return value;
}

/** Firestore document ids: no slashes, not "." / "..", reasonable length. */
export function requireId(data: Record<string, unknown>, key: string): string {
  const value = requireString(data, key, { max: 128 });
  if (value.includes("/") || value === "." || value === "..") {
    throw new HttpsError("invalid-argument", `${key} is not a valid id.`);
  }
  return value;
}

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export function normalizeEmail(value: string): string {
  const email = value.trim().toLowerCase();
  if (!EMAIL_RE.test(email) || email.length > 254) throw new HttpsError("invalid-argument", "A valid email is required.");
  return email;
}

/** Deterministic invitation id per (org, email) so re-inviting replaces the old invite. */
export function invitationIdFor(email: string): string {
  return createHash("sha256").update(email).digest("hex").slice(0, 32);
}

export function slugify(name: string): string {
  const base = name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return base || "org";
}
