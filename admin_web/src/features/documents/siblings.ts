'use client';

/** Opens other versions of a document and copies content into its client / team sibling. */

import { createApiPersistence } from '@/lib/pdfdoc/editor/api';
import { copyIntoDocument, copySummary, payloadAssetIds, siblingAudience, type CopyPayload } from '@/lib/pdfdoc/editor/copy';
import { RevisionConflictError } from '@/lib/pdfdoc/editor/persistence';
import type { DocLanguage } from '@/lib/pdf/labels';
import type { DocAudience, PageDoc } from '@/lib/pdfdoc/types';
import { openDocumentVariant } from './openers';

export interface CopyToSiblingResult {
  targetId: string;
  targetAudience: DocAudience;
  message: string;
}

/** Opens (building it the first time) the [audience]/[language] version of [doc]. */
export function openVersionOf(orgId: string, doc: PageDoc, projectId: string | null | undefined, audience: DocAudience, language: DocLanguage): Promise<string> {
  return openDocumentVariant({ orgId, scope: doc.scope, projectId, audience, language });
}

/**
 * Copies [payload] into the other audience's document in the same language (created first
 * when it does not exist yet). Images are uploaded again into the target, and a save that
 * races another editor is retried on the latest revision.
 */
export async function copyToSibling(opts: {
  orgId: string;
  doc: PageDoc;
  projectId?: string | null;
  payload: CopyPayload;
  loadAsset: (assetId: string) => Promise<Blob>;
}): Promise<CopyToSiblingResult> {
  const targetAudience = siblingAudience(opts.doc.audience);
  const targetId = await openVersionOf(opts.orgId, opts.doc, opts.projectId, targetAudience, opts.doc.language);
  const target = createApiPersistence(opts.orgId, targetId);

  const assetMap: Record<string, string> = {};
  for (const assetId of payloadAssetIds(opts.payload)) {
    const blob = await opts.loadAsset(assetId);
    const ext = (blob.type.split('/')[1] ?? 'png').replace('jpeg', 'jpg');
    const uploaded = await target.uploadImage(new File([blob], `image.${ext}`, { type: blob.type || 'image/png' }));
    assetMap[assetId] = uploaded.assetId;
  }

  for (let attempt = 0; ; attempt += 1) {
    const record = await target.load();
    const result = copyIntoDocument(record.doc, opts.payload, assetMap);
    try {
      await target.save(result.doc, record.revision);
      return { targetId, targetAudience, message: copySummary(opts.payload, result, targetAudience) };
    } catch (err) {
      if (!(err instanceof RevisionConflictError) || attempt >= 2) throw err;
    }
  }
}
