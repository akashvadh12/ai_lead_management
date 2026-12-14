import { maskSecret } from '../crypto/secrets.ts';
import type { AiProviderKey } from '../../lib/ai/types.ts';
import { splitKeyList } from './gemini/key-chain.ts';

export const ALLOWED_AI_PROVIDERS: readonly AiProviderKey[] = ['gemini'];

export interface MaskedProviderKeyInfo {
  configured: boolean;
  masked: string;
  maskedList: string[];
  keyCount: number;
  keyVersion: number;
  updatedAt?: string;
  keyUsage?: Array<{ status: 'unused' | 'used' | 'rate_limited'; lastUsedAt?: string; rateLimitedAt?: string }>;
}

export interface MaskedAiSettingsResponse {
  provider: AiProviderKey;
  transcriptionModel: string;
  analysisModel: string;
  keys: Record<AiProviderKey, MaskedProviderKeyInfo>;
}

export function buildMaskedAiSettings(input: {
  provider: string;
  transcriptionModel: string;
  analysisModel: string;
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
    keys[p] = { configured: false, masked: '', maskedList: [], keyCount: 0, keyVersion: 1 };
  }

  for (const row of input.decryptedKeys) {
    if (!ALLOWED_AI_PROVIDERS.includes(row.provider as AiProviderKey)) continue;
    const p = row.provider as AiProviderKey;
    const rawKeys = splitKeyList(row.plaintext);
    const maskedList = rawKeys.map((k) => maskSecret(k)).filter(Boolean);
    const masked = maskedList[0] ?? '';
    keys[p] = {
      configured: maskedList.length > 0,
      masked,
      maskedList,
      keyCount: maskedList.length,
      keyVersion: row.keyVersion,
      ...(row.updatedAt ? { updatedAt: row.updatedAt } : {}),
    };
  }

  return {
    provider,
    transcriptionModel: input.transcriptionModel,
    analysisModel: input.analysisModel,
    keys,
  };
}
