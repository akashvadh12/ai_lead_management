import { apiDelete, apiGet, apiPatch, apiPut } from '@/lib/api/client';
import { AI_PROVIDERS, type AiProviderKey, type AiSettingsState } from './types';

export interface MaskedKeyMeta {
  configured: boolean;
  masked: string;
  keyVersion: number;
  updatedAt?: string;
}

export interface MaskedAiSettings extends AiSettingsState {
  maskedKeys: Partial<Record<AiProviderKey, MaskedKeyMeta>>;
}

export function defaultAiSettings(): MaskedAiSettings {
  return {
    provider: 'gemini',
    apiKeys: {},
    maskedKeys: {},
    baseUrl: '',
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

export async function syncAiSettingsFromSql(): Promise<MaskedAiSettings> {
  try {
    const res = await apiGet<{
      provider: AiProviderKey;
      baseUrl: string;
      transcriptionModel: string;
      analysisModel: string;
      keys: Record<AiProviderKey, MaskedKeyMeta>;
    }>('/ai/settings');
    const provider = res.provider in AI_PROVIDERS ? res.provider : 'gemini';
    const meta = AI_PROVIDERS[provider];
    cachedSettings = {
      provider,
      apiKeys: {},
      maskedKeys: res.keys ?? {},
      baseUrl: res.baseUrl || meta.defaultBaseUrl,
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
): Promise<MaskedAiSettings> {
  await apiPatch('/ai/settings', {
    provider: next.provider,
    baseUrl: next.baseUrl,
    transcriptionModel: next.transcriptionModel,
    analysisModel: next.analysisModel,
  });

  const clean = candidateKey?.trim() || '';
  if (clean) {
    await apiPut(`/ai/keys/${next.provider}`, { apiKey: clean });
  }
  return syncAiSettingsFromSql();
}

export async function deleteAiApiKey(provider: AiProviderKey): Promise<MaskedAiSettings> {
  await apiDelete(`/ai/keys/${provider}`);
  return syncAiSettingsFromSql();
}

export function hasConfiguredApiKey(settings: MaskedAiSettings, provider = settings.provider): boolean {
  return Boolean(settings.maskedKeys[provider]?.configured);
}
