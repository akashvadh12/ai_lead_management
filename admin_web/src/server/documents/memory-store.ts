/** In-memory document store mirrored to a temp file (local development only). */

import { randomUUID } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { DocumentStore, PdfAssetRow, PdfBrandingRow, PdfDocumentRow, PdfRevisionRow, PdfShareLinkRow, PdfTemplateRow } from './store.ts';

interface Data {
  docs: Record<string, PdfDocumentRow>;
  revisions: PdfRevisionRow[];
  assets: Record<string, PdfAssetRow>;
  templates?: Record<string, PdfTemplateRow>;
  branding?: Record<string, PdfBrandingRow>;
  shareLinks?: Record<string, PdfShareLinkRow>;
}

export function createMemoryStore(opts: { file?: string | null } = {}): DocumentStore {
  const file = opts.file === undefined ? join(tmpdir(), 'briefly-pdf-documents-dev.json') : opts.file;
  let data: Data = { docs: {}, revisions: [], assets: {} };
  if (file && existsSync(file)) {
    try {
      data = JSON.parse(readFileSync(file, 'utf8')) as Data;
    } catch {
      // Corrupt dev file: start empty.
    }
  }
  const persist = () => {
    if (!file) return;
    try {
      writeFileSync(file, JSON.stringify(data));
    } catch {
      // Best effort only.
    }
  };
  const clone = <T>(v: T): T => structuredClone(v);
  return {
    kind: 'memory',
    async get(id) {
      return data.docs[id] ? clone(data.docs[id]!) : null;
    },
    async findForScope(organizationId, scopeKind, scopeId) {
      return Object.values(data.docs)
        .filter((d) => d.organizationId === organizationId && d.scopeKind === scopeKind && d.scopeId === scopeId)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .map(clone);
    },
    async insert(doc) {
      const now = new Date().toISOString();
      const row: PdfDocumentRow = {
        id: randomUUID(),
        organizationId: doc.organizationId,
        projectId: doc.projectId,
        scopeKind: doc.scopeKind,
        scopeId: doc.scopeId,
        audience: doc.audience,
        language: doc.language,
        title: doc.title,
        status: 'draft',
        content: clone(doc.content),
        revision: 1,
        createdByUid: doc.uid,
        createdAt: now,
        updatedByUid: doc.uid,
        updatedAt: now,
      };
      data.docs[row.id] = row;
      persist();
      return clone(row);
    },
    async save(id, baseRevision, title, content, uid) {
      const row = data.docs[id];
      if (!row || row.revision !== baseRevision) return false;
      row.revision = baseRevision + 1;
      row.title = title;
      row.content = clone(content);
      row.updatedByUid = uid;
      row.updatedAt = new Date().toISOString();
      persist();
      return true;
    },
    async insertRevision(rev) {
      data.revisions.push({ ...clone(rev), createdAt: new Date().toISOString() });
      persist();
    },
    async listRevisions(documentId, limit) {
      return data.revisions
        .filter((r) => r.documentId === documentId)
        .sort((a, b) => b.revision - a.revision)
        .slice(0, limit)
        .map(({ content: _c, ...r }) => r);
    },
    async getRevision(documentId, revision) {
      const r = data.revisions.find((x) => x.documentId === documentId && x.revision === revision);
      return r ? clone(r) : null;
    },
    async insertAsset(row) {
      const asset: PdfAssetRow = { ...row, id: row.id ?? randomUUID() };
      data.assets[asset.id] = asset;
      persist();
      return clone(asset);
    },
    async getAsset(id) {
      return data.assets[id] ? clone(data.assets[id]!) : null;
    },
    async setAssetData(id, value) {
      const a = data.assets[id];
      if (a) {
        a.data = value;
        persist();
      }
    },
    async labelRevision(documentId, revision, label) {
      const r = data.revisions.find((x) => x.documentId === documentId && x.revision === revision);
      if (!r) return false;
      r.label = label;
      persist();
      return true;
    },
    async listTemplates(organizationId) {
      return Object.values(data.templates ?? {})
        .filter((t) => t.organizationId === organizationId)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .map(({ content: _c, ...t }) => clone(t));
    },
    async getTemplate(id) {
      const t = data.templates?.[id];
      return t ? clone(t) : null;
    },
    async insertTemplate(row) {
      const now = new Date().toISOString();
      const t: PdfTemplateRow = { ...clone(row), id: randomUUID(), createdAt: now, updatedAt: now };
      data.templates = { ...(data.templates ?? {}), [t.id]: t };
      persist();
      return clone(t);
    },
    async updateTemplate(id, patch) {
      const t = data.templates?.[id];
      if (!t) return;
      Object.assign(t, patch, { updatedAt: new Date().toISOString() });
      persist();
    },
    async deleteTemplate(id) {
      if (data.templates) delete data.templates[id];
      persist();
    },
    async getBranding(organizationId) {
      const b = data.branding?.[organizationId];
      return b ? clone(b) : null;
    },
    async setBranding(organizationId, branding, uid) {
      data.branding = { ...(data.branding ?? {}), [organizationId]: { organizationId, branding: clone(branding), updatedByUid: uid, updatedAt: new Date().toISOString() } };
      persist();
    },
    async setApproval(id, patch) {
      const d = data.docs[id];
      if (!d) return;
      Object.assign(d, patch);
      persist();
    },
    async insertShareLink(row) {
      const link: PdfShareLinkRow = { ...clone(row), id: randomUUID(), createdAt: new Date().toISOString(), revokedAt: null, viewCount: 0, firstViewedAt: null, lastViewedAt: null };
      data.shareLinks = { ...(data.shareLinks ?? {}), [link.id]: link };
      persist();
      return clone(link);
    },
    async listShareLinks(documentId) {
      return Object.values(data.shareLinks ?? {})
        .filter((l) => l.documentId === documentId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map(clone);
    },
    async getShareLinkByHash(tokenHash) {
      const l = Object.values(data.shareLinks ?? {}).find((x) => x.tokenHash === tokenHash);
      return l ? clone(l) : null;
    },
    async getShareLink(id) {
      const l = data.shareLinks?.[id];
      return l ? clone(l) : null;
    },
    async revokeShareLink(id, at) {
      const l = data.shareLinks?.[id];
      if (l && !l.revokedAt) l.revokedAt = at;
      persist();
    },
    async recordShareView(id, at) {
      const l = data.shareLinks?.[id];
      if (!l) return;
      l.viewCount += 1;
      l.firstViewedAt ??= at;
      l.lastViewedAt = at;
      persist();
    },
  };
}
