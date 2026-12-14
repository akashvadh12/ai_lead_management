/**
 * Editable PDF document logic, independent of auth and storage wiring (pure enough to test).
 * The service file adds tenant/permission checks and picks the store.
 */

import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { applyBranding, orgBrandingSchema, validateBranding, type OrgBranding } from '../../lib/pdfdoc/branding.ts';
import { applyTemplate, templateContentFromDoc, templateMetaSchema, type TemplateSummary } from '../../lib/pdfdoc/templates.ts';
import { safeParsePageDoc, type PageDoc } from '../../lib/pdfdoc/types.ts';
import { ApiError } from '../http/errors.ts';
import type { DocumentStore, PdfDocumentRow, PdfTemplateRow } from './store.ts';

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

export const labelRevisionSchema = z.object({
  /** Empty or null removes the name. */
  label: z.string().trim().max(80, 'Version names can be up to 80 characters.').nullable(),
});

export const createTemplateSchema = templateMetaSchema.extend({ content: z.unknown() });
export const updateTemplateSchema = templateMetaSchema.partial();

const newId = (prefix: string) => `${prefix}_${randomUUID().slice(0, 12)}`;

export function templateSummary(t: PdfTemplateRow): TemplateSummary {
  return {
    id: t.id,
    name: t.name,
    description: t.description,
    audience: t.audience === 'client' || t.audience === 'team' ? t.audience : null,
    isDefault: t.isDefault,
    pageCount: t.pageCount,
    createdBy: t.createdByName ?? t.createdByUid,
    updatedAt: t.updatedAt,
  };
}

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

  /** The organisation's saved branding (null when never saved or invalid). */
  async function branding(organizationId: string): Promise<OrgBranding | null> {
    const row = await store.getBranding(organizationId);
    const parsed = row ? orgBrandingSchema.safeParse(row.branding) : null;
    return parsed?.success ? parsed.data : null;
  }

  /** The default template for new documents of [audience] (an exact audience match wins). */
  async function defaultTemplate(organizationId: string, audience: string): Promise<PdfTemplateRow | null> {
    const list = (await store.listTemplates(organizationId)).filter((t) => t.isDefault && (!t.audience || t.audience === audience));
    const pick = list.find((t) => t.audience === audience) ?? list[0];
    return pick ? store.getTemplate(pick.id) : null;
  }

  /**
   * New documents start with the default template's layout (header & footer, cover) and then the
   * organisation's saved branding on top, so colours, font and logo stay consistent (best effort).
   */
  async function prepareNewDocument(organizationId: string, doc: PageDoc, audience: string): Promise<PageDoc> {
    let out = doc;
    try {
      const tpl = await defaultTemplate(organizationId, audience);
      const parsed = tpl ? safeParsePageDoc(tpl.content) : null;
      if (parsed?.success) out = applyTemplate(out, parsed.data, newId);
      const b = await branding(organizationId);
      if (b) out = applyBranding(out, b, newId);
      return validateContent(out);
    } catch {
      return doc;
    }
  }

  async function loadTemplate(organizationId: string, id: string): Promise<PdfTemplateRow> {
    const t = await store.getTemplate(id);
    if (!t || t.organizationId !== organizationId) throw new ApiError(404, 'NOT_FOUND', 'Template not found.');
    return t;
  }

  /** Only one default per audience. */
  async function clearOtherDefaults(organizationId: string, keepId: string, audience: string | null) {
    for (const t of await store.listTemplates(organizationId)) {
      if (t.id !== keepId && t.isDefault && (t.audience ?? null) === audience) await store.updateTemplate(t.id, { isDefault: false });
    }
  }

  return {
    load,
    branding,
    prepareNewDocument,
    async saveBranding(organizationId: string, uid: string, raw: unknown) {
      let b: OrgBranding;
      try {
        b = validateBranding(raw);
      } catch (err) {
        throw new ApiError(400, 'VALIDATION_ERROR', err instanceof z.ZodError ? (err.issues[0]?.message ?? 'Invalid branding.') : err instanceof Error ? err.message : 'Invalid branding.');
      }
      await store.setBranding(organizationId, b, uid);
      return b;
    },
    async listTemplates(organizationId: string) {
      return (await store.listTemplates(organizationId)).map(templateSummary);
    },
    async getTemplate(organizationId: string, id: string) {
      const t = await loadTemplate(organizationId, id);
      return { ...templateSummary(t), content: t.content as PageDoc };
    },
    /** Saves [body.content] (a document) as a template: AI bindings and sync data are dropped. */
    async createTemplate(organizationId: string, uid: string, body: z.infer<typeof createTemplateSchema>) {
      const content = validateContent(templateContentFromDoc(validateContent(body.content)));
      const row = await store.insertTemplate({
        organizationId,
        name: body.name,
        description: body.description ?? '',
        audience: body.audience ?? null,
        isDefault: !!body.isDefault,
        content,
        pageCount: content.pages.length,
        createdByUid: uid,
      });
      if (row.isDefault) await clearOtherDefaults(organizationId, row.id, row.audience);
      return templateSummary(row);
    },
    async updateTemplate(organizationId: string, id: string, patch: z.infer<typeof updateTemplateSchema>) {
      const t = await loadTemplate(organizationId, id);
      const next: Parameters<DocumentStore['updateTemplate']>[1] = {};
      if (patch.name !== undefined) next.name = patch.name;
      if (patch.description !== undefined) next.description = patch.description;
      if (patch.audience !== undefined) next.audience = patch.audience ?? null;
      if (patch.isDefault !== undefined) next.isDefault = patch.isDefault;
      await store.updateTemplate(id, next);
      const audience = next.audience !== undefined ? next.audience : t.audience;
      if (patch.isDefault) await clearOtherDefaults(organizationId, id, audience ?? null);
      return templateSummary((await store.getTemplate(id))!);
    },
    async deleteTemplate(organizationId: string, id: string) {
      await loadTemplate(organizationId, id);
      await store.deleteTemplate(id);
      return { ok: true };
    },
    /** Names a version (e.g. "Sent to client 12 Dec"); an empty name removes it. */
    async labelRevision(organizationId: string, id: string, revision: number, label: string | null) {
      await load(organizationId, id);
      const name = label?.trim() ? label.trim() : null;
      const ok = await store.labelRevision(id, revision, name);
      if (!ok) throw new ApiError(404, 'NOT_FOUND', 'Revision not found.');
      return { revision, label: name };
    },
    async find(organizationId: string, q: z.infer<typeof findDocumentSchema>) {
      const rows = await store.findForScope(organizationId, q.scopeKind, q.scopeId);
      return rows.filter((r) => (!q.audience || r.audience === q.audience) && (!q.language || r.language === q.language)).map(serializeDocument);
    },
    /** Opens the existing document for this scope/audience/language, or creates it. */
    async openOrCreate(organizationId: string, uid: string, body: z.infer<typeof createDocumentSchema>) {
      const existing = (await store.findForScope(organizationId, body.scopeKind, body.scopeId)).find((r) => r.audience === body.audience && r.language === body.language);
      if (existing) return { created: false, document: serializeDocument(existing) };
      const doc = await prepareNewDocument(organizationId, validateContent(body.content), body.audience);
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
      return rows.map((r) => ({ revision: r.revision, reason: r.reason, restoredFrom: r.restoredFrom, label: r.label ?? null, createdAt: r.createdAt, createdBy: r.createdByName ?? r.createdByUid }));
    },
    async getRevision(organizationId: string, id: string, revision: number) {
      await load(organizationId, id);
      const rev = await store.getRevision(id, revision);
      if (!rev) throw new ApiError(404, 'NOT_FOUND', 'Revision not found.');
      return { revision: rev.revision, reason: rev.reason, label: rev.label ?? null, createdAt: rev.createdAt, doc: rev.content as PageDoc };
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
