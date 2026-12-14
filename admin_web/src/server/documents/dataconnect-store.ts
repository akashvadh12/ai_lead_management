import 'server-only';

/** Data Connect (Cloud SQL) document store. Requires the PdfDocument tables to be deployed. */

import { gqlRead, gqlWrite } from '../firebase/admin.ts';
import type { DocumentStore, PdfAssetRow, PdfBrandingRow, PdfDocumentRow, PdfRevisionRow, PdfShareLinkRow, PdfTemplateRow } from './store.ts';

const TEMPLATE_FIELDS = `id organizationId name description audience isDefault pageCount createdByUid createdBy { name } createdAt updatedAt`;
type RawTemplate = Omit<PdfTemplateRow, 'createdByName'> & { createdBy?: { name?: string | null } | null };
const toTemplate = ({ createdBy, ...t }: RawTemplate): PdfTemplateRow => ({ ...t, createdByName: createdBy?.name ?? null });

const DOC_FIELDS = `id organizationId projectId scopeKind scopeId audience language title status content revision
  createdByUid createdAt updatedByUid updatedAt approvalStatus approvalRequestedByUid approvedByUid approvedAt approvedRevision`;

const SHARE_FIELDS = `id organizationId documentId tokenHash tokenPrefix label recipientEmail createdByUid createdAt expiresAt revokedAt viewCount firstViewedAt lastViewedAt`;

export function createDataConnectStore(): DocumentStore {
  return {
    kind: 'dataconnect',
    async get(id) {
      const res = await gqlRead<{ pdfDocument: PdfDocumentRow | null }>(`query ServerGetPdfDocument($id: UUID!) { pdfDocument(id: $id) { ${DOC_FIELDS} } }`, { id });
      return res.pdfDocument;
    },
    async findForScope(organizationId, scopeKind, scopeId) {
      const res = await gqlRead<{ pdfDocuments: PdfDocumentRow[] }>(
        `query ServerFindPdfDocuments($org: UUID!, $kind: String!, $scopeId: String!) {
          pdfDocuments(where: { organizationId: { eq: $org }, scopeKind: { eq: $kind }, scopeId: { eq: $scopeId } }, orderBy: [{ updatedAt: DESC }]) { ${DOC_FIELDS} }
        }`,
        { org: organizationId, kind: scopeKind, scopeId },
      );
      return res.pdfDocuments ?? [];
    },
    async insert(doc) {
      const res = await gqlWrite<{ pdfDocument_insert: { id: string } }>(
        `mutation ServerInsertPdfDocument($org: UUID!, $projectId: UUID, $kind: String!, $scopeId: String!, $audience: String!, $language: String!, $title: String!, $content: Any!, $uid: String!) {
          pdfDocument_insert(data: { organizationId: $org, projectId: $projectId, scopeKind: $kind, scopeId: $scopeId, audience: $audience, language: $language, title: $title, content: $content, revision: 1, createdByUid: $uid, updatedByUid: $uid })
        }`,
        { org: doc.organizationId, projectId: doc.projectId, kind: doc.scopeKind, scopeId: doc.scopeId, audience: doc.audience, language: doc.language, title: doc.title, content: doc.content, uid: doc.uid },
      );
      const row = await this.get(res.pdfDocument_insert.id);
      if (!row) throw new Error('Document was not saved.');
      return row;
    },
    async save(id, baseRevision, title, content, uid) {
      const res = await gqlWrite<{ pdfDocument_updateMany: number }>(
        `mutation ServerSavePdfDocument($id: UUID!, $base: Int!, $next: Int!, $title: String!, $content: Any!, $uid: String!) {
          pdfDocument_updateMany(where: { id: { eq: $id }, revision: { eq: $base } }, data: { revision: $next, title: $title, content: $content, updatedByUid: $uid, updatedAt_expr: "request.time" })
        }`,
        { id, base: baseRevision, next: baseRevision + 1, title, content, uid },
      );
      return (res.pdfDocument_updateMany ?? 0) > 0;
    },
    async insertRevision(rev) {
      await gqlWrite(
        `mutation ServerInsertPdfRevision($doc: UUID!, $revision: Int!, $content: Any!, $reason: String!, $restoredFrom: Int, $uid: String) {
          pdfDocumentRevision_insert(data: { documentId: $doc, revision: $revision, content: $content, reason: $reason, restoredFrom: $restoredFrom, createdByUid: $uid })
        }`,
        { doc: rev.documentId, revision: rev.revision, content: rev.content, reason: rev.reason, restoredFrom: rev.restoredFrom, uid: rev.createdByUid },
      );
    },
    async listRevisions(documentId, limit) {
      const res = await gqlRead<{ pdfDocumentRevisions: Array<PdfRevisionRow & { createdBy?: { name?: string } | null }> }>(
        `query ServerListPdfRevisions($doc: UUID!, $limit: Int!) {
          pdfDocumentRevisions(where: { documentId: { eq: $doc } }, orderBy: [{ revision: DESC }], limit: $limit) { documentId revision reason restoredFrom label createdByUid createdBy { name } createdAt }
        }`,
        { doc: documentId, limit },
      );
      return (res.pdfDocumentRevisions ?? []).map(({ createdBy, ...r }) => ({ ...r, createdByName: createdBy?.name ?? null }));
    },
    async getRevision(documentId, revision) {
      const res = await gqlRead<{ pdfDocumentRevisions: PdfRevisionRow[] }>(
        `query ServerGetPdfRevision($doc: UUID!, $revision: Int!) {
          pdfDocumentRevisions(where: { documentId: { eq: $doc }, revision: { eq: $revision } }, limit: 1) { documentId revision reason restoredFrom label content createdByUid createdAt }
        }`,
        { doc: documentId, revision },
      );
      return res.pdfDocumentRevisions?.[0] ?? null;
    },
    async insertAsset(row) {
      const res = await gqlWrite<{ pdfAsset_insert: { id: string } }>(
        `mutation ServerInsertPdfAsset($org: UUID!, $doc: UUID!, $path: String!, $type: String!, $bytes: Int!) {
          pdfAsset_insert(data: { organizationId: $org, documentId: $doc, storagePath: $path, contentType: $type, bytes: $bytes })
        }`,
        { org: row.organizationId, doc: row.documentId, path: row.storagePath, type: row.contentType, bytes: row.bytes },
      );
      return { ...row, id: res.pdfAsset_insert.id } as PdfAssetRow;
    },
    async getAsset(id) {
      const res = await gqlRead<{ pdfAsset: PdfAssetRow | null }>(
        `query ServerGetPdfAsset($id: UUID!) { pdfAsset(id: $id) { id organizationId documentId storagePath contentType bytes } }`,
        { id },
      );
      return res.pdfAsset;
    },
    async labelRevision(documentId, revision, label) {
      const res = await gqlWrite<{ pdfDocumentRevision_updateMany: number }>(
        `mutation ServerLabelPdfRevision($doc: UUID!, $revision: Int!, $label: String) {
          pdfDocumentRevision_updateMany(where: { documentId: { eq: $doc }, revision: { eq: $revision } }, data: { label: $label })
        }`,
        { doc: documentId, revision, label },
      );
      return (res.pdfDocumentRevision_updateMany ?? 0) > 0;
    },
    async listTemplates(organizationId) {
      const res = await gqlRead<{ pdfTemplates: RawTemplate[] }>(
        `query ServerListPdfTemplates($org: UUID!) {
          pdfTemplates(where: { organizationId: { eq: $org } }, orderBy: [{ updatedAt: DESC }], limit: 200) { ${TEMPLATE_FIELDS} }
        }`,
        { org: organizationId },
      );
      return (res.pdfTemplates ?? []).map(toTemplate);
    },
    async getTemplate(id) {
      const res = await gqlRead<{ pdfTemplate: (RawTemplate & { content: unknown }) | null }>(`query ServerGetPdfTemplate($id: UUID!) { pdfTemplate(id: $id) { ${TEMPLATE_FIELDS} content } }`, { id });
      return res.pdfTemplate ? toTemplate(res.pdfTemplate) : null;
    },
    async insertTemplate(row) {
      const res = await gqlWrite<{ pdfTemplate_insert: { id: string } }>(
        `mutation ServerInsertPdfTemplate($org: UUID!, $name: String!, $description: String!, $audience: String, $isDefault: Boolean!, $content: Any!, $pageCount: Int!, $uid: String) {
          pdfTemplate_insert(data: { organizationId: $org, name: $name, description: $description, audience: $audience, isDefault: $isDefault, content: $content, pageCount: $pageCount, createdByUid: $uid })
        }`,
        { org: row.organizationId, name: row.name, description: row.description, audience: row.audience, isDefault: row.isDefault, content: row.content, pageCount: row.pageCount, uid: row.createdByUid },
      );
      const t = await this.getTemplate(res.pdfTemplate_insert.id);
      if (!t) throw new Error('Template was not saved.');
      return t;
    },
    async updateTemplate(id, patch) {
      // Only the variables that are set are sent, so the other columns stay unchanged.
      await gqlWrite(
        `mutation ServerUpdatePdfTemplate($id: UUID!, $name: String, $description: String, $audience: String, $isDefault: Boolean) {
          pdfTemplate_update(id: $id, data: { name: $name, description: $description, audience: $audience, isDefault: $isDefault, updatedAt_expr: "request.time" })
        }`,
        { id, ...patch },
      );
    },
    async deleteTemplate(id) {
      await gqlWrite(`mutation ServerDeletePdfTemplate($id: UUID!) { pdfTemplate_delete(id: $id) }`, { id });
    },
    async getBranding(organizationId) {
      const res = await gqlRead<{ pdfBranding: PdfBrandingRow | null }>(
        `query ServerGetPdfBranding($org: UUID!) { pdfBranding(key: { organizationId: $org }) { organizationId branding updatedByUid updatedAt } }`,
        { org: organizationId },
      );
      return res.pdfBranding;
    },
    async setBranding(organizationId, branding, uid) {
      await gqlWrite(
        `mutation ServerSetPdfBranding($org: UUID!, $branding: Any!, $uid: String) {
          pdfBranding_upsert(data: { organizationId: $org, branding: $branding, updatedByUid: $uid, updatedAt_expr: "request.time" })
        }`,
        { org: organizationId, branding, uid },
      );
    },
    async setApproval(id, p) {
      await gqlWrite(
        `mutation ServerSetPdfApproval($id: UUID!, $status: String!, $requestedBy: String, $approvedBy: String, $approvedAt: Timestamp, $approvedRevision: Int) {
          pdfDocument_update(id: $id, data: { approvalStatus: $status, approvalRequestedByUid: $requestedBy, approvedByUid: $approvedBy, approvedAt: $approvedAt, approvedRevision: $approvedRevision })
        }`,
        { id, status: p.approvalStatus, requestedBy: p.approvalRequestedByUid ?? null, approvedBy: p.approvedByUid, approvedAt: p.approvedAt, approvedRevision: p.approvedRevision },
      );
    },
    async insertShareLink(row) {
      const res = await gqlWrite<{ pdfShareLink_insert: { id: string } }>(
        `mutation ServerInsertPdfShareLink($org: UUID!, $doc: UUID!, $hash: String!, $prefix: String!, $label: String, $email: String, $uid: String, $expiresAt: Timestamp) {
          pdfShareLink_insert(data: { organizationId: $org, documentId: $doc, tokenHash: $hash, tokenPrefix: $prefix, label: $label, recipientEmail: $email, createdByUid: $uid, expiresAt: $expiresAt })
        }`,
        { org: row.organizationId, doc: row.documentId, hash: row.tokenHash, prefix: row.tokenPrefix, label: row.label, email: row.recipientEmail, uid: row.createdByUid, expiresAt: row.expiresAt },
      );
      const link = await this.getShareLink(res.pdfShareLink_insert.id);
      if (!link) throw new Error('Share link was not saved.');
      return link;
    },
    async listShareLinks(documentId) {
      const res = await gqlRead<{ pdfShareLinks: PdfShareLinkRow[] }>(
        `query ServerListPdfShareLinks($doc: UUID!) { pdfShareLinks(where: { documentId: { eq: $doc } }, orderBy: [{ createdAt: DESC }], limit: 100) { ${SHARE_FIELDS} } }`,
        { doc: documentId },
      );
      return res.pdfShareLinks ?? [];
    },
    async getShareLinkByHash(tokenHash) {
      const res = await gqlRead<{ pdfShareLinks: PdfShareLinkRow[] }>(
        `query ServerPdfShareLinkByHash($hash: String!) { pdfShareLinks(where: { tokenHash: { eq: $hash } }, limit: 1) { ${SHARE_FIELDS} } }`,
        { hash: tokenHash },
      );
      return res.pdfShareLinks?.[0] ?? null;
    },
    async getShareLink(id) {
      const res = await gqlRead<{ pdfShareLink: PdfShareLinkRow | null }>(`query ServerGetPdfShareLink($id: UUID!) { pdfShareLink(id: $id) { ${SHARE_FIELDS} } }`, { id });
      return res.pdfShareLink;
    },
    async revokeShareLink(id, at) {
      await gqlWrite(`mutation ServerRevokePdfShareLink($id: UUID!, $at: Timestamp!) { pdfShareLink_update(id: $id, data: { revokedAt: $at }) }`, { id, at });
    },
    async recordShareView(id, at) {
      const link = await this.getShareLink(id);
      if (!link) return;
      await gqlWrite(
        `mutation ServerRecordPdfShareView($id: UUID!, $count: Int!, $first: Timestamp!, $at: Timestamp!) {
          pdfShareLink_update(id: $id, data: { viewCount: $count, firstViewedAt: $first, lastViewedAt: $at })
        }`,
        { id, count: link.viewCount + 1, first: link.firstViewedAt ?? at, at },
      );
    },
  };
}
