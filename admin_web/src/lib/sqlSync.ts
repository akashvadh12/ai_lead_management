export interface RealtimeSyncEvent {
  channel: string;
  orgId?: string | null;
  entityType?: string | null;
  entityId?: string | null;
  projectId?: string | null;
  actorUid?: string | null;
}

type Listener = () => void;
type EventListener = (event: RealtimeSyncEvent) => void;
type StatusListener = (connected: boolean) => void;

const channels = new Map<string, Set<Listener>>();
const eventListeners = new Set<EventListener>();
const statusListeners = new Set<StatusListener>();
let realtimeConnected = false;

export function subscribeSql(channel: string, listener: Listener): () => void {
  let set = channels.get(channel);
  if (!set) {
    set = new Set();
    channels.set(channel, set);
  }
  set.add(listener);
  return () => {
    set?.delete(listener);
  };
}

export function notifySql(...channelNames: string[]): void {
  for (const name of new Set(channelNames)) {
    channels.get(name)?.forEach((fn) => fn());
  }
}

export function subscribeSyncEvent(listener: EventListener): () => void {
  eventListeners.add(listener);
  return () => {
    eventListeners.delete(listener);
  };
}

export function emitSyncEvent(event: RealtimeSyncEvent): void {
  eventListeners.forEach((fn) => fn(event));
}

export function isRealtimeConnected(): boolean {
  return realtimeConnected;
}

export function setRealtimeConnected(connected: boolean): void {
  if (realtimeConnected === connected) return;
  realtimeConnected = connected;
  statusListeners.forEach((fn) => fn(connected));
}

export function subscribeRealtimeStatus(listener: StatusListener): () => void {
  statusListeners.add(listener);
  return () => {
    statusListeners.delete(listener);
  };
}
