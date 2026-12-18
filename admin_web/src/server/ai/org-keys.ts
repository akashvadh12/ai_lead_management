import { buildKeyChain } from './gemini/key-chain.ts';

export interface OrgMemberKeyBundle {
  uid: string;
  role: string;
  isOwner?: boolean;
  joinedAt?: string;
  keys: string[];
}

export interface MergedOrgGeminiKeys {
  /** Ordered unique keys: caller -> org owner -> admins/managers -> other members -> env backup. */
  keys: string[];
  /** Caller's own keys only. */
  personalKeys: string[];
  /** Keys inherited from other org members (excluding caller's own keys). */
  orgSharedKeys: string[];
  /** All BYOK keys (personal + orgSharedKeys), excluding env backup. */
  byokKeys: string[];
  /** Map from raw key -> owning userUid (only for BYOK keys). */
  keyOwners: Record<string, string>;
}

const ROLE_PRIORITY: Record<string, number> = {
  owner: 0,
  admin: 1,
  manager: 2,
};

function priorityOf(bundle: OrgMemberKeyBundle, callerUid: string): number {
  if (bundle.uid === callerUid) return -1;
  if (bundle.isOwner || bundle.role === 'owner') return 0;
  return ROLE_PRIORITY[bundle.role] ?? 3;
}

/**
 * Merges Gemini BYOK keys across an organization's active members plus platform
 * env backup keys. Priority: caller -> org owner -> admin/manager -> member -> env.
 */
export function mergeOrgGeminiKeys(opts: {
  callerUid: string;
  bundles: OrgMemberKeyBundle[];
  envKeys?: string[];
}): MergedOrgGeminiKeys {
  const ordered = [...opts.bundles].sort((a, b) => {
    const diff = priorityOf(a, opts.callerUid) - priorityOf(b, opts.callerUid);
    if (diff !== 0) return diff;
    return (a.joinedAt ?? '').localeCompare(b.joinedAt ?? '');
  });

  const personalKeys: string[] = [];
  const orgSharedKeys: string[] = [];
  const keyOwners: Record<string, string> = {};
  const seen = new Set<string>();

  for (const bundle of ordered) {
    const isCaller = bundle.uid === opts.callerUid;
    for (const raw of bundle.keys) {
      const k = raw.trim();
      if (!k) continue;
      if (isCaller) {
        if (!personalKeys.includes(k)) personalKeys.push(k);
      } else if (!seen.has(k)) {
        orgSharedKeys.push(k);
      }
      if (!seen.has(k)) {
        seen.add(k);
        keyOwners[k] = bundle.uid;
      }
    }
  }

  const byokKeys = buildKeyChain(personalKeys, orgSharedKeys);
  const keys = buildKeyChain(byokKeys, opts.envKeys ?? []);

  return { keys, personalKeys, orgSharedKeys, byokKeys, keyOwners };
}
