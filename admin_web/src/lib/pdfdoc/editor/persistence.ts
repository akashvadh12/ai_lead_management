/** How the editor loads and saves documents: API-backed or local (in-memory, for previews). */

import type { RewriteItem, RewriteRequest } from '../rewrite.ts';
import type { PageDoc } from '../types.ts';

export interface DocumentRecord {
  id: string;
  revision: number;
  updatedAt: string;
  doc: PageDoc;
  /** Project the document belongs to (API only). */
  projectId?: string | null;
  /** Server storage in use (`memory` = local development store, before the tables are deployed). */
  store?: 'dataconnect' | 'memory';
}

export interface RevisionSummary {
  revision: number;
  reason: string;
  restoredFrom?: number | null;
  /** Name given to the version ("Sent to client 12 Dec"). */
  label?: string | null;
  createdAt: string;
  createdBy?: string | null;
}

export class RevisionConflictError extends Error {
  readonly currentRevision: number;
  constructor(currentRevision: number) {
    super('Someone else saved this document. Reload to see the latest version.');
    this.currentRevision = currentRevision;
  }
}

export interface DocumentPersistence {
  load(): Promise<DocumentRecord>;
  /** Saves [doc] if the stored revision is still [baseRevision]; throws RevisionConflictError otherwise. */
  save(doc: PageDoc, baseRevision: number): Promise<{ revision: number; updatedAt: string }>;
  listRevisions(): Promise<RevisionSummary[]>;
  getRevision(revision: number): Promise<PageDoc>;
  /** Restores [revision] as a NEW revision and returns the new record. */
  restore(revision: number): Promise<DocumentRecord>;
  uploadImage(file: File): Promise<{ assetId: string; url: string; width?: number; height?: number }>;
  /** URL for an uploaded asset (used by the canvas and the renderer). */
  assetUrl(assetId: string): string | undefined;
  /**
   * Re-applies the latest AI content on the server (as a new `ai_sync` revision when anything
   * changed) and returns the stored record. Absent for local documents.
   */
  syncWithAi?(): Promise<{ changed: boolean; report: AiSyncReport | null; record: DocumentRecord }>;
  /** Names (or un-names with null) a saved version. */
  labelRevision?(revision: number, label: string | null): Promise<{ revision: number; label: string | null }>;
  /** AI rewrite of a passage (server AI); returns the new text as paragraphs / list items. */
  rewrite?(req: Omit<RewriteRequest, 'language'> & { language?: RewriteRequest['language'] }): Promise<{ items: RewriteItem[] }>;
}

/** What an AI sync did: the section keys per outcome (see lib/pdfdoc/sync.ts). */
export interface AiSyncReport {
  updated: string[];
  pending: string[];
  inserted: string[];
  cleared: string[];
  skippedLocked: string[];
  skippedDeleted: string[];
}

/** Keeps everything in memory (screenshots, tests, offline previews). */
export function createLocalPersistence(initial: PageDoc, opts: { delayMs?: number } = {}): DocumentPersistence & { revisions: Array<{ revision: number; reason: string; doc: PageDoc; createdAt: string; restoredFrom?: number; label?: string | null }> } {
  const wait = () => new Promise((r) => setTimeout(r, opts.delayMs ?? 0));
  const assets = new Map<string, string>();
  const revisions = [{ revision: 1, reason: 'create', doc: structuredClone(initial), createdAt: new Date().toISOString() }] as Array<{ revision: number; reason: string; doc: PageDoc; createdAt: string; restoredFrom?: number; label?: string | null }>;
  let current = { revision: 1, doc: structuredClone(initial), updatedAt: new Date().toISOString() };
  return {
    revisions,
    async load() {
      await wait();
      return { id: initial.id, ...structuredClone(current) };
    },
    async save(doc, baseRevision) {
      await wait();
      if (baseRevision !== current.revision) throw new RevisionConflictError(current.revision);
      const revision = current.revision + 1;
      const updatedAt = new Date().toISOString();
      current = { revision, doc: structuredClone(doc), updatedAt };
      revisions.push({ revision, reason: 'save', doc: structuredClone(doc), createdAt: updatedAt });
      return { revision, updatedAt };
    },
    async listRevisions() {
      await wait();
      return [...revisions].reverse().map(({ revision, reason, createdAt, restoredFrom, label }) => ({ revision, reason, createdAt, restoredFrom, label: label ?? null }));
    },
    async getRevision(revision) {
      const r = revisions.find((x) => x.revision === revision);
      if (!r) throw new Error('Revision not found.');
      return structuredClone(r.doc);
    },
    async restore(revision) {
      const r = revisions.find((x) => x.revision === revision);
      if (!r) throw new Error('Revision not found.');
      const next = current.revision + 1;
      const updatedAt = new Date().toISOString();
      current = { revision: next, doc: structuredClone(r.doc), updatedAt };
      revisions.push({ revision: next, reason: 'restore', restoredFrom: revision, doc: structuredClone(r.doc), createdAt: updatedAt });
      return { id: initial.id, ...structuredClone(current) };
    },
    async uploadImage(file) {
      const url = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(file);
      });
      const assetId = `local_${assets.size + 1}`;
      assets.set(assetId, url);
      return { assetId, url };
    },
    assetUrl(assetId) {
      return assets.get(assetId);
    },
    async labelRevision(revision, label) {
      const r = revisions.find((x) => x.revision === revision);
      if (!r) throw new Error('Revision not found.');
      r.label = label?.trim() ? label.trim() : null;
      return { revision, label: r.label };
    },
  };
}
