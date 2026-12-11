/**
 * Storage for editable PDF documents. Two implementations:
 * - `dataconnect` (Cloud SQL via Data Connect; needs the PdfDocument tables deployed),
 * - `memory` (process memory mirrored to a temp file; for local development before deploy).
 * Pick with PDF_DOCUMENTS_STORE=dataconnect|memory (default: dataconnect in production, memory otherwise).
 */

export interface PdfDocumentRow {
  id: string;
  organizationId: string;
  projectId: string | null;
  scopeKind: string;
  scopeId: string;
  audience: string;
  language: string;
  title: string;
  status: string;
  content: unknown;
  revision: number;
  createdByUid: string | null;
  createdAt: string;
  updatedByUid: string | null;
  updatedAt: string;
}

export interface PdfRevisionRow {
  documentId: string;
  revision: number;
  reason: string;
  restoredFrom: number | null;
  content?: unknown;
  createdByUid: string | null;
  createdByName?: string | null;
  createdAt: string;
}

export interface PdfAssetRow {
  id: string;
  organizationId: string;
  documentId: string;
  storagePath: string;
  contentType: string;
  bytes: number;
  /** Memory store only: the uploaded bytes. */
  data?: string;
}

export interface NewDocument {
  organizationId: string;
  projectId: string | null;
  scopeKind: string;
  scopeId: string;
  audience: string;
  language: string;
  title: string;
  content: unknown;
  uid: string;
}

export interface DocumentStore {
  readonly kind: 'dataconnect' | 'memory';
  get(id: string): Promise<PdfDocumentRow | null>;
  findForScope(organizationId: string, scopeKind: string, scopeId: string): Promise<PdfDocumentRow[]>;
  insert(doc: NewDocument): Promise<PdfDocumentRow>;
  /** Writes when the stored revision equals [baseRevision]; returns false on conflict. */
  save(id: string, baseRevision: number, title: string, content: unknown, uid: string): Promise<boolean>;
  insertRevision(row: Omit<PdfRevisionRow, 'createdAt' | 'createdByName'>): Promise<void>;
  listRevisions(documentId: string, limit: number): Promise<PdfRevisionRow[]>;
  getRevision(documentId: string, revision: number): Promise<PdfRevisionRow | null>;
  insertAsset(row: Omit<PdfAssetRow, 'id'> & { id?: string }): Promise<PdfAssetRow>;
  getAsset(id: string): Promise<PdfAssetRow | null>;
  setAssetData?(id: string, data: string): Promise<void>;
}
