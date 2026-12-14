'use client';

import { useCallback, useEffect, useState } from 'react';

import { subscribeSyncEvent } from '@/lib/sqlSync';

export function useRemoteEntityConflict({
  active,
  entityType,
  entityId,
  dirty,
}: {
  active: boolean;
  entityType: string;
  entityId: string | null | undefined;
  dirty: boolean;
}) {
  const scopeKey = active && entityId ? `${entityType}:${entityId}` : null;
  const [conflictKey, setConflictKey] = useState<string | null>(null);

  useEffect(() => {
    if (!scopeKey || !entityId) return;
    return subscribeSyncEvent((ev) => {
      if (ev.entityType === entityType && ev.entityId === entityId && dirty) {
        setConflictKey(scopeKey);
      }
    });
  }, [scopeKey, entityType, entityId, dirty]);

  const clearRemoteUpdate = useCallback(() => {
    setConflictKey(null);
  }, []);

  return {
    hasRemoteUpdate: Boolean(scopeKey && dirty && conflictKey === scopeKey),
    clearRemoteUpdate,
  };
}
