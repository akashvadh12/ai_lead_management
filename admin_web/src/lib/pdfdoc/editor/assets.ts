'use client';

/**
 * Loads uploaded document images for the editor and the printer. Asset URLs are API routes that
 * need the signed-in user, so images are fetched with the auth token and shown as blob URLs;
 * printing inlines them as data URLs so the print frame never waits on the network.
 */

import { auth } from '@/app/firebase';
import type { PageDoc } from '../types.ts';
import type { DocumentPersistence } from './persistence.ts';

async function fetchBlob(url: string): Promise<Blob> {
  const headers = new Headers();
  const user = auth.currentUser;
  if (user) headers.set('Authorization', `Bearer ${await user.getIdToken()}`);
  const res = await fetch(url, { headers, credentials: 'same-origin' });
  if (!res.ok) throw new Error(`Could not load the image (${res.status}).`);
  return res.blob();
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

/** Every uploaded asset id used by [doc]. */
export function docAssetIds(doc: PageDoc): string[] {
  const ids = new Set<string>();
  for (const p of doc.pages) for (const el of p.elements) if (el.type === 'image' && el.src.kind === 'asset') ids.add(el.src.assetId);
  if (doc.theme.logo?.kind === 'asset') ids.add(doc.theme.logo.assetId);
  return [...ids];
}

export interface AssetLoader {
  /** Display URL when already loaded (blob/data URL). */
  get(assetId: string): string | undefined;
  /** Loads the given assets; calls [onLoaded] once new ones are ready. */
  ensure(assetIds: ReadonlyArray<string>, onLoaded: () => void): void;
  /** Registers a just-uploaded image so it shows without a round trip. */
  put(assetId: string, url: string): void;
  /** Data URLs for printing. */
  dataUrls(doc: PageDoc): Promise<Record<string, string>>;
  /** The image file itself (e.g. to copy it into another document). */
  blob(assetId: string): Promise<Blob>;
  dispose(): void;
}

export function createAssetLoader(persistence: DocumentPersistence): AssetLoader {
  const urls = new Map<string, string>();
  const blobs = new Map<string, Blob>();
  const loading = new Set<string>();
  const failed = new Set<string>();
  const owned: string[] = [];

  async function load(assetId: string): Promise<void> {
    const src = persistence.assetUrl(assetId);
    if (!src) throw new Error('Unknown image.');
    if (src.startsWith('data:') || src.startsWith('blob:')) {
      urls.set(assetId, src);
      return;
    }
    const blob = await fetchBlob(src);
    blobs.set(assetId, blob);
    const url = URL.createObjectURL(blob);
    owned.push(url);
    urls.set(assetId, url);
  }

  return {
    get: (assetId) => urls.get(assetId),
    put(assetId, url) {
      urls.set(assetId, url);
    },
    ensure(assetIds, onLoaded) {
      const todo = assetIds.filter((id) => !urls.has(id) && !loading.has(id) && !failed.has(id));
      if (!todo.length) return;
      for (const id of todo) loading.add(id);
      void Promise.allSettled(
        todo.map((id) =>
          load(id).catch(() => {
            failed.add(id);
          }),
        ),
      ).then(() => {
        for (const id of todo) loading.delete(id);
        onLoaded();
      });
    },
    async blob(assetId) {
      const known = blobs.get(assetId);
      if (known) return known;
      const src = urls.get(assetId) ?? persistence.assetUrl(assetId);
      if (!src) throw new Error('Unknown image.');
      const blob = src.startsWith('blob:') || src.startsWith('data:') ? await (await fetch(src)).blob() : await fetchBlob(src);
      blobs.set(assetId, blob);
      return blob;
    },
    async dataUrls(doc) {
      const out: Record<string, string> = {};
      await Promise.all(
        docAssetIds(doc).map(async (id) => {
          try {
            const known = urls.get(id);
            if (known?.startsWith('data:')) {
              out[id] = known;
              return;
            }
            let blob = blobs.get(id);
            if (!blob) {
              const src = known ?? persistence.assetUrl(id);
              if (!src) return;
              blob = await fetchBlob(src);
              blobs.set(id, blob);
            }
            out[id] = await blobToDataUrl(blob);
          } catch {
            // Missing image: printed without it.
          }
        }),
      );
      return out;
    },
    /** Frees blob URLs; the loader stays usable and reloads images on the next `ensure`. */
    dispose() {
      for (const u of owned) URL.revokeObjectURL(u);
      owned.length = 0;
      urls.clear();
      failed.clear();
    },
  };
}
