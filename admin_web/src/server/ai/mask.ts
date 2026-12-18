import { maskSecret } from '../crypto/secrets.ts';
import type { AiProviderKey } from '../../lib/ai/types.ts';
import { splitKeyList } from './gemini/key-chain.ts';

export const ALLOWED_AI_PROVIDERS: readonly AiProviderKey[] = ['gemini'];

export type MaskedKeySource = 'personal' | 'organization' | 'server';

export interface MaskedProviderKeyInfo {
  configured: boolean;
  masked: string;
  maskedList: string[];
  keyCount: number;
  personalKeyCount?: number;
  sharedKeyCount?: number;
  manageableKeyCount?: number;
  keySources?: MaskedKeySource[];
  keyVersion: number;
  updatedAt?: string;
  keyUsage?: Array<{ status: 'unused' | 'used' | 'rate_limited'; lastUsedAt?: string; rateLimitedAt?: string }>;
}

export interface MaskedAiSettingsResponse {
  provider: AiProviderKey;
  transcriptionModel: string;
  analysisModel: string;
  organizationId?: string;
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
    source?: MaskedKeySource;
  }>;
}): MaskedAiSettingsResponse {
  const provider = ALLOWED_AI_PROVIDERS.includes(input.provider as AiProviderKey)
    ? (input.provider as AiProviderKey)
    : 'gemini';

  const keys = {} as Record<AiProviderKey, MaskedProviderKeyInfo>;
  for (const p of ALLOWED_AI_PROVIDERS) {
    keys[p] = {
      configured: false,
      masked: '',
      maskedList: [],
      keyCount: 0,
      personalKeyCount: 0,
      sharedKeyCount: 0,
      keySources: [],
      keyVersion: 1,
    };
  }

  const perProvider = new Map<
    AiProviderKey,
    {
      seen: Set<string>;
      maskedList: string[];
      keySources: MaskedKeySource[];
      personalKeyCount: number;
      sharedKeyCount: number;
      keyVersion: number;
      updatedAt?: string;
    }
  >();

  for (const row of input.decryptedKeys) {
    if (!ALLOWED_AI_PROVIDERS.includes(row.provider as AiProviderKey)) continue;
    const p = row.provider as AiProviderKey;
    const source: MaskedKeySource = row.source ?? 'personal';
    const rawKeys = splitKeyList(row.plaintext);
    let acc = perProvider.get(p);
    if (!acc) {
      acc = {
        seen: new Set<string>(),
        maskedList: [],
        keySources: [],
        personalKeyCount: 0,
        sharedKeyCount: 0,
        keyVersion: row.keyVersion,
        updatedAt: row.updatedAt,
      };
      perProvider.set(p, acc);
    }
    for (const k of rawKeys) {
      if (acc.seen.has(k)) continue;
      const m = maskSecret(k);
      if (!m) continue;
      acc.seen.add(k);
      acc.maskedList.push(m);
      acc.keySources.push(source);
      if (source === 'personal') acc.personalKeyCount++;
      else if (source === 'organization') acc.sharedKeyCount++;
    }
    if (row.updatedAt && (!acc.updatedAt || row.updatedAt > acc.updatedAt)) {
      acc.updatedAt = row.updatedAt;
    }
  }

  for (const [p, acc] of perProvider.entries()) {
    keys[p] = {
      configured: acc.maskedList.length > 0,
      masked: acc.maskedList[0] ?? '',
      maskedList: acc.maskedList,
      keyCount: acc.maskedList.length,
      personalKeyCount: acc.personalKeyCount,
      sharedKeyCount: acc.sharedKeyCount,
      keySources: acc.keySources,
      keyVersion: acc.keyVersion,
      ...(acc.updatedAt ? { updatedAt: acc.updatedAt } : {}),
    };
  }

  return {
    provider,
    transcriptionModel: input.transcriptionModel,
    analysisModel: input.analysisModel,
    keys,
  };
}
