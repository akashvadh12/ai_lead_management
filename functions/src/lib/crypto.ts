import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from "node:crypto";

export interface EncryptedSecret {
  encryptedKey: string;
  iv: string;
  salt: string;
  authTag: string;
  keyVersion: number;
}

function resolveMasterKey(override?: string): string {
  const key = (override ?? process.env.ENCRYPTION_MASTER_KEY ?? "").trim();
  if (key.length >= 16) return key;
  if (process.env.FUNCTIONS_EMULATOR === "true" || process.env.NODE_ENV === "test") {
    return "local-emulator-master-key-do-not-use-in-prod";
  }
  throw new Error("ENCRYPTION_MASTER_KEY environment variable (min 16 chars) is required.");
}

function deriveKey(masterKey: string, userId: string, salt: Buffer): Buffer {
  return scryptSync(`${masterKey}:${userId}`, salt, 32);
}

function decodeSalt(salt: string): Buffer {
  // Accept legacy Next.js hex salts and Cloud Functions base64 salts.
  return /^[a-f0-9]{32}$/i.test(salt) ? Buffer.from(salt, "hex") : Buffer.from(salt, "base64");
}

/**
 * Encrypts a user secret (e.g. BYOK LLM API key) using AES-256-GCM with a
 * per-record random 16-byte salt, scrypt key derivation bound to `userId`,
 * and GCM AAD bound to `userId`.
 */
export function encryptSecret(plainText: string, userId: string, masterKey?: string): EncryptedSecret {
  const master = resolveMasterKey(masterKey);
  const salt = randomBytes(16);
  const iv = randomBytes(12);
  const key = deriveKey(master, userId, salt);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(Buffer.from(userId, "utf8"));
  const encrypted = Buffer.concat([cipher.update(plainText, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return {
    encryptedKey: encrypted.toString("base64"),
    iv: iv.toString("base64"),
    salt: salt.toString("base64"),
    authTag: authTag.toString("base64"),
    keyVersion: 1,
  };
}

export function decryptSecret(record: EncryptedSecret, userId: string, masterKey?: string): string {
  const master = resolveMasterKey(masterKey);
  const salt = decodeSalt(record.salt);
  const iv = Buffer.from(record.iv, "base64");
  const authTag = Buffer.from(record.authTag, "base64");
  const ciphertext = Buffer.from(record.encryptedKey, "base64");
  const key = deriveKey(master, userId, salt);
  const decipher = createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAAD(Buffer.from(userId, "utf8"));
  decipher.setAuthTag(authTag);
  const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  return decrypted.toString("utf8");
}
