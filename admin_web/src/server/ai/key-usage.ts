import 'server-only';

import { createHash } from 'node:crypto';

import { decryptSecret, encryptSecret } from '../crypto/secrets.ts';
import { gqlRead, gqlWrite } from '../firebase/admin.ts';

const USAGE_PROVIDER = 'gemini_usage_v1';

export type AiKeyUsageStatus = 'unused' | 'used' | 'rate_limited';
export interface AiKeyUsage {
  status: AiKeyUsageStatus;
  lastUsedAt?: string;
  rateLimitedAt?: string;
}
interface UsageSecretRow {
  provider: string;
  encryptedKey: string;
  iv: string;
  salt: string;
  authTag: string;
  keyVersion: number;
}

function fingerprint(key: string) {
  return createHash('sha256').update(key).digest('hex');
}

async function readUsage(uid: string): Promise<Record<string, AiKeyUsage>> {
  const res = await gqlRead<{ userSecretKeys: UsageSecretRow[] }>(
    `query ReadAiKeyUsage($uid: String!, $provider: String!) {
      userSecretKeys(where: { userUid: { eq: $uid }, provider: { eq: $provider } }) {
        provider encryptedKey iv salt authTag keyVersion
      }
    }`,
    { uid, provider: USAGE_PROVIDER },
  );
  const row = res.userSecretKeys?.[0];
  if (!row) return {};
  const parsed: unknown = JSON.parse(decryptSecret(row, uid));
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
  return parsed as Record<string, AiKeyUsage>;
}

export async function getAiKeyUsage(uid: string, keys: string[]): Promise<AiKeyUsage[]> {
  let stored: Record<string, AiKeyUsage>;
  try { stored = await readUsage(uid); } catch { stored = {}; }
  return [...new Set(keys.map((key) => key.trim()).filter(Boolean))].map((key) => stored[fingerprint(key)] ?? { status: 'unused' });
}

export async function getAiKeyUsageByOwners(
  keys: string[],
  keyOwners: Record<string, string>,
  fallbackUid: string,
): Promise<AiKeyUsage[]> {
  const uniqueKeys = [...new Set(keys.map((key) => key.trim()).filter(Boolean))];
  const uniqueUids = [...new Set(uniqueKeys.map((key) => keyOwners[key] || fallbackUid).filter(Boolean))];
  const usageByUid = new Map<string, Record<string, AiKeyUsage>>();
  await Promise.all(
    uniqueUids.map(async (uid) => {
      try {
        usageByUid.set(uid, await readUsage(uid));
      } catch {
        usageByUid.set(uid, {});
      }
    }),
  );
  return uniqueKeys.map((key) => {
    const owner = keyOwners[key] || fallbackUid;
    return usageByUid.get(owner)?.[fingerprint(key)] ?? { status: 'unused' };
  });
}

export async function recordAiKeyUsage(
  uid: string,
  events: Array<{ key: string; status: Exclude<AiKeyUsageStatus, 'unused'> }>,
) {
  if (!events.length) return;
  const stored = await readUsage(uid);
  const now = new Date().toISOString();
  for (const event of events) {
    const id = fingerprint(event.key);
    const previous = stored[id];
    stored[id] = event.status === 'rate_limited'
      ? { status: 'rate_limited', lastUsedAt: now, rateLimitedAt: now }
      : { status: 'used', lastUsedAt: now };
    if (event.status === 'used' && previous?.status === 'rate_limited') stored[id] = { status: 'used', lastUsedAt: now };
  }
  const encrypted = encryptSecret(JSON.stringify(stored), uid);
  await gqlWrite(
    `mutation SaveAiKeyUsage($userUid: String!, $provider: String!, $encryptedKey: String!, $iv: String!, $salt: String!, $authTag: String!, $keyVersion: Int!) {
      userSecretKey_upsert(data: {
        userUid: $userUid provider: $provider encryptedKey: $encryptedKey iv: $iv salt: $salt authTag: $authTag keyVersion: $keyVersion updatedAt_expr: "request.time"
      })
    }`,
    { userUid: uid, provider: USAGE_PROVIDER, ...encrypted },
  );
}
