import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from 'node:crypto';

export interface EncryptedPayload {
  encryptedKey: string;
  iv: string;
  salt: string;
  authTag: string;
  keyVersion: number;
}

const CURRENT_KEY_VERSION = 1;

function resolveMasterSecret(keyVersion = CURRENT_KEY_VERSION): string {
  const versioned = keyVersion > 1 ? process.env[`ENCRYPTION_MASTER_KEY_V${keyVersion}`] : undefined;
  const raw = (versioned ?? process.env.ENCRYPTION_MASTER_KEY ?? '').trim();
  if (raw.length >= 16) return raw;
  if (
    process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATOR === 'true' ||
    process.env.NODE_ENV === 'test' ||
    process.env.NODE_ENV === 'development'
  ) {
    return 'local-emulator-master-key-do-not-use-in-prod';
  }
  throw new Error('ENCRYPTION_MASTER_KEY must be configured with at least 16 characters.');
}

function decodeSalt(salt: string): Buffer {
  // Accept legacy Next.js hex salts and Cloud Functions base64 salts.
  return /^[a-f0-9]{32}$/i.test(salt) ? Buffer.from(salt, 'hex') : Buffer.from(salt, 'base64');
}

function deriveUserKey(userId: string, salt: string, keyVersion = CURRENT_KEY_VERSION): Buffer {
  const master = resolveMasterSecret(keyVersion);
  return scryptSync(`${master}:${userId}`, decodeSalt(salt), 32);
}

export function encryptSecret(plaintext: string, userId: string): EncryptedPayload {
  const salt = randomBytes(16).toString('base64');
  const iv = randomBytes(12);
  const key = deriveUserKey(userId, salt, CURRENT_KEY_VERSION);

  const cipher = createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(Buffer.from(userId, 'utf8'));
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);

  return {
    encryptedKey: encrypted.toString('base64'),
    iv: iv.toString('base64'),
    salt,
    authTag: cipher.getAuthTag().toString('base64'),
    keyVersion: CURRENT_KEY_VERSION,
  };
}

export function decryptSecret(payload: EncryptedPayload, userId: string): string {
  const key = deriveUserKey(userId, payload.salt, payload.keyVersion);
  const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(payload.iv, 'base64'));
  decipher.setAAD(Buffer.from(userId, 'utf8'));
  decipher.setAuthTag(Buffer.from(payload.authTag, 'base64'));
  const plain = Buffer.concat([
    decipher.update(Buffer.from(payload.encryptedKey, 'base64')),
    decipher.final(),
  ]);
  return plain.toString('utf8');
}

export function maskSecret(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return '';
  if (trimmed.length <= 8) return '••••••••';
  return `${trimmed.slice(0, 4)}••••${trimmed.slice(-4)}`;
}
