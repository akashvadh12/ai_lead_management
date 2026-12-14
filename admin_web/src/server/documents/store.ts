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
  /** draft | pending_approval | approved (client documents when the organisation requires approval). */
  approvalStatus?: string | null;
  approvalRequestedByUid?: string | null;
  approvedByUid?: string | null;
  approvedAt?: string | null;
  /** Approval holds only for this revision: any later save needs a new approval. */
  approvedRevision?: number | null;
}

export interface PdfApprovalPatch {
  approvalStatus: 'draft' | 'pending_approval' | 'approved';
  approvalRequestedByUid?: string | null;
  approvedByUid: string | null;
  approvedAt: string | null;
  approvedRevision: number | null;
}

/** Read-only client link to a document. Only the SHA-256 of the token is stored. */
export interface PdfShareLinkRow {
  id: string;
  organizationId: string;
  documentId: string;
  tokenHash: string;
  /** First characters of the token, to tell links apart in the list. */
  tokenPrefix: string;
  label: string | null;
  recipientEmail: string | null;
  createdByUid: string | null;
  createdAt: string;
  expiresAt: string | null;
  revokedAt: string | null;
  viewCount: number;
  firstViewedAt: string | null;
  lastViewedAt: string | null;
}

export interface PdfRevisionRow {
  documentId: string;
  revision: number;
  reason: string;
  restoredFrom: number | null;
  /** Name given to this version ("Sent to client 12 Dec"); null when unnamed. */
  label?: string | null;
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

export interface PdfTemplateRow {
  id: string;
  organizationId: string;
  name: string;
  description: string;
  audience: string | null;
  isDefault: boolean;
  /** Template PageDoc (lib/pdfdoc/templates.ts); omitted in lists. */
  content?: unknown;
  pageCount: number;
  createdByUid: string | null;
  createdByName?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PdfBrandingRow {
  organizationId: string;
  /** OrgBranding JSON (lib/pdfdoc/branding.ts). */
  branding: unknown;
  updatedByUid: string | null;
  updatedAt: string;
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
  /** Names (or un-names with null) a revision. Returns false when it does not exist. */
  labelRevision(documentId: string, revision: number, label: string | null): Promise<boolean>;
  listTemplates(organizationId: string): Promise<PdfTemplateRow[]>;
  getTemplate(id: string): Promise<PdfTemplateRow | null>;
  insertTemplate(row: Omit<PdfTemplateRow, 'id' | 'createdAt' | 'updatedAt' | 'createdByName'>): Promise<PdfTemplateRow>;
  updateTemplate(id: string, patch: Partial<Pick<PdfTemplateRow, 'name' | 'description' | 'audience' | 'isDefault'>>): Promise<void>;
  deleteTemplate(id: string): Promise<void>;
  getBranding(organizationId: string): Promise<PdfBrandingRow | null>;
  setBranding(organizationId: string, branding: unknown, uid: string): Promise<void>;
  setApproval(id: string, patch: PdfApprovalPatch): Promise<void>;
  insertShareLink(row: Omit<PdfShareLinkRow, 'id' | 'createdAt' | 'viewCount' | 'firstViewedAt' | 'lastViewedAt' | 'revokedAt'>): Promise<PdfShareLinkRow>;
  listShareLinks(documentId: string): Promise<PdfShareLinkRow[]>;
  getShareLinkByHash(tokenHash: string): Promise<PdfShareLinkRow | null>;
  getShareLink(id: string): Promise<PdfShareLinkRow | null>;
  revokeShareLink(id: string, at: string): Promise<void>;
  /** Counts a view: viewCount + 1, firstViewedAt (once) and lastViewedAt. */
  recordShareView(id: string, at: string): Promise<void>;
}
