'use client';

import { doc, onSnapshot } from 'firebase/firestore';
import { useEffect, useRef } from 'react';

import { firestore } from '@/app/firebase';
import { diffSyncSignalDoc, type RealtimeChannel, type SyncSignalDoc } from '@/lib/realtime/signals-core';
import {
  emitSyncEvent,
  isRealtimeConnected,
  notifySql,
  setRealtimeConnected,
} from '@/lib/sqlSync';

const DEBOUNCE_MS = 120;
const RESUME_CATCHUP_MS = 25_000;

/**
 * Subscribes to the signed-in user's single Firestore sync signal document
 * (`sync_users/{uid}`) and dispatches channel/entity invalidations to `sqlSync`.
 */
export function useRealtimeSync(uid: string | null, activeOrgId: string | null): void {
  const activeOrgIdRef = useRef<string | null>(activeOrgId);
  const prevDocRef = useRef<SyncSignalDoc | null>(null);
  const lastActivityRef = useRef<number>(0);
  const timerRef = useRef<number | null>(null);
  const pendingChannelsRef = useRef<Set<RealtimeChannel>>(new Set());

  useEffect(() => {
    activeOrgIdRef.current = activeOrgId;
  }, [activeOrgId]);

  useEffect(() => {
    prevDocRef.current = null;
    lastActivityRef.current = Date.now();
    pendingChannelsRef.current.clear();
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    if (!uid) {
      setRealtimeConnected(false);
      return;
    }

    let disposed = false;

    const flushChannels = (meta?: {
      orgId?: string | null;
      entityType?: string | null;
      entityId?: string | null;
      projectId?: string | null;
      actorUid?: string | null;
    }) => {
      if (disposed || !pendingChannelsRef.current.size) return;
      const list = [...pendingChannelsRef.current];
      pendingChannelsRef.current.clear();
      notifySql(...list);
      for (const ch of list) {
        emitSyncEvent({
          channel: ch,
          orgId: meta?.orgId ?? activeOrgIdRef.current,
          entityType: meta?.entityType ?? null,
          entityId: meta?.entityId ?? null,
          projectId: meta?.projectId ?? null,
          actorUid: meta?.actorUid ?? null,
        });
      }
    };

    const unsub = onSnapshot(
      doc(firestore, 'sync_users', uid),
      (snap) => {
        if (disposed) return;
        setRealtimeConnected(true);
        lastActivityRef.current = Date.now();
        const data = snap.exists() ? (snap.data() as SyncSignalDoc) : {};
        const prev = prevDocRef.current;
        prevDocRef.current = data;
        if (!prev) return; // Initial baseline snapshot; components load on mount.

        const diff = diffSyncSignalDoc(prev, data, activeOrgIdRef.current);
        if (!diff.channels.length) return;

        for (const ch of diff.channels) {
          pendingChannelsRef.current.add(ch);
        }
        if (timerRef.current !== null) {
          window.clearTimeout(timerRef.current);
        }
        timerRef.current = window.setTimeout(() => {
          timerRef.current = null;
          flushChannels(diff);
        }, DEBOUNCE_MS);
      },
      () => {
        if (!disposed) {
          setRealtimeConnected(false);
        }
      },
    );

    const onWake = () => {
      if (document.visibilityState && document.visibilityState !== 'visible') return;
      const stale = Date.now() - lastActivityRef.current > RESUME_CATCHUP_MS;
      if (!isRealtimeConnected() || stale) {
        lastActivityRef.current = Date.now();
        notifySql(
          'meetings',
          'analyses',
          'projects',
          'plans',
          'leads',
          'team',
          'notifications',
          'dashboard',
          'organizations',
        );
      }
    };

    window.addEventListener('online', onWake);
    document.addEventListener('visibilitychange', onWake);

    return () => {
      disposed = true;
      unsub();
      setRealtimeConnected(false);
      window.removeEventListener('online', onWake);
      document.removeEventListener('visibilitychange', onWake);
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [uid]);
}
