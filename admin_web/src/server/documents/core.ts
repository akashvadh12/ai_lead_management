/**
 * Editable PDF document logic, independent of auth and storage wiring (pure enough to test).
 * The service file adds tenant/permission checks and picks the store.
 */

import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { safeParsePageDoc, type PageDoc } from '../../lib/pdfdoc/types.ts';
import { ApiError } from '../http/errors.ts';
import type { DocumentStore, PdfDocumentRow } from './store.ts';

export const MAX_DOCUMENT_BYTES = 3 * 1024 * 1024;
export const MAX_ASSET_BYTES = 10 * 1024 * 1024;
export const ASSET_TYPES: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif' };

export const createDocumentSchema = z.object({
  scopeKind: z.enum(['project', 'meeting', 'plan']),
  scopeId: z.string().trim().min(1).max(120),
  projectId: z.string().trim().max(120).nullable().optional(),
  audience: z.enum(['client', 'team']),
  language: z.enum(['en', 'hi', 'hinglish']),
  content: z.unknown(),
});

export const saveDocumentSchema = z.object({
  baseRevision: z.number().int().positive(),
  content: z.unknown(),
});

export const findDocumentSchema = z.object({
  scopeKind: z.enum(['project', 'meeting', 'plan']),
  scopeId: z.string().trim().min(1).max(120),
  audience: z.enum(['client', 'team']).optional(),
  language: z.enum(['en', 'hi', 'hinglish']).optional(),
});

export const assetUploadSchema = z.object({
  contentType: z.string().refine((t) => t in ASSET_TYPES, 'Only PNG, JPEG, WebP or GIF images can be added.'),
  bytes: z.number().int().positive().max(MAX_ASSET_BYTES, 'Images can be up to 10 MB.'),
});

export function validateContent(raw: unknown): PageDoc {
  const size = JSON.stringify(raw ?? null).length;
  if (size > MAX_DOCUMENT_BYTES) throw new ApiError(413 as number, 'VALIDATION_ERROR', 'This document is too large to save (max 3 MB). Use smaller images.');
  const parsed = safeParsePageDoc(raw);
  if (!parsed.success) throw new ApiError(400, 'VALIDATION_ERROR', 'The document is not valid.', parsed.error.issues.slice(0, 5));
  return parsed.data;
}

export function serializeDocument(row: PdfDocumentRow) {
  return {
    id: row.id,
    organizationId: row.organizationId,
    projectId: row.projectId,
    scopeKind: row.scopeKind,
    scopeId: row.scopeId,
    audience: row.audience,
    language: row.language,
    title: row.title,
    status: row.status,
    revision: row.revision,
    updatedAt: row.updatedAt,
    createdAt: row.createdAt,
    doc: row.content as PageDoc,
  };
}

export function createDocumentCore(store: DocumentStore) {
  async function load(organizationId: string, id: string): Promise<PdfDocumentRow> {
    const row = await store.get(id);
    if (!row || row.organizationId !== organizationId) throw new ApiError(404, 'NOT_FOUND', 'Document not found.');
    return row;
  }

  return {
    load,
    async find(organizationId: string, q: z.infer<typeof findDocumentSchema>) {
      const rows = await store.findForScope(organizationId, q.scopeKind, q.scopeId);
      return rows.filter((r) => (!q.audience || r.audience === q.audience) && (!q.language || r.language === q.language)).map(serializeDocument);
    },
    /** Opens the existing document for this scope/audience/language, or creates it. */
    async openOrCreate(organizationId: string, uid: string, body: z.infer<typeof createDocumentSchema>) {
      const existing = (await store.findForScope(organizationId, body.scopeKind, body.scopeId)).find((r) => r.audience === body.audience && r.language === body.language);
      if (existing) return { created: false, document: serializeDocument(existing) };
      const doc = validateContent(body.content);
      const row = await store.insert({
        organizationId,
        projectId: body.projectId ?? null,
        scopeKind: body.scopeKind,
        scopeId: body.scopeId,
        audience: body.audience,
        language: body.language,
        title: doc.title || 'Document',
        content: doc,
        uid,
      });
      await store.insertRevision({ documentId: row.id, revision: 1, reason: 'create', restoredFrom: null, content: doc, createdByUid: uid });
      return { created: true, document: serializeDocument(row) };
    },
    async save(organizationId: string, uid: string, id: string, body: z.infer<typeof saveDocumentSchema>) {
      const row = await load(organizationId, id);
      const doc = validateContent(body.content);
      if (row.revision !== body.baseRevision) {
        throw new ApiError(409, 'CONFLICT', 'Someone else saved this document. Reload to see the latest version.', { currentRevision: row.revision });
      }
      const ok = await store.save(id, body.baseRevision, doc.title || row.title, doc, uid);
      if (!ok) {
        const fresh = await store.get(id);
        throw new ApiError(409, 'CONFLICT', 'Someone else saved this document. Reload to see the latest version.', { currentRevision: fresh?.revision });
      }
      const revision = body.baseRevision + 1;
      await store.insertRevision({ documentId: id, revision, reason: 'save', restoredFrom: null, content: doc, createdByUid: uid });
      const saved = await store.get(id);
      return { revision, updatedAt: saved?.updatedAt ?? new Date().toISOString() };
    },
    /**
     * Applies a server-side change (AI sync) on the latest revision and saves it as a new
     * revision with [reason]. [update] returns null when nothing changed (no revision is
     * written). A concurrent save is retried on the fresh revision.
     */
    async applyUpdate(organizationId: string, uid: string, id: string, update: (doc: PageDoc, row: PdfDocumentRow) => Promise<PageDoc | null> | PageDoc | null, reason = 'ai_sync') {
      for (let attempt = 0; attempt < 3; attempt += 1) {
        const row = await load(organizationId, id);
        const current = validateContent(row.content);
        const next = await update(current, row);
        if (!next) return { changed: false as const, revision: row.revision, document: serializeDocument(row) };
        const doc = validateContent(next);
        const ok = await store.save(id, row.revision, doc.title || row.title, doc, uid);
        if (!ok) continue;
        const revision = row.revision + 1;
        await store.insertRevision({ documentId: id, revision, reason, restoredFrom: null, content: doc, createdByUid: uid });
        return { changed: true as const, revision, document: serializeDocument((await store.get(id))!) };
      }
      throw new ApiError(409, 'CONFLICT', 'The document kept changing while syncing. Try again.');
    },
    /** Every document of a scope (all audiences and languages), across the organisation. */
    async listForScope(organizationId: string, scopeKind: string, scopeId: string) {
      return store.findForScope(organizationId, scopeKind, scopeId);
    },
    async listRevisions(organizationId: string, id: string, limit = 50) {
      await load(organizationId, id);
      const rows = await store.listRevisions(id, Math.min(Math.max(limit, 1), 200));
      return rows.map((r) => ({ revision: r.revision, reason: r.reason, restoredFrom: r.restoredFrom, createdAt: r.createdAt, createdBy: r.createdByName ?? r.createdByUid }));
    },
    async getRevision(organizationId: string, id: string, revision: number) {
      await load(organizationId, id);
      const rev = await store.getRevision(id, revision);
      if (!rev) throw new ApiError(404, 'NOT_FOUND', 'Revision not found.');
      return { revision: rev.revision, reason: rev.reason, createdAt: rev.createdAt, doc: rev.content as PageDoc };
    },
    /** Restoring never rewrites history: it saves the old content as a new revision. */
    async restore(organizationId: string, uid: string, id: string, revision: number) {
      const row = await load(organizationId, id);
      const rev = await store.getRevision(id, revision);
      if (!rev) throw new ApiError(404, 'NOT_FOUND', 'Revision not found.');
      const doc = validateContent(rev.content);
      const ok = await store.save(id, row.revision, doc.title || row.title, doc, uid);
      if (!ok) throw new ApiError(409, 'CONFLICT', 'The document changed while restoring. Try again.');
      const next = row.revision + 1;
      await store.insertRevision({ documentId: id, revision: next, reason: 'restore', restoredFrom: revision, content: doc, createdByUid: uid });
      return serializeDocument((await store.get(id))!);
    },
    async createAsset(organizationId: string, id: string, storagePathFor: (fileId: string, ext: string) => string, body: z.infer<typeof assetUploadSchema>) {
      await load(organizationId, id);
      const fileId = randomUUID();
      const storagePath = storagePathFor(fileId, ASSET_TYPES[body.contentType]!);
      return store.insertAsset({ id: store.kind === 'memory' ? fileId : undefined, organizationId, documentId: id, storagePath, contentType: body.contentType, bytes: body.bytes });
    },
    async getAsset(organizationId: string, id: string, assetId: string) {
      const asset = await store.getAsset(assetId);
      if (!asset || asset.organizationId !== organizationId || asset.documentId !== id) throw new ApiError(404, 'NOT_FOUND', 'Image not found.');
      return asset;
    },
  };
}
