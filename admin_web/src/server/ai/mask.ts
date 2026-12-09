import { maskSecret } from '../crypto/secrets.ts';
import type { AiProviderKey } from '../../lib/ai/types.ts';

export const ALLOWED_AI_PROVIDERS: readonly AiProviderKey[] = [
  'gemini',
  'openai',
  'anthropic',
  'groq',
  'grok',
  'custom',
];

export interface MaskedProviderKeyInfo {
  configured: boolean;
  masked: string;
  keyVersion: number;
  updatedAt?: string;
}

export interface MaskedAiSettingsResponse {
  provider: AiProviderKey;
  baseUrl: string;
  transcriptionModel: string;
  analysisModel: string;
  speechModel: string;
  keys: Record<AiProviderKey, MaskedProviderKeyInfo>;
}

export function buildMaskedAiSettings(input: {
  provider: string;
  baseUrl: string;
  transcriptionModel: string;
  analysisModel: string;
  speechModel: string;
  decryptedKeys: Array<{
    provider: string;
    plaintext: string;
    keyVersion: number;
    updatedAt?: string;
  }>;
}): MaskedAiSettingsResponse {
  const provider = ALLOWED_AI_PROVIDERS.includes(input.provider as AiProviderKey)
    ? (input.provider as AiProviderKey)
    : 'gemini';

  const keys = {} as Record<AiProviderKey, MaskedProviderKeyInfo>;
  for (const p of ALLOWED_AI_PROVIDERS) {
    keys[p] = { configured: false, masked: '', keyVersion: 1 };
  }

  for (const row of input.decryptedKeys) {
    if (!ALLOWED_AI_PROVIDERS.includes(row.provider as AiProviderKey)) continue;
    const p = row.provider as AiProviderKey;
    const masked = maskSecret(row.plaintext);
    keys[p] = {
      configured: masked.length > 0,
      masked,
      keyVersion: row.keyVersion,
      ...(row.updatedAt ? { updatedAt: row.updatedAt } : {}),
    };
  }

  return {
    provider,
    baseUrl: input.baseUrl,
    transcriptionModel: input.transcriptionModel,
    analysisModel: input.analysisModel,
    speechModel: input.speechModel,
    keys,
  };
}
