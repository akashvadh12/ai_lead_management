import { httpsCallable } from 'firebase/functions';

import { auth, dataConnect, functions } from '@/app/firebase';
import { getMyProfile, updateMyPreferences } from '@/dataconnect-generated';
import { AI_PROVIDERS, type AiProviderKey, type AiSettingsState } from './types';

export function defaultAiSettings(): AiSettingsState {
  const envGeminiKey = (import.meta.env.VITE_GEMINI_API_KEY as string | undefined)?.trim() ?? '';
  return {
    provider: 'gemini',
    apiKeys: envGeminiKey ? { gemini: envGeminiKey } : {},
    baseUrl: '',
    transcriptionModel: AI_PROVIDERS.gemini.defaultModel,
    analysisModel: AI_PROVIDERS.gemini.defaultModel,
  };
}

let cachedSettings: AiSettingsState = defaultAiSettings();

export function loadAiSettings(): AiSettingsState {
  return cachedSettings;
}

export function clearAiSettingsCache(): void {
  cachedSettings = defaultAiSettings();
}

export async function syncAiSettingsFromSql(): Promise<AiSettingsState> {
  if (!auth.currentUser) return cachedSettings;
  try {
    const [profRes, keysRes] = await Promise.all([
      getMyProfile(dataConnect),
      httpsCallable<Record<string, never>, { keys: Record<string, string> }>(
        functions,
        'getDecryptedApiKeys',
      )({}),
    ]);
    const p = profRes.data.userProfile;
    const provider =
      p?.aiProvider && p.aiProvider in AI_PROVIDERS ? (p.aiProvider as AiProviderKey) : 'gemini';
    const meta = AI_PROVIDERS[provider];
    const defaults = defaultAiSettings();
    cachedSettings = {
      provider,
      apiKeys: { ...defaults.apiKeys, ...(keysRes.data.keys ?? {}) },
      baseUrl: p?.aiBaseUrl ?? meta.defaultBaseUrl,
      transcriptionModel: p?.aiTranscriptionModel || meta.defaultModel,
      analysisModel: p?.aiAnalysisModel || meta.defaultModel,
    };
  } catch {}
  return cachedSettings;
}

export async function saveAiSettings(next: AiSettingsState): Promise<void> {
  cachedSettings = next;
  if (!auth.currentUser) return;
  await updateMyPreferences(dataConnect, {
    aiProvider: next.provider,
    aiBaseUrl: next.baseUrl,
    aiTranscriptionModel: next.transcriptionModel,
    aiAnalysisModel: next.analysisModel,
  });

  for (const [prov, key] of Object.entries(next.apiKeys)) {
    const clean = (key ?? '').trim();
    if (clean) {
      await httpsCallable(functions, 'saveUserApiKey')({ provider: prov, apiKey: clean });
    }
  }
}

export async function deleteAiApiKey(provider: AiProviderKey): Promise<void> {
  cachedSettings = {
    ...cachedSettings,
    apiKeys: { ...cachedSettings.apiKeys, [provider]: '' },
  };
  if (!auth.currentUser) return;
  await httpsCallable(functions, 'deleteUserApiKey')({ provider });
}

export function getActiveApiKey(settings: AiSettingsState): string {
  return (settings.apiKeys[settings.provider] ?? '').trim();
}
