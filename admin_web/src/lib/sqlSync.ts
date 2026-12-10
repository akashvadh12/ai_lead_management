type Listener = () => void;

const channels = new Map<string, Set<Listener>>();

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
  for (const name of channelNames) {
    channels.get(name)?.forEach((fn) => fn());
  }
}
