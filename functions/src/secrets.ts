import { onCall, HttpsError } from "firebase-functions/v2/https";
import { requireAuth } from "./lib/auth";
import { decryptSecret, encryptSecret } from "./lib/crypto";
import { ensureUserProfile, gqlRead, gqlWrite } from "./lib/dataconnect";
import { requireString } from "./lib/util";

const ALLOWED_PROVIDERS = new Set(["gemini"]);

function maskKey(key: string): string {
  const trimmed = key.trim();
  if (trimmed.length <= 8) return "••••••••";
  return `${trimmed.slice(0, 4)}••••${trimmed.slice(-4)}`;
}

/**
 * Encrypts a user's BYOK LLM API key with AES-256-GCM (per-record random salt +
 * userId binding + server master secret) and stores it in SQL Connect.
 */
export const saveUserApiKey = onCall(async (request) => {
  const caller = requireAuth(request);
  const data = (request.data ?? {}) as Record<string, unknown>;
  const provider = requireString(data, "provider", { max: 30 }).toLowerCase();
  const apiKey = requireString(data, "apiKey", { max: 500 });
  if (!ALLOWED_PROVIDERS.has(provider)) {
    throw new HttpsError("invalid-argument", `Unsupported provider: ${provider}`);
  }

  await ensureUserProfile(caller.uid, { email: caller.email, name: caller.name });
  const encrypted = encryptSecret(apiKey, caller.uid);

  await gqlWrite(
    `mutation SaveSecret(
      $userUid: String!
      $provider: String!
      $encryptedKey: String!
      $iv: String!
      $salt: String!
      $authTag: String!
      $keyVersion: Int!
    ) {
      userSecretKey_upsert(
        data: {
          userUid: $userUid
          provider: $provider
          encryptedKey: $encryptedKey
          iv: $iv
          salt: $salt
          authTag: $authTag
          keyVersion: $keyVersion
          updatedAt_expr: "request.time"
        }
      )
    }`,
    {
      userUid: caller.uid,
      provider,
      ...encrypted,
    },
  );

  return { ok: true, provider, masked: maskKey(apiKey) };
});

/**
 * Reports which BYOK keys the caller has stored, masked only. Plaintext keys
 * never leave the server: AI calls are made server-side (Next.js /api/v1 and
 * the processMeetingJob worker), so clients have no reason to read them back.
 * Kept under the old export name so existing deployments keep resolving.
 */
export const getApiKeyStatus = onCall(async (request) => {
  const caller = requireAuth(request);
  const res = await gqlRead<{
    userSecretKeys: Array<{
      provider: string;
      encryptedKey: string;
      iv: string;
      salt: string;
      authTag: string;
      keyVersion: number;
    }>;
  }>(
    `query ListSecrets($uid: String!) {
      userSecretKeys(where: { userUid: { eq: $uid } }) {
        provider
        encryptedKey
        iv
        salt
        authTag
        keyVersion
      }
    }`,
    { uid: caller.uid },
  );

  const masked: Record<string, string> = {};
  for (const row of res.userSecretKeys ?? []) {
    if (row.provider !== "gemini") continue;
    try {
      masked[row.provider] = maskKey(decryptSecret(row, caller.uid));
    } catch {
      // Skip corrupted/unreadable record rather than failing whole profile load
    }
  }
  return { configured: Object.keys(masked), masked };
});

/** @deprecated Returns masked keys only (never plaintext). Use getApiKeyStatus. */
export const getDecryptedApiKeys = getApiKeyStatus;

export const deleteUserApiKey = onCall(async (request) => {
  const caller = requireAuth(request);
  const data = (request.data ?? {}) as Record<string, unknown>;
  const provider = requireString(data, "provider", { max: 30 }).toLowerCase();
  if (!ALLOWED_PROVIDERS.has(provider)) {
    throw new HttpsError("invalid-argument", `Unsupported provider: ${provider}`);
  }
  await gqlWrite(
    `mutation DeleteSecret($uid: String!, $provider: String!) {
      userSecretKey_delete(key: { userUid: $uid, provider: $provider })
    }`,
    { uid: caller.uid, provider },
  );
  return { ok: true };
});
