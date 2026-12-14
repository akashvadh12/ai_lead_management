'use client';

import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';

import { createAssetLoader, docAssetIds } from '@/lib/pdfdoc/editor/assets';
import { AutoSaver, type SaveSnapshot } from '@/lib/pdfdoc/editor/autosave';
import type { DocumentPersistence, DocumentRecord } from '@/lib/pdfdoc/editor/persistence';
import { createEditorState, editorReducer, type EditorAction, type EditorState } from '@/lib/pdfdoc/editor/state';
import type { PageDoc } from '@/lib/pdfdoc/types';

const reducer = (state: EditorState, action: EditorAction) => editorReducer(state, action);

/** Editor state + undo history, debounced auto-save, and authenticated image loading. */
export function useDocumentEditor(persistence: DocumentPersistence, initial: DocumentRecord, readOnly: boolean) {
  const [state, dispatch] = useReducer(reducer, initial.doc, createEditorState);
  const [save, setSave] = useState<SaveSnapshot>({ status: 'saved', revision: initial.revision, savedAt: initial.updatedAt, error: null });
  const saveRef = useRef(save);

  const saverRef = useRef<AutoSaver | null>(null);
  /** The document known to be stored on the server (skips saving right after load / restore). */
  const persistedRef = useRef<PageDoc | null>(initial.doc);
  const latestDocRef = useRef(state.doc);
  useEffect(() => {
    saveRef.current = save;
    latestDocRef.current = state.doc;
  });

  useEffect(() => {
    const current = saveRef.current;
    const saver = new AutoSaver(current.revision, current.savedAt, {
      save: (doc, base) => persistence.save(doc, base),
      onChange: setSave,
    });
    saverRef.current = saver;
    // Re-queue edits that were not saved yet (e.g. React re-mounting the editor in development).
    if (!readOnly && latestDocRef.current !== persistedRef.current && current.status !== 'saved' && current.status !== 'conflict') {
      saver.schedule(latestDocRef.current);
    }
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!saver.hasUnsaved) return;
      void saver.flush();
      e.preventDefault();
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      void saver.flush().finally(() => saver.dispose());
      if (saverRef.current === saver) saverRef.current = null;
    };
  }, [persistence, readOnly]);

  useEffect(() => {
    if (readOnly) return;
    if (state.doc === persistedRef.current) return;
    persistedRef.current = null;
    saverRef.current?.schedule(state.doc);
  }, [state.doc, readOnly]);

  // Images
  const assets = useMemo(() => createAssetLoader(persistence), [persistence]);
  const [assetVersion, setAssetVersion] = useState(0);
  const assetKey = docAssetIds(state.doc).join('|');
  useEffect(() => {
    if (assetKey) assets.ensure(assetKey.split('|'), () => setAssetVersion((v) => v + 1));
  }, [assetKey, assets]);
  useEffect(() => () => assets.dispose(), [assets]);
  // A new function whenever images load, so memoised page HTML re-renders with them.
  const resolveAsset = useMemo(() => {
    const version = assetVersion;
    return (id: string) => (version >= 0 ? assets.get(id) : undefined);
  }, [assets, assetVersion]);
  const refreshAssets = useCallback(() => setAssetVersion((v) => v + 1), []);

  /** Replaces the document with a stored one (restore / reload) without saving it again. */
  const applyRecord = useCallback((record: DocumentRecord) => {
    persistedRef.current = record.doc;
    saverRef.current?.reset(record.revision, record.updatedAt);
    dispatch({ type: 'replaceDoc', doc: record.doc, resetHistory: true });
  }, []);

  const flush = useCallback(() => saverRef.current?.flush() ?? Promise.resolve(), []);
  /** The latest saved revision (current even right after [flush], before React re-renders). */
  const savedRevision = useCallback(() => saverRef.current?.state.revision ?? null, []);

  return { state, dispatch, save, flush, savedRevision, applyRecord, assets, resolveAsset, refreshAssets };
}
