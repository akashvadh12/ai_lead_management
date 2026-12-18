import { apiDelete, apiGet, apiPatch, apiPut } from '@/lib/api/client';
import { AI_PROVIDERS, type AiProviderKey, type AiSettingsState } from './types';

export interface MaskedKeyMeta {
  configured: boolean;
  masked: string;
  maskedList?: string[];
  keyCount?: number;
  personalKeyCount?: number;
  sharedKeyCount?: number;
  manageableKeyCount?: number;
  keySources?: Array<'personal' | 'organization' | 'server'>;
  keyVersion: number;
  updatedAt?: string;
  keyUsage?: Array<{ status: 'unused' | 'used' | 'rate_limited'; lastUsedAt?: string; rateLimitedAt?: string }>;
}

export interface MaskedAiSettings extends AiSettingsState {
  organizationId?: string;
  maskedKeys: Partial<Record<AiProviderKey, MaskedKeyMeta>>;
}

export function defaultAiSettings(): MaskedAiSettings {
  return {
    provider: 'gemini',
    apiKeys: {},
    maskedKeys: {},
    transcriptionModel: AI_PROVIDERS.gemini.transcriptionModel,
    analysisModel: AI_PROVIDERS.gemini.defaultModel,
  };
}

let cachedSettings: MaskedAiSettings = defaultAiSettings();

export function loadAiSettings(): MaskedAiSettings {
  return cachedSettings;
}

export function clearAiSettingsCache(): void {
  cachedSettings = defaultAiSettings();
}

function orgQuery(orgId?: string | null): string {
  const clean = orgId?.trim();
  return clean ? `?orgId=${encodeURIComponent(clean)}` : '';
}

export async function syncAiSettingsFromSql(orgId?: string | null): Promise<MaskedAiSettings> {
  try {
    const res = await apiGet<{
      provider: AiProviderKey;
      transcriptionModel: string;
      analysisModel: string;
      organizationId?: string;
      keys: Record<AiProviderKey, MaskedKeyMeta>;
    }>(`/ai/settings${orgQuery(orgId)}`);
    const provider = res.provider in AI_PROVIDERS ? res.provider : 'gemini';
    const meta = AI_PROVIDERS[provider];
    cachedSettings = {
      provider,
      organizationId: res.organizationId,
      apiKeys: {},
      maskedKeys: res.keys ?? {},
      transcriptionModel: res.transcriptionModel || AI_PROVIDERS.gemini.transcriptionModel,
      analysisModel: res.analysisModel || meta.defaultModel,
    };
  } catch {
    // ignore unauthenticated load before session cookie settles
  }
  return cachedSettings;
}

export async function saveAiSettings(
  next: AiSettingsState,
  candidateKey?: string,
  orgId?: string | null,
): Promise<MaskedAiSettings> {
  await apiPatch(`/ai/settings${orgQuery(orgId)}`, {
    provider: next.provider,
    transcriptionModel: next.transcriptionModel,
    analysisModel: next.analysisModel,
  });

  const clean = candidateKey?.trim() || '';
  if (clean) {
    await apiPut(`/ai/keys/${next.provider}${orgQuery(orgId)}`, { action: 'add', apiKey: clean });
  }
  return syncAiSettingsFromSql(orgId);
}

export async function addAiBackupKey(provider: AiProviderKey, apiKey: string, orgId?: string | null): Promise<MaskedAiSettings> {
  await apiPut(`/ai/keys/${provider}${orgQuery(orgId)}`, { action: 'add', apiKey: apiKey.trim() });
  return syncAiSettingsFromSql(orgId);
}

export async function removeAiApiKeyAt(provider: AiProviderKey, index: number, orgId?: string | null): Promise<MaskedAiSettings> {
  await apiPut(`/ai/keys/${provider}${orgQuery(orgId)}`, { action: 'remove', index });
  return syncAiSettingsFromSql(orgId);
}

export async function promoteAiApiKey(provider: AiProviderKey, index: number, orgId?: string | null): Promise<MaskedAiSettings> {
  await apiPut(`/ai/keys/${provider}${orgQuery(orgId)}`, { action: 'promote', index });
  return syncAiSettingsFromSql(orgId);
}

export async function reorderAiApiKeys(provider: AiProviderKey, order: number[], orgId?: string | null): Promise<MaskedAiSettings> {
  await apiPut(`/ai/keys/${provider}${orgQuery(orgId)}`, { action: 'reorder', order });
  return syncAiSettingsFromSql(orgId);
}

export async function deleteAiApiKey(provider: AiProviderKey, orgId?: string | null): Promise<MaskedAiSettings> {
  await apiDelete(`/ai/keys/${provider}${orgQuery(orgId)}`);
  return syncAiSettingsFromSql(orgId);
}

export function hasConfiguredApiKey(settings: MaskedAiSettings, provider = settings.provider): boolean {
  return Boolean(settings.maskedKeys[provider]?.configured);
}
