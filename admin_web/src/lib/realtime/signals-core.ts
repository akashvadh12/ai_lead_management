export const REALTIME_CHANNELS = [
  'meetings',
  'analyses',
  'projects',
  'plans',
  'leads',
  'lead_notes',
  'team',
  'activity',
  'notifications',
  'dashboard',
  'organizations',
  'profile',
] as const;

export type RealtimeChannel = (typeof REALTIME_CHANNELS)[number];

export interface SyncSignalLatest {
  rev: string;
  ts: number;
  orgId: string | null;
  channels: RealtimeChannel[];
  entityType?: string | null;
  entityId?: string | null;
  projectId?: string | null;
  actorUid?: string | null;
  source?: string | null;
}

export interface SyncSignalDoc {
  updatedAt?: number;
  global?: Partial<Record<RealtimeChannel, number>>;
  orgs?: Record<string, Partial<Record<RealtimeChannel, number>>>;
  latest?: SyncSignalLatest;
}

export interface PublishRealtimeSignalInput {
  organizationId?: string | null;
  channels: RealtimeChannel[];
  targetUids?: string[];
  entityType?: string | null;
  entityId?: string | null;
  projectId?: string | null;
  actorUid?: string | null;
  source?: string | null;
}

export interface SyncSignalDiff {
  channels: RealtimeChannel[];
  rev: string | null;
  orgId: string | null;
  entityType: string | null;
  entityId: string | null;
  projectId: string | null;
  actorUid: string | null;
}

const GLOBAL_ONLY_CHANNELS = new Set<RealtimeChannel>(['profile']);

let lastIssuedTs = 0;

/** Returns a strictly increasing epoch timestamp within the process. */
export function nextSignalTimestamp(now = Date.now()): number {
  lastIssuedTs = Math.max(now, lastIssuedTs + 1);
  return lastIssuedTs;
}

/** Maps an audited ActivityLog entity/action onto the affected UI sync channels. */
export function channelsForActivity(entityType: string, action = ''): RealtimeChannel[] {
  const out = new Set<RealtimeChannel>(['activity']);
  switch (entityType) {
    case 'meeting':
      out.add('meetings');
      out.add('dashboard');
      break;
    case 'analysis':
      out.add('analyses');
      out.add('meetings');
      out.add('projects');
      break;
    case 'lead':
      out.add('leads');
      out.add('dashboard');
      break;
    case 'project':
      out.add('projects');
      out.add('dashboard');
      break;
    case 'plan':
      out.add('plans');
      out.add('projects');
      break;
    case 'member':
    case 'role':
      out.add('team');
      out.add('organizations');
      out.add('dashboard');
      break;
    case 'invitation':
      out.add('team');
      out.add('organizations');
      break;
    case 'organization':
      out.add('organizations');
      out.add('dashboard');
      break;
    default:
      break;
  }
  if (action.includes('note')) out.add('lead_notes');
  if (action.includes('sent') || action.includes('deliver')) out.add('notifications');
  return [...out];
}

/** Builds a Firestore `{ merge: true }` signal payload containing zero PII. */
export function buildSignalMergePayload(
  input: PublishRealtimeSignalInput,
  ts: number,
  rev: string,
): SyncSignalDoc & { latest: SyncSignalLatest } {
  const uniqueChannels = Array.from(new Set(input.channels));
  const globalMap: Partial<Record<RealtimeChannel, number>> = {};
  const orgMap: Partial<Record<RealtimeChannel, number>> = {};
  const orgId = input.organizationId ? String(input.organizationId) : null;

  for (const ch of uniqueChannels) {
    if (!orgId || GLOBAL_ONLY_CHANNELS.has(ch)) {
      globalMap[ch] = ts;
    } else {
      orgMap[ch] = ts;
    }
  }

  const latest: SyncSignalLatest = {
    rev,
    ts,
    orgId,
    channels: uniqueChannels,
    entityType: input.entityType ?? null,
    entityId: input.entityId ?? null,
    projectId: input.projectId ?? null,
    actorUid: input.actorUid ?? null,
    source: input.source ?? null,
  };

  const doc: SyncSignalDoc & { latest: SyncSignalLatest } = {
    updatedAt: ts,
    latest,
  };
  if (Object.keys(globalMap).length > 0) doc.global = globalMap;
  if (orgId && Object.keys(orgMap).length > 0) doc.orgs = { [orgId]: orgMap };
  return doc;
}

/** Compares two snapshots of `sync_users/{uid}` and returns changed channels for `activeOrgId`. */
export function diffSyncSignalDoc(
  prev: SyncSignalDoc | null,
  next: SyncSignalDoc | null,
  activeOrgId: string | null,
): SyncSignalDiff {
  const empty: SyncSignalDiff = {
    channels: [],
    rev: next?.latest?.rev ?? null,
    orgId: next?.latest?.orgId ?? null,
    entityType: next?.latest?.entityType ?? null,
    entityId: next?.latest?.entityId ?? null,
    projectId: next?.latest?.projectId ?? null,
    actorUid: next?.latest?.actorUid ?? null,
  };
  if (!prev || !next) return empty;

  const changed = new Set<RealtimeChannel>();

  for (const ch of REALTIME_CHANNELS) {
    const nextGlobal = Number(next.global?.[ch] ?? 0);
    const prevGlobal = Number(prev.global?.[ch] ?? 0);
    if (nextGlobal > prevGlobal) changed.add(ch);
  }

  if (activeOrgId) {
    const nextOrg = next.orgs?.[activeOrgId] ?? {};
    const prevOrg = prev.orgs?.[activeOrgId] ?? {};
    for (const ch of REALTIME_CHANNELS) {
      const nextVal = Number(nextOrg[ch] ?? 0);
      const prevVal = Number(prevOrg[ch] ?? 0);
      if (nextVal > prevVal) changed.add(ch);
    }
  }

  if (
    next.latest?.rev &&
    next.latest.rev !== prev.latest?.rev &&
    (!next.latest.orgId || next.latest.orgId === activeOrgId || !activeOrgId)
  ) {
    for (const ch of next.latest.channels ?? []) {
      changed.add(ch);
    }
  }

  return {
    channels: [...changed],
    rev: next.latest?.rev ?? null,
    orgId: next.latest?.orgId ?? null,
    entityType: next.latest?.entityType ?? null,
    entityId: next.latest?.entityId ?? null,
    projectId: next.latest?.projectId ?? null,
    actorUid: next.latest?.actorUid ?? null,
  };
}

export async function publishRealtimeSignalCore(
  input: PublishRealtimeSignalInput,
  deps: {
    listOrgMemberUids: (orgId: string) => Promise<string[]>;
    writeBatch: (items: Array<{ uid: string; payload: SyncSignalDoc }>) => Promise<void>;
    logWarn: (message: string, detail?: unknown) => void;
    makeRev?: () => string;
    batchSize?: number;
  },
): Promise<void> {
  if (!input.channels.length) return;
  try {
    const targetSet = new Set<string>();
    for (const uid of input.targetUids ?? []) {
      if (uid) targetSet.add(uid);
    }
    if (input.organizationId) {
      const memberUids = await deps.listOrgMemberUids(input.organizationId);
      for (const uid of memberUids) {
        if (uid) targetSet.add(uid);
      }
    }
    if (!targetSet.size) return;

    const ts = nextSignalTimestamp();
    const rev = deps.makeRev ? deps.makeRev() : `${ts}-${Math.random().toString(36).slice(2, 10)}`;
    const payload = buildSignalMergePayload(input, ts, rev);

    const targets = [...targetSet];
    const chunkSize = Math.max(1, deps.batchSize ?? 450);
    for (let i = 0; i < targets.length; i += chunkSize) {
      const slice = targets.slice(i, i + chunkSize).map((uid) => ({ uid, payload }));
      await deps.writeBatch(slice);
    }
  } catch (err) {
    deps.logWarn('Realtime sync signal skipped', err instanceof Error ? err.message : err);
  }
}
