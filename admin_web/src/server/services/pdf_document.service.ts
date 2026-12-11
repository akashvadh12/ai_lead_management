import 'server-only';

/** Editable PDF documents: tenant-scoped, permission-checked access (documents.view/edit). */

import type { z } from 'zod';
import type { AuthContext } from '../auth/context.ts';
import { requireOrgPermission } from '../authorization/tenant.ts';
import { createDataConnectStore } from '../documents/dataconnect-store.ts';
import { createMemoryStore } from '../documents/memory-store.ts';
import type { DocumentStore } from '../documents/store.ts';
import {
  assetUploadSchema,
  createDocumentCore,
  createDocumentSchema,
  findDocumentSchema,
  saveDocumentSchema,
} from '../documents/core.ts';
import { buildOrgRootPath } from '../storage/policy.ts';

export { assetUploadSchema, createDocumentSchema, findDocumentSchema, saveDocumentSchema };

type StoreGlobal = typeof globalThis & { __brieflyPdfDocStore?: DocumentStore };

/** Which store is active: PDF_DOCUMENTS_STORE, else Data Connect in production and memory in development. */
export function documentStoreKind(): 'dataconnect' | 'memory' {
  const env = process.env.PDF_DOCUMENTS_STORE;
  if (env === 'dataconnect' || env === 'memory') return env;
  return process.env.NODE_ENV === 'production' ? 'dataconnect' : 'memory';
}

function store(): DocumentStore {
  const g = globalThis as StoreGlobal;
  if (!g.__brieflyPdfDocStore || g.__brieflyPdfDocStore.kind !== documentStoreKind()) {
    g.__brieflyPdfDocStore = documentStoreKind() === 'dataconnect' ? createDataConnectStore() : createMemoryStore();
  }
  return g.__brieflyPdfDocStore;
}

const core = () => createDocumentCore(store());

export async function findDocuments(ctx: AuthContext, orgId: string, q: z.infer<typeof findDocumentSchema>) {
  await requireOrgPermission(ctx, orgId, 'documents.view');
  return { items: await core().find(orgId, q), store: documentStoreKind() };
}

export async function openOrCreateDocument(ctx: AuthContext, orgId: string, body: z.infer<typeof createDocumentSchema>) {
  await requireOrgPermission(ctx, orgId, 'documents.edit');
  return core().openOrCreate(orgId, ctx.uid, body);
}

export async function getDocument(ctx: AuthContext, orgId: string, id: string) {
  await requireOrgPermission(ctx, orgId, 'documents.view');
  const { serializeDocument } = await import('../documents/core.ts');
  return { ...serializeDocument(await core().load(orgId, id)), store: documentStoreKind() };
}

export async function saveDocument(ctx: AuthContext, orgId: string, id: string, body: z.infer<typeof saveDocumentSchema>) {
  await requireOrgPermission(ctx, orgId, 'documents.edit');
  return core().save(orgId, ctx.uid, id, body);
}

export async function listDocumentRevisions(ctx: AuthContext, orgId: string, id: string) {
  await requireOrgPermission(ctx, orgId, 'documents.view');
  return { items: await core().listRevisions(orgId, id) };
}

export async function getDocumentRevision(ctx: AuthContext, orgId: string, id: string, revision: number) {
  await requireOrgPermission(ctx, orgId, 'documents.view');
  return core().getRevision(orgId, id, revision);
}

export async function restoreDocumentRevision(ctx: AuthContext, orgId: string, id: string, revision: number) {
  await requireOrgPermission(ctx, orgId, 'documents.edit');
  return core().restore(orgId, ctx.uid, id, revision);
}

/** Registers an image and returns where to upload it (signed GCS URL, or the dev upload route). */
export async function createDocumentAssetUpload(ctx: AuthContext, orgId: string, id: string, body: z.infer<typeof assetUploadSchema>, origin: string) {
  const member = await requireOrgPermission(ctx, orgId, 'documents.edit');
  const root = buildOrgRootPath({ id: orgId, name: member.organizationName });
  const asset = await core().createAsset(orgId, id, (fileId, ext) => `${root}/documents/${id}/assets/${fileId}.${ext}`, body);
  const contentUrl = `/api/v1/organizations/${orgId}/documents/${id}/assets/${asset.id}`;
  if (store().kind === 'memory') {
    return { assetId: asset.id, url: contentUrl, upload: { url: `${contentUrl}?content=1`, method: 'PUT' as const, headers: { 'Content-Type': body.contentType } } };
  }
  const { createSignedUploadUrlForPath } = await import('../storage/gcs.ts');
  const signed = await createSignedUploadUrlForPath(asset.storagePath, body.contentType, origin);
  return { assetId: asset.id, url: contentUrl, upload: { url: signed.url, method: signed.method, headers: { 'Content-Type': body.contentType } } };
}

/** Image bytes (dev store) or a short-lived signed download URL (GCS). */
export async function resolveDocumentAsset(ctx: AuthContext, orgId: string, id: string, assetId: string, origin: string): Promise<{ redirect: string } | { data: Buffer; contentType: string }> {
  await requireOrgPermission(ctx, orgId, 'documents.view');
  const asset = await core().getAsset(orgId, id, assetId);
  if (asset.data) return { data: Buffer.from(asset.data, 'base64'), contentType: asset.contentType };
  if (store().kind === 'memory') throw new (await import('../http/errors.ts')).ApiError(404, 'NOT_FOUND', 'Image not uploaded yet.');
  const { createSignedDownloadUrlForPath } = await import('../storage/gcs.ts');
  return { redirect: (await createSignedDownloadUrlForPath(asset.storagePath, origin)).url };
}

/** Dev store only: receives the uploaded bytes. */
export async function putDocumentAssetContent(ctx: AuthContext, orgId: string, id: string, assetId: string, bytes: Buffer) {
  await requireOrgPermission(ctx, orgId, 'documents.edit');
  const s = store();
  const asset = await core().getAsset(orgId, id, assetId);
  if (s.kind !== 'memory' || !s.setAssetData) throw new (await import('../http/errors.ts')).ApiError(400, 'BAD_REQUEST', 'Upload directly to storage.');
  if (bytes.length > asset.bytes + 1024) throw new (await import('../http/errors.ts')).ApiError(400, 'VALIDATION_ERROR', 'Upload is larger than declared.');
  await s.setAssetData(assetId, bytes.toString('base64'));
  return { ok: true };
}
