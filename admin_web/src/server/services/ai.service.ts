import 'server-only';
import { z } from 'zod';
import { AI_PROVIDERS } from '../../lib/ai/types.ts';
import type { AuthContext } from '../auth/context.ts';
import { decryptSecret, encryptSecret, maskSecret } from '../crypto/secrets.ts';
import { ensureUserProfileRow, gqlRead, gqlWrite } from '../firebase/admin.ts';
import { ApiError } from '../http/errors.ts';
import { scheduleRealtimeSignal } from '../realtime/signals.ts';
import { buildMaskedAiSettings, type MaskedKeySource } from '../ai/mask.ts';
import { getAiKeyUsageByOwners } from '../ai/key-usage.ts';
import { decideOverviewRefresh, decideTranscriptRouting } from '../ai/gemini/decisions.ts';
import { envGeminiKeys, geminiKeyChain } from '../ai/gemini/client.ts';
import { splitKeyList } from '../ai/gemini/key-chain.ts';
import { mergeOrgGeminiKeys, type OrgMemberKeyBundle } from '../ai/org-keys.ts';
import { GEMINI_FAST_MODEL, normalizeGeminiModel } from '../../lib/ai/gemini-models.ts';
import {
  analyzeTranscriptServer,
  convertTranscriptLanguageServer,
  generateProjectOverviewServer,
  translateTextsServer,
  listProviderModelsServer,
  transcribeBufferServer,
  verifyGeminiKey,
  type ResolvedAiExecutionConfig,
} from '../ai/provider.ts';

const providerEnum = z.literal('gemini');

export const updateAiSettingsSchema = z.object({
  provider: providerEnum.optional(),
  transcriptionModel: z.string().trim().max(120).optional(),
  analysisModel: z.string().trim().max(120).optional(),
});

const MAX_USER_GEMINI_KEYS = 10;

const optionalOrgId = z.string().trim().max(120).optional();

export const saveProviderKeySchema = z.union([
  z.object({
    action: z.literal('add'),
    apiKey: z.string().trim().min(4).max(2000),
    orgId: optionalOrgId,
  }),
  z.object({
    action: z.literal('remove'),
    index: z.number().int().min(0).max(MAX_USER_GEMINI_KEYS - 1),
    orgId: optionalOrgId,
  }),
  z.object({
    action: z.literal('promote'),
    index: z.number().int().min(1).max(MAX_USER_GEMINI_KEYS - 1),
    orgId: optionalOrgId,
  }),
  z.object({
    action: z.literal('reorder'),
    order: z.array(z.number().int().min(0).max(MAX_USER_GEMINI_KEYS - 1)).min(1).max(MAX_USER_GEMINI_KEYS),
    orgId: optionalOrgId,
  }),
  z.object({
    apiKey: z.string().trim().min(4).max(2000),
    orgId: optionalOrgId,
  }),
]);

export const probeModelsSchema = z.object({
  candidateApiKey: z.string().trim().max(500).optional(),
});

export const transcribeAudioSchema = z.object({
  language: z.enum(['auto', 'en', 'hi', 'hinglish']).default('auto'),
});

export const analyzeAiSchema = z.discriminatedUnion('task', [
  z.object({
    task: z.literal('test'),
    model: z.string().trim().max(120).optional(),
    candidateApiKey: z.string().trim().max(500).optional(),
  }),
  z.object({
    task: z.literal('transcribe_text'),
    transcriptText: z.string().trim().min(1).max(200000),
    language: z.enum(['auto', 'en', 'hi', 'hinglish']).default('en'),
    projectName: z.string().optional(),
    projectDescription: z.string().optional(),
    leadName: z.string().optional(),
    existingOverview: z.string().optional(),
  }),
  z.object({
    task: z.literal('convert_transcript'),
    segments: z.array(
      z.object({
        start: z.string(),
        end: z.string().optional(),
        speaker: z.string(),
        text: z.string(),
      }),
    ),
    targetLanguage: z.enum(['en', 'hi', 'hinglish']),
  }),
  z.object({
    /** Translate free-text snippets (PDF content) into Hindi, English or Hinglish. */
    task: z.literal('translate_texts'),
    items: z
      .array(z.object({ id: z.string().min(1).max(120), text: z.string().max(20000) }))
      .min(1)
      .max(400),
    targetLanguage: z.enum(['en', 'hi', 'hinglish']),
  }),
  z.object({
    task: z.literal('project_overview'),
    project: z.record(z.string(), z.unknown()),
    analyses: z.array(z.record(z.string(), z.unknown())),
  }),
]);

interface SecretKeyRow {
  provider: string;
  encryptedKey: string;
  iv: string;
  salt: string;
  authTag: string;
  keyVersion: number;
  updatedAt: string;
}

interface SqlAiUserRow {
  userProfile: {
    aiProvider: string;
    aiTranscriptionModel: string;
    aiAnalysisModel: string;
    activeOrganizationId?: string | null;
  } | null;
  userSecretKeys: SecretKeyRow[];
  organizationMembers?: Array<{
    organizationId: string;
    role: string;
    joinedAt: string;
  }>;
}

interface SqlOrgKeysRow {
  organization: {
    id: string;
    ownerUid: string;
    organizationMembers_on_organization: Array<{
      userUid: string;
      role: string;
      status: string;
      joinedAt: string;
      user: {
        userSecretKeys_on_user: SecretKeyRow[];
      } | null;
    }>;
  } | null;
}

async function loadProfileAndSecrets(uid: string): Promise<SqlAiUserRow> {
  return gqlRead<SqlAiUserRow>(
    `query ServerLoadAiProfile($uid: String!) {
      userProfile(key: { uid: $uid }) {
        aiProvider aiTranscriptionModel aiAnalysisModel activeOrganizationId
      }
      userSecretKeys(where: { userUid: { eq: $uid } }) {
        provider encryptedKey iv salt authTag keyVersion updatedAt
      }
      organizationMembers(where: { userUid: { eq: $uid }, status: { eq: "active" } }, limit: 5) {
        organizationId role joinedAt
      }
    }`,
    { uid },
  );
}

async function loadOrgKeyBundles(
  uid: string,
  profileRes: SqlAiUserRow,
  explicitOrgId?: string,
): Promise<{ bundles: OrgMemberKeyBundle[]; activeMemberUids: string[]; latestOrgUpdatedAt?: string }> {
  const orgId =
    explicitOrgId ||
    profileRes.userProfile?.activeOrganizationId ||
    profileRes.organizationMembers?.[0]?.organizationId ||
    '';

  const personalRow = (profileRes.userSecretKeys ?? []).find((r) => r.provider === 'gemini');
  let personalKeys: string[] = [];
  if (personalRow) {
    try {
      personalKeys = splitKeyList(decryptSecret(personalRow, uid));
    } catch {
      personalKeys = [];
    }
  }
  const personalBundle: OrgMemberKeyBundle = {
    uid,
    role: 'member',
    joinedAt: '',
    keys: personalKeys,
  };
  if (!orgId) {
    return { bundles: [personalBundle], activeMemberUids: [uid] };
  }

  let orgRes: SqlOrgKeysRow | null = null;
  try {
    orgRes = await gqlRead<SqlOrgKeysRow>(
      `query ServerLoadOrgAiKeys($orgId: UUID!) {
        organization(id: $orgId) {
          id
          ownerUid
          organizationMembers_on_organization {
            userUid
            role
            status
            joinedAt
            user {
              userSecretKeys_on_user {
                provider encryptedKey iv salt authTag keyVersion updatedAt
              }
            }
          }
        }
      }`,
      { orgId },
    );
  } catch {
    return { bundles: [personalBundle], activeMemberUids: [uid] };
  }

  const org = orgRes?.organization;
  if (!org) return { bundles: [personalBundle], activeMemberUids: [uid] };

  const activeMembers = (org.organizationMembers_on_organization ?? []).filter((m) => m.status === 'active');
  const activeMemberUids = Array.from(new Set([uid, ...activeMembers.map((m) => m.userUid).filter(Boolean)]));
  const bundles: OrgMemberKeyBundle[] = [];
  let latestOrgUpdatedAt: string | undefined;

  for (const m of activeMembers) {
    if (m.userUid === uid) {
      bundles.push({
        uid,
        role: m.role,
        isOwner: m.userUid === org.ownerUid,
        joinedAt: m.joinedAt,
        keys: personalKeys,
      });
      continue;
    }
    const row = (m.user?.userSecretKeys_on_user ?? []).find((r) => r.provider === 'gemini');
    if (!row) continue;
    try {
      const keys = splitKeyList(decryptSecret(row, m.userUid));
      if (!keys.length) continue;
      bundles.push({
        uid: m.userUid,
        role: m.role,
        isOwner: m.userUid === org.ownerUid,
        joinedAt: m.joinedAt,
        keys,
      });
      if (!latestOrgUpdatedAt || row.updatedAt > latestOrgUpdatedAt) {
        latestOrgUpdatedAt = row.updatedAt;
      }
    } catch {
      // Ignore unreadable member secret rows gracefully
    }
  }

  if (!bundles.some((b) => b.uid === uid)) {
    bundles.unshift(personalBundle);
  }
  return { bundles, activeMemberUids, latestOrgUpdatedAt };
}

async function resolveTargetOrgId(
  uid: string,
  profileRes: SqlAiUserRow,
  explicitOrgId?: string,
): Promise<string> {
  const requested = explicitOrgId?.trim() || '';
  if (requested) {
    const inLoaded = (profileRes.organizationMembers ?? []).some((m) => m.organizationId === requested);
    if (inLoaded) return requested;
    const memberRes = await gqlRead<{
      organizationMember: { status: string } | null;
    }>(
      `query ServerVerifyOrgMemberForAiKeys($orgId: UUID!, $uid: String!) {
        organizationMember(key: { organizationId: $orgId, userUid: $uid }) {
          status
        }
      }`,
      { orgId: requested, uid },
    ).catch(() => null);
    if (memberRes?.organizationMember?.status !== 'active') {
      throw new ApiError(403, 'FORBIDDEN', 'You do not have access to this organization.');
    }
    return requested;
  }
  return (
    profileRes.userProfile?.activeOrganizationId ||
    profileRes.organizationMembers?.[0]?.organizationId ||
    ''
  );
}

async function loadOrganizationSecretRow(
  orgId: string,
  provider: string,
): Promise<SecretKeyRow | null> {
  if (!orgId) return null;
  try {
    const res = await gqlRead<{ organizationSecretKey: SecretKeyRow | null }>(
      `query ServerLoadOrganizationSecretKey($orgId: UUID!, $provider: String!) {
        organizationSecretKey(key: { organizationId: $orgId, provider: $provider }) {
          provider encryptedKey iv salt authTag keyVersion updatedAt
        }
      }`,
      { orgId, provider },
    );
    return res.organizationSecretKey ?? null;
  } catch {
    return null;
  }
}

async function resolveTargetUidsForOrgSignal(uid: string, explicitOrgId?: string): Promise<string[]> {
  try {
    const profileRes = await loadProfileAndSecrets(uid);
    const orgId = await resolveTargetOrgId(uid, profileRes, explicitOrgId);
    const { activeMemberUids } = await loadOrgKeyBundles(uid, profileRes, orgId || undefined);
    return activeMemberUids;
  } catch {
    return [uid];
  }
}

export async function getAiSettingsMasked(ctx: AuthContext, explicitOrgId?: string) {
  await ensureUserProfileRow(ctx.uid, { email: ctx.email, name: ctx.name });
  const res = await loadProfileAndSecrets(ctx.uid);
  const orgId = await resolveTargetOrgId(ctx.uid, res, explicitOrgId);

  const decrypted: Array<{
    provider: string;
    plaintext: string;
    keyVersion: number;
    updatedAt?: string;
    source?: MaskedKeySource;
  }> = [];

  let displayKeys: string[] = [];
  let keyOwners: Record<string, string> = {};
  let manageableKeyCount = 0;

  if (orgId) {
    const orgSecretRow = await loadOrganizationSecretRow(orgId, 'gemini');
    let orgKeys: string[] = [];
    if (orgSecretRow) {
      try {
        orgKeys = splitKeyList(decryptSecret(orgSecretRow, orgId));
      } catch {
        orgKeys = [];
      }
    }

    if (orgKeys.length > 0) {
      decrypted.push({
        provider: 'gemini',
        plaintext: orgKeys.join('\n'),
        keyVersion: orgSecretRow?.keyVersion ?? 1,
        updatedAt: orgSecretRow?.updatedAt,
        source: 'organization',
      });
      displayKeys = orgKeys;
      keyOwners = Object.fromEntries(orgKeys.map((k) => [k, ctx.uid]));
      manageableKeyCount = orgKeys.length;
    } else {
      // Legacy fallback: read per-user keys merged across org members until first org-level write.
      const { bundles, latestOrgUpdatedAt } = await loadOrgKeyBundles(ctx.uid, res, orgId);
      const merged = mergeOrgGeminiKeys({
        callerUid: ctx.uid,
        bundles,
        envKeys: [],
      });
      if (merged.byokKeys.length > 0) {
        const personalRow = (res.userSecretKeys ?? []).find((r) => r.provider === 'gemini');
        decrypted.push({
          provider: 'gemini',
          plaintext: merged.byokKeys.join('\n'),
          keyVersion: personalRow?.keyVersion ?? 1,
          updatedAt: latestOrgUpdatedAt ?? personalRow?.updatedAt,
          source: 'organization',
        });
        displayKeys = merged.byokKeys;
        keyOwners = merged.keyOwners;
        manageableKeyCount = merged.byokKeys.length;
      }
    }
  } else {
    const personalRow = (res.userSecretKeys ?? []).find((r) => r.provider === 'gemini');
    let personalKeys: string[] = [];
    if (personalRow) {
      try {
        personalKeys = splitKeyList(decryptSecret(personalRow, ctx.uid));
      } catch {
        personalKeys = [];
      }
    }
    if (personalKeys.length > 0) {
      decrypted.push({
        provider: 'gemini',
        plaintext: personalKeys.join('\n'),
        keyVersion: personalRow?.keyVersion ?? 1,
        updatedAt: personalRow?.updatedAt,
        source: 'personal',
      });
      displayKeys = personalKeys;
      keyOwners = Object.fromEntries(personalKeys.map((k) => [k, ctx.uid]));
      manageableKeyCount = personalKeys.length;
    }
  }

  const envBackup = envGeminiKeys();
  if (displayKeys.length === 0 && envBackup.length > 0) {
    decrypted.push({
      provider: 'gemini',
      plaintext: envBackup.join('\n'),
      keyVersion: 1,
      source: 'server',
    });
    displayKeys = envBackup;
  }

  const masked = buildMaskedAiSettings({
    provider: 'gemini',
    transcriptionModel: normalizeGeminiModel(res.userProfile?.aiTranscriptionModel || AI_PROVIDERS.gemini.transcriptionModel),
    analysisModel: normalizeGeminiModel(res.userProfile?.aiAnalysisModel || AI_PROVIDERS.gemini.defaultModel),
    decryptedKeys: decrypted,
  });
  if (orgId) masked.organizationId = orgId;
  masked.keys.gemini.manageableKeyCount = manageableKeyCount;
  masked.keys.gemini.keyUsage = await getAiKeyUsageByOwners(displayKeys, keyOwners, ctx.uid);
  return masked;
}

export async function updateAiSettingsPreferences(
  ctx: AuthContext,
  input: z.infer<typeof updateAiSettingsSchema>,
  explicitOrgId?: string,
) {
  await ensureUserProfileRow(ctx.uid, { email: ctx.email, name: ctx.name });
  const vars: Record<string, unknown> = { uid: ctx.uid };
  vars.aiProvider = 'gemini';
  if (input.transcriptionModel !== undefined) vars.aiTranscriptionModel = input.transcriptionModel;
  if (input.analysisModel !== undefined) vars.aiAnalysisModel = input.analysisModel;

  await gqlWrite(
    `mutation ServerUpdateAiPrefs(
      $uid: String!
      $aiProvider: String
      $aiTranscriptionModel: String
      $aiAnalysisModel: String
    ) {
      userProfile_update(
        key: { uid: $uid }
        data: {
          aiProvider: $aiProvider
          aiTranscriptionModel: $aiTranscriptionModel
          aiAnalysisModel: $aiAnalysisModel
          updatedAt_expr: "request.time"
        }
      )
    }`,
    vars,
  );
  scheduleRealtimeSignal({
    targetUids: [ctx.uid],
    channels: ['profile'],
    entityType: 'profile',
    entityId: ctx.uid,
    actorUid: ctx.uid,
    source: 'server',
  });
  return getAiSettingsMasked(ctx, explicitOrgId);
}

export async function saveEncryptedProviderKey(
  ctx: AuthContext,
  providerRaw: string,
  apiKey: string,
  explicitOrgId?: string,
) {
  const provider = providerRaw.toLowerCase();
  if (provider !== 'gemini') {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Gemini is the only supported AI provider.');
  }
  await ensureUserProfileRow(ctx.uid, { email: ctx.email, name: ctx.name });
  const profileRes = await loadProfileAndSecrets(ctx.uid);
  const orgId = await resolveTargetOrgId(ctx.uid, profileRes, explicitOrgId);

  if (orgId) {
    const encrypted = encryptSecret(apiKey, orgId);
    await gqlWrite(
      `mutation ServerUpsertOrgSecret(
        $organizationId: UUID!
        $provider: String!
        $encryptedKey: String!
        $iv: String!
        $salt: String!
        $authTag: String!
        $keyVersion: Int!
        $updatedByUid: String
      ) {
        organizationSecretKey_upsert(
          data: {
            organizationId: $organizationId
            provider: $provider
            encryptedKey: $encryptedKey
            iv: $iv
            salt: $salt
            authTag: $authTag
            keyVersion: $keyVersion
            updatedByUid: $updatedByUid
            updatedAt_expr: "request.time"
          }
        )
      }`,
      {
        organizationId: orgId,
        provider,
        ...encrypted,
        updatedByUid: ctx.uid,
      },
    );

    const targetUids = await resolveTargetUidsForOrgSignal(ctx.uid, orgId);
    scheduleRealtimeSignal({
      targetUids,
      channels: ['profile'],
      entityType: 'organization',
      entityId: orgId,
      actorUid: ctx.uid,
      source: 'server',
    });
    return { provider, organizationId: orgId, configured: true, masked: maskSecret(apiKey), keyVersion: encrypted.keyVersion };
  }

  const encrypted = encryptSecret(apiKey, ctx.uid);
  await gqlWrite(
    `mutation ServerUpsertSecret(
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
      userUid: ctx.uid,
      provider,
      ...encrypted,
    },
  );

  scheduleRealtimeSignal({
    targetUids: [ctx.uid],
    channels: ['profile'],
    entityType: 'profile',
    entityId: ctx.uid,
    actorUid: ctx.uid,
    source: 'server',
  });
  return { provider, configured: true, masked: maskSecret(apiKey), keyVersion: encrypted.keyVersion };
}

export async function manageEncryptedProviderKeys(
  ctx: AuthContext,
  providerRaw: string,
  input: z.infer<typeof saveProviderKeySchema>,
  explicitOrgId?: string,
) {
  const provider = providerRaw.toLowerCase();
  if (provider !== 'gemini') {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Gemini is the only supported AI provider.');
  }

  if (!('action' in input)) {
    const keys = splitKeyList(input.apiKey).slice(0, MAX_USER_GEMINI_KEYS);
    if (!keys.length) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Provide at least one valid Gemini API key.');
    }
    return saveEncryptedProviderKey(ctx, provider, keys.join('\n'), explicitOrgId);
  }

  const res = await loadProfileAndSecrets(ctx.uid);
  const orgId = await resolveTargetOrgId(ctx.uid, res, explicitOrgId);

  let existingKeys: string[] = [];
  if (orgId) {
    const orgRow = await loadOrganizationSecretRow(orgId, 'gemini');
    if (orgRow) {
      try {
        existingKeys = splitKeyList(decryptSecret(orgRow, orgId));
      } catch {
        existingKeys = [];
      }
    } else {
      // Lazy migration: seed from legacy per-user org keys on first write.
      const { bundles } = await loadOrgKeyBundles(ctx.uid, res, orgId);
      const merged = mergeOrgGeminiKeys({ callerUid: ctx.uid, bundles, envKeys: [] });
      existingKeys = merged.byokKeys;
    }
  } else {
    const existingRow = (res.userSecretKeys ?? []).find((r) => r.provider === 'gemini');
    if (existingRow) {
      try {
        existingKeys = splitKeyList(decryptSecret(existingRow, ctx.uid));
      } catch {
        existingKeys = [];
      }
    }
  }

  if (input.action === 'add') {
    const incoming = splitKeyList(input.apiKey);
    if (!incoming.length) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Provide a valid Gemini API key to add.');
    }
    const merged = Array.from(new Set([...existingKeys, ...incoming]));
    if (merged.length > MAX_USER_GEMINI_KEYS) {
      throw new ApiError(400, 'VALIDATION_ERROR', `You can configure up to ${MAX_USER_GEMINI_KEYS} Gemini API keys.`);
    }
    return saveEncryptedProviderKey(ctx, provider, merged.join('\n'), orgId || undefined);
  }

  if (input.action === 'remove') {
    if (input.index < 0 || input.index >= existingKeys.length) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Selected API key index is out of range.');
    }
    const remaining = existingKeys.filter((_, idx) => idx !== input.index);
    if (remaining.length === 0) {
      return deleteProviderKey(ctx, provider, orgId || undefined);
    }
    return saveEncryptedProviderKey(ctx, provider, remaining.join('\n'), orgId || undefined);
  }

  if (input.action === 'promote') {
    if (input.index < 1 || input.index >= existingKeys.length) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Selected API key index is out of range.');
    }
    const selected = existingKeys[input.index]!;
    const reordered = [selected, ...existingKeys.filter((_, idx) => idx !== input.index)];
    return saveEncryptedProviderKey(ctx, provider, reordered.join('\n'), orgId || undefined);
  }

  if (input.action === 'reorder') {
    const sortedOrder = [...input.order].sort((a, b) => a - b);
    if (input.order.length !== existingKeys.length || sortedOrder.some((index, position) => index !== position)) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Key order must contain every configured key exactly once.');
    }
    return saveEncryptedProviderKey(ctx, provider, input.order.map((index) => existingKeys[index]!).join('\n'), orgId || undefined);
  }

  throw new ApiError(400, 'VALIDATION_ERROR', 'Unsupported key action.');
}

export async function deleteProviderKey(ctx: AuthContext, providerRaw: string, explicitOrgId?: string) {
  const provider = providerRaw.toLowerCase();
  if (provider !== 'gemini') {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Gemini is the only supported AI provider.');
  }
  const profileRes = await loadProfileAndSecrets(ctx.uid);
  const orgId = await resolveTargetOrgId(ctx.uid, profileRes, explicitOrgId);

  if (orgId) {
    await gqlWrite(
      `mutation ServerDeleteOrgSecret($organizationId: UUID!, $provider: String!) {
        organizationSecretKey_delete(key: { organizationId: $organizationId, provider: $provider })
      }`,
      { organizationId: orgId, provider },
    ).catch(() => undefined);
  }

  // Also clear caller's legacy personal row so delete is clean even before migration.
  await gqlWrite(
    `mutation ServerDeleteSecret($uid: String!, $provider: String!) {
      userSecretKey_delete(key: { userUid: $uid, provider: $provider })
    }`,
    { uid: ctx.uid, provider },
  ).catch(() => undefined);

  if (provider === 'gemini') {
    await gqlWrite(
      `mutation DeleteAiKeyUsage($uid: String!, $provider: String!) {
        userSecretKey_delete(key: { userUid: $uid, provider: $provider })
      }`,
      { uid: ctx.uid, provider: 'gemini_usage_v1' },
    ).catch(() => undefined);
  }

  const targetUids = await resolveTargetUidsForOrgSignal(ctx.uid, orgId || undefined);
  scheduleRealtimeSignal({
    targetUids,
    channels: ['profile'],
    entityType: orgId ? 'organization' : 'profile',
    entityId: orgId || ctx.uid,
    actorUid: ctx.uid,
    source: 'server',
  });
  return { provider, ...(orgId ? { organizationId: orgId } : {}), configured: false };
}

export async function resolveServerAiConfigForUser(
  uid: string,
  overrides: { candidateApiKey?: string; model?: string; organizationId?: string } = {},
): Promise<ResolvedAiExecutionConfig> {
  const res = await loadProfileAndSecrets(uid);
  const candidate = overrides.candidateApiKey?.trim() || '';
  const orgId =
    overrides.organizationId ||
    res.userProfile?.activeOrganizationId ||
    res.organizationMembers?.[0]?.organizationId ||
    '';

  let orgKeys: string[] = [];
  let decryptFailed = false;
  if (orgId && !candidate) {
    const orgRow = await loadOrganizationSecretRow(orgId, 'gemini');
    if (orgRow) {
      try {
        orgKeys = splitKeyList(decryptSecret(orgRow, orgId));
      } catch {
        decryptFailed = true;
      }
    }
  }

  let geminiKeys: string[];
  let byokKeys: string[];
  let keyOwners: Record<string, string>;

  if (orgKeys.length > 0) {
    const candidateKeys = candidate ? splitKeyList(candidate) : [];
    byokKeys = Array.from(new Set([...candidateKeys, ...orgKeys]));
    geminiKeys = Array.from(new Set([...byokKeys, ...envGeminiKeys()]));
    keyOwners = Object.fromEntries(byokKeys.map((k) => [k, uid]));
  } else {
    const secretRow = (res.userSecretKeys ?? []).find((r) => r.provider === 'gemini');
    if (secretRow && !candidate) {
      try {
        decryptSecret(secretRow, uid);
      } catch {
        decryptFailed = true;
      }
    }
    const { bundles } = await loadOrgKeyBundles(uid, res, orgId || undefined);
    const merged = mergeOrgGeminiKeys({
      callerUid: uid,
      bundles: candidate
        ? [{ uid, role: 'member', keys: splitKeyList(candidate) }, ...bundles]
        : bundles,
      envKeys: envGeminiKeys(),
    });
    byokKeys = merged.byokKeys;
    geminiKeys = candidate ? geminiKeyChain(merged.keys.join('\n')) : merged.keys;
    keyOwners = merged.keyOwners;
  }

  if (decryptFailed && geminiKeys.length === 0) {
    throw new ApiError(
      409,
      'CONFLICT',
      'Your saved Gemini key can no longer be read on this server. Please open AI Settings and save your key again.',
    );
  }

  const apiKey = geminiKeys[0] ?? '';
  if (!apiKey) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Configure a Gemini API key in AI settings first.');
  }

  return {
    provider: 'gemini',
    apiKey,
    baseUrl: '',
    transcriptionModel: normalizeGeminiModel(res.userProfile?.aiTranscriptionModel || AI_PROVIDERS.gemini.transcriptionModel),
    analysisModel: normalizeGeminiModel(
      overrides.model || res.userProfile?.aiAnalysisModel || AI_PROVIDERS.gemini.defaultModel,
    ),
    geminiKeys,
    userUid: uid,
    userGeminiKeys: byokKeys,
    keyOwners,
  };
}

export async function probeProviderModels(
  ctx: AuthContext,
  input: z.infer<typeof probeModelsSchema>,
) {
  const cfg = await resolveServerAiConfigForUser(ctx.uid, {
    candidateApiKey: input.candidateApiKey,
  });
  const models = await listProviderModelsServer(cfg);
  return { provider: cfg.provider, models };
}

export async function transcribeAudioServer(
  ctx: AuthContext,
  input: z.infer<typeof transcribeAudioSchema>,
  audioBuffer: Buffer,
  fileName: string,
  mimeType: string,
) {
  if (audioBuffer.length === 0 || audioBuffer.length > 100 * 1024 * 1024) {
    throw new ApiError(413, 'VALIDATION_ERROR', 'Audio must be between 1 byte and 100 MB.');
  }
  const cfg = await resolveServerAiConfigForUser(ctx.uid);
  const transcript = await transcribeBufferServer({
    cfg,
    audioBuffer,
    fileName,
    mimeType,
    language: input.language,
  });
  return { transcript, provider: 'gemini', model: cfg.transcriptionModel };
}

export async function runServerAiAnalyze(
  ctx: AuthContext,
  input: z.infer<typeof analyzeAiSchema>,
) {
  if (input.task === 'test') {
    const cfg = await resolveServerAiConfigForUser(ctx.uid, {
      candidateApiKey: input.candidateApiKey,
      model: input.model,
    });
    const keys = cfg.geminiKeys?.length ? cfg.geminiKeys : [cfg.apiKey];
    const reply = await verifyGeminiKey(keys, cfg.analysisModel, cfg);
    return { reply: reply.slice(0, 60), provider: 'gemini', model: cfg.analysisModel };
  }

  const cfg = await resolveServerAiConfigForUser(ctx.uid);
  const keys = cfg.geminiKeys?.length ? cfg.geminiKeys : [cfg.apiKey];

  if (input.task === 'transcribe_text') {
    const routing = await decideTranscriptRouting({
      keys,
      transcriptText: input.transcriptText,
      requestedLanguage: input.language,
    });
    const modelOverride = routing.useFastModel ? GEMINI_FAST_MODEL : cfg.analysisModel;
    const analysis = await analyzeTranscriptServer({
      cfg,
      transcriptText: input.transcriptText,
      language: routing.detectedLanguage,
      modelOverride,
      thinkingLevel: routing.thinkingLevel,
      context: {
        projectName: input.projectName,
        projectDescription: input.projectDescription,
        leadName: input.leadName,
        existingOverview: input.existingOverview,
      },
    });
    return { analysis, provider: cfg.provider, analysisModel: modelOverride };
  }

  if (input.task === 'convert_transcript') {
    const segments = await convertTranscriptLanguageServer({
      cfg,
      segments: input.segments,
      targetLanguage: input.targetLanguage,
    });
    return { segments };
  }

  if (input.task === 'translate_texts') {
    const items = await translateTextsServer({ cfg, items: input.items, targetLanguage: input.targetLanguage });
    return { items };
  }

  const existingOverview = typeof input.project.overview === 'string' ? input.project.overview : '';
  const latestAnalysisSummary = input.analyses.length ? JSON.stringify(input.analyses[input.analyses.length - 1]) : '';
  const refreshDecision = await decideOverviewRefresh({
    keys,
    existingOverview,
    newAnalysisSummary: latestAnalysisSummary,
  });
  const overview = await generateProjectOverviewServer({
    cfg,
    project: input.project,
    analyses: input.analyses,
    modelOverride: refreshDecision.needsUpdate ? cfg.analysisModel : GEMINI_FAST_MODEL,
    thinkingLevel: refreshDecision.needsUpdate ? 'low' : 'minimal',
  });
  return { overview };
}
