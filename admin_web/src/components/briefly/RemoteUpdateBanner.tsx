'use client';

import { RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';

import { Button } from '@/components/ui/button';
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

export function RemoteUpdateBanner({
  show,
  onReload,
  label = 'Updated from another device.',
}: {
  show: boolean;
  onReload: () => void;
  label?: string;
}) {
  if (!show) return null;
  return (
    <div
      role="status"
      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/40 bg-amber-50/80 px-3 py-2 text-xs text-amber-900 dark:bg-amber-950/40 dark:text-amber-200"
    >
      <span>{label} Refresh to load the latest changes before saving.</span>
      <Button type="button" size="sm" variant="outline" onClick={onReload}>
        <RefreshCw className="h-3 w-3" /> Refresh latest
      </Button>
    </div>
  );
}
