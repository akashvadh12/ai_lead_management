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
  createTemplateSchema,
  findDocumentSchema,
  labelRevisionSchema,
  saveDocumentSchema,
  updateTemplateSchema,
} from '../documents/core.ts';
import { rewriteRequestSchema } from '../../lib/pdfdoc/rewrite.ts';
import { approvalActionSchema, createShareLinkSchema, createSharingCore, emailDocumentSchema } from '../documents/sharing.ts';
import type { PdfDocumentRow } from '../documents/store.ts';
import { buildOrgRootPath } from '../storage/policy.ts';

export { approvalActionSchema, createShareLinkSchema, emailDocumentSchema };
export { assetUploadSchema, createDocumentSchema, createTemplateSchema, findDocumentSchema, labelRevisionSchema, rewriteRequestSchema, saveDocumentSchema, updateTemplateSchema };

type StoreGlobal = typeof globalThis & { __brieflyPdfDocStore?: DocumentStore };

/** Which store is active: PDF_DOCUMENTS_STORE, else Data Connect in production and memory in development. */
export function documentStoreKind(): 'dataconnect' | 'memory' {
  const env = process.env.PDF_DOCUMENTS_STORE;
  if (env === 'dataconnect' || env === 'memory') return env;
  return process.env.NODE_ENV === 'production' ? 'dataconnect' : 'memory';
}

function store(): DocumentStore {
  const g = globalThis as StoreGlobal;
  // Recreated when the kind changes or (dev hot reload) the cached store predates new store methods.
  if (!g.__brieflyPdfDocStore || g.__brieflyPdfDocStore.kind !== documentStoreKind() || typeof g.__brieflyPdfDocStore.getShareLinkByHash !== 'function') {
    g.__brieflyPdfDocStore = documentStoreKind() === 'dataconnect' ? createDataConnectStore() : createMemoryStore();
  }
  return g.__brieflyPdfDocStore;
}

const core = () => createDocumentCore(store());
const sharing = () => createSharingCore(store());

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

/** Names (or un-names) a version: "Sent to client 12 Dec". */
export async function labelDocumentRevision(ctx: AuthContext, orgId: string, id: string, revision: number, body: z.infer<typeof labelRevisionSchema>) {
  await requireOrgPermission(ctx, orgId, 'documents.edit');
  return core().labelRevision(orgId, id, revision, body.label);
}

// ── Templates and branding ─────────────────────────────────────────────────────────────────

export async function listDocumentTemplates(ctx: AuthContext, orgId: string) {
  await requireOrgPermission(ctx, orgId, 'documents.view');
  const { builtInTemplateSummaries } = await import('../../lib/pdfdoc/templates.ts');
  return { items: await core().listTemplates(orgId), builtIn: builtInTemplateSummaries() };
}

export async function getDocumentTemplate(ctx: AuthContext, orgId: string, templateId: string) {
  await requireOrgPermission(ctx, orgId, 'documents.view');
  return core().getTemplate(orgId, templateId);
}

export async function createDocumentTemplate(ctx: AuthContext, orgId: string, body: z.infer<typeof createTemplateSchema>) {
  await requireOrgPermission(ctx, orgId, 'documents.edit');
  return core().createTemplate(orgId, ctx.uid, body);
}

export async function updateDocumentTemplate(ctx: AuthContext, orgId: string, templateId: string, body: z.infer<typeof updateTemplateSchema>) {
  await requireOrgPermission(ctx, orgId, 'documents.edit');
  return core().updateTemplate(orgId, templateId, body);
}

export async function deleteDocumentTemplate(ctx: AuthContext, orgId: string, templateId: string) {
  await requireOrgPermission(ctx, orgId, 'documents.edit');
  return core().deleteTemplate(orgId, templateId);
}

/** Saved branding, or a suggestion from the organisation profile (name and logo). */
export async function getDocumentBranding(ctx: AuthContext, orgId: string) {
  const member = await requireOrgPermission(ctx, orgId, 'documents.view');
  const saved = await core().branding(orgId);
  if (saved) return { branding: saved, saved: true, canManage: member.permissions.includes('organization.manage') };
  const { brandingFromOrganization } = await import('../../lib/pdfdoc/branding.ts');
  let org: { name?: string | null; logoUrl?: string | null } | null = { name: member.organizationName };
  try {
    const { gqlRead } = await import('../firebase/admin.ts');
    const res = await gqlRead<{ organization: { name: string; logoUrl: string | null } | null }>(`query ServerDocOrgBrand($id: UUID!) { organization(id: $id) { name logoUrl } }`, { id: orgId });
    org = res.organization ?? org;
  } catch {
    // Name from the membership is enough.
  }
  return { branding: brandingFromOrganization(org), saved: false, canManage: member.permissions.includes('organization.manage') };
}

/** Saving the organisation's branding is an organisation setting. */
export async function saveDocumentBranding(ctx: AuthContext, orgId: string, body: unknown) {
  await requireOrgPermission(ctx, orgId, 'organization.manage');
  return { branding: await core().saveBranding(orgId, ctx.uid, body), saved: true };
}

// ── AI rewrite ─────────────────────────────────────────────────────────────────────────────

/** Rewrites a passage (shorten, formal, expand, translate, bullets, custom) and returns the new text as items. */
export async function rewriteDocumentText(ctx: AuthContext, orgId: string, id: string, body: z.infer<typeof rewriteRequestSchema>) {
  await requireOrgPermission(ctx, orgId, 'documents.edit');
  await core().load(orgId, id);
  const [{ buildRewritePrompt, parseRewriteOutput }, { resolveServerAiConfigForUser }, { rewriteTextServer }] = await Promise.all([
    import('../../lib/pdfdoc/rewrite.ts'),
    import('./ai.service.ts'),
    import('../ai/provider.ts'),
  ]);
  const cfg = await resolveServerAiConfigForUser(ctx.uid, { organizationId: orgId });
  const { system, prompt } = buildRewritePrompt(body);
  const res = await rewriteTextServer({ cfg, system, prompt });
  const items = parseRewriteOutput(res.text);
  if (!items.length) throw new (await import('../http/errors.ts')).ApiError(502, 'INTERNAL_ERROR', 'The AI returned no text. Try again.');
  return { items, text: items.map((i) => (i.kind === 'paragraph' ? i.text : `- ${i.text}`)).join('\n'), model: res.model };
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

let fontUrlCache: { regular: string; bold: string } | null = null;

/** The bundled Noto font as data URLs, so printable HTML needs no further requests. */
async function embeddedFontUrls(): Promise<{ regular: string; bold: string }> {
  if (fontUrlCache) return fontUrlCache;
  const { readFile } = await import('node:fs/promises');
  const path = await import('node:path');
  const dir = path.join(process.cwd(), 'public', 'fonts');
  const read = async (name: string) => `data:font/ttf;base64,${(await readFile(path.join(dir, name))).toString('base64')}`;
  fontUrlCache = { regular: await read('NotoSansDevanagari-Regular.subset.ttf'), bold: await read('NotoSansDevanagari-Bold.subset.ttf') };
  return fontUrlCache;
}

/**
 * Self-contained printable HTML of the saved document (documents.export): fonts inlined,
 * uploaded images as data URLs (dev store) or short-lived signed URLs.
 */
export async function getPrintableDocument(ctx: AuthContext, orgId: string, id: string, origin: string, opts: { includeTranscripts?: boolean } = {}) {
  await requireOrgPermission(ctx, orgId, 'documents.export');
  return printableOf(await core().load(orgId, id), (assetId) => privateAssetUrl(orgId, id, assetId, origin), opts);
}

/** Image URL for printable HTML seen by signed-in users or the server: data URL (dev store) or a signed URL. */
async function privateAssetUrl(orgId: string, id: string, assetId: string, origin: string): Promise<string | null> {
  const asset = await core().getAsset(orgId, id, assetId);
  if (asset.data) return `data:${asset.contentType};base64,${asset.data}`;
  if (store().kind === 'memory') return null;
  const { createSignedDownloadUrlForPath } = await import('../storage/gcs.ts');
  return (await createSignedDownloadUrlForPath(asset.storagePath, origin)).url;
}

/** Transcripts are only in the result when [opts.includeTranscripts] is true (the default everywhere is off). */
async function printableOf(row: PdfDocumentRow, assetUrl: (assetId: string) => Promise<string | null> | string | null, opts: { includeTranscripts?: boolean } = {}) {
  const { safeParsePageDoc } = await import('../../lib/pdfdoc/types.ts');
  const parsed = safeParsePageDoc(row.content);
  if (!parsed.success) throw new (await import('../http/errors.ts')).ApiError(422, 'VALIDATION_ERROR', 'This document could not be read.');
  const { assetIdsOf, buildPrintableDocument } = await import('../../lib/pdfdoc/printable.ts');
  const assetUrls: Record<string, string> = {};
  for (const assetId of assetIdsOf(parsed.data)) {
    try {
      const url = await assetUrl(assetId);
      if (url) assetUrls[assetId] = url;
    } catch {
      // Missing image: left out (reported in missingAssets).
    }
  }
  const printable = buildPrintableDocument(parsed.data, { fontUrls: await embeddedFontUrls(), assetUrls, includeTranscripts: opts.includeTranscripts === true });
  return { ...printable, id: row.id, revision: row.revision, updatedAt: row.updatedAt, audience: row.audience, language: row.language };
}

// ── Sharing, email and approval (step 7) ─────────────────────────────────────────────────

/** Share links, approval state and what the user may do, for the Share dialog and header badge. */
export async function getDocumentSharing(ctx: AuthContext, orgId: string, id: string) {
  const member = await requireOrgPermission(ctx, orgId, 'documents.view');
  const { approval } = await sharing().approvalOf(orgId, id);
  const can = (p: string) => member.permissions.includes(p as never);
  const canShare = can('documents.edit') && can('documents.export');
  const { isEmailConfigured } = await import('../email/provider.ts');
  return {
    approval,
    links: canShare ? await sharing().listLinks(orgId, id) : [],
    canShare,
    canApprove: can('organization.manage'),
    canRequestApproval: can('documents.edit'),
    emailConfigured: isEmailConfigured(),
  };
}

async function requireSharer(ctx: AuthContext, orgId: string) {
  const member = await requireOrgPermission(ctx, orgId, 'documents.edit');
  const { assertHasPermission } = await import('../authorization/rbac.ts');
  assertHasPermission(member.permissions, 'documents.export');
  return member;
}

export async function createDocumentShareLink(ctx: AuthContext, orgId: string, id: string, body: z.infer<typeof createShareLinkSchema>, origin: string) {
  await requireSharer(ctx, orgId);
  const res = await sharing().createLink(orgId, ctx.uid, id, body);
  return { ...res, url: `${origin}${res.path}` };
}

export async function revokeDocumentShareLink(ctx: AuthContext, orgId: string, id: string, linkId: string) {
  await requireSharer(ctx, orgId);
  return { link: await sharing().revokeLink(orgId, id, linkId) };
}

export async function setDocumentApproval(ctx: AuthContext, orgId: string, id: string, body: z.infer<typeof approvalActionSchema>) {
  const member = await requireOrgPermission(ctx, orgId, 'documents.edit');
  return { approval: await sharing().setApproval(orgId, ctx.uid, id, body.action, member.permissions.includes('organization.manage' as never)) };
}

/** Renders the PDF on the server and emails it (Resend), optionally with a read-only link. */
export async function emailDocument(ctx: AuthContext, orgId: string, id: string, body: z.infer<typeof emailDocumentSchema>, origin: string) {
  const member = await requireSharer(ctx, orgId);
  const { ApiError } = await import('../http/errors.ts');
  const { getEmailConfig, sendEmail } = await import('../email/provider.ts');
  const cfg = getEmailConfig();
  if (cfg.provider === 'none') throw new ApiError(503, 'SERVICE_UNAVAILABLE', 'Email is not set up on this server (RESEND_API_KEY and EMAIL_FROM).');
  const { row } = await sharing().assertCanSend(orgId, id);
  const printable = await printableOf(row, (assetId) => privateAssetUrl(orgId, id, assetId, origin), { includeTranscripts: body.includeTranscripts });
  const { renderPdf } = await import('../documents/render-pdf.ts');
  const pdf = await renderPdf(printable.html);
  let shareUrl: string | null = null;
  if (body.includeShareLink) {
    const link = await sharing().createLink(orgId, ctx.uid, id, { expiresInDays: body.shareExpiresInDays ?? 14, label: `Email to ${body.to.join(', ')}`.slice(0, 120), recipientEmail: body.to[0] ?? null });
    shareUrl = `${origin}${link.path}`;
  }
  const { buildDocumentEmail, pdfAttachmentName } = await import('../documents/sharing.ts');
  const content = buildDocumentEmail({ message: body.message ?? '', title: printable.title, senderName: ctx.name || ctx.email, orgName: member.organizationName, shareUrl });
  const res = await sendEmail({
    to: body.to,
    subject: body.subject,
    text: content.text,
    html: content.html,
    replyTo: ctx.email || undefined,
    attachments: [{ filename: pdfAttachmentName(printable.title), content: pdf.toString('base64'), contentType: 'application/pdf' }],
  }, cfg);
  if (!res.ok) throw new ApiError(502, 'INTERNAL_ERROR', res.error ? `Email was not sent: ${res.error}` : 'Email was not sent.');
  return { sent: true, to: body.to, emailId: res.id ?? null, shareUrl, bytes: pdf.length, fileName: pdfAttachmentName(printable.title) };
}

// Public (token) access: no sign-in; images go through a token-scoped route so storage URLs stay private.

const publicAssetUrl = (origin: string, token: string, assetId: string) => `${origin}/api/public/pdf/${encodeURIComponent(token)}/assets/${encodeURIComponent(assetId)}`;

/** The shared document's printable HTML; counts a view when [countView]. */
export async function getSharedDocument(token: string, origin: string, opts: { countView?: boolean } = {}) {
  const { row } = await sharing().resolveToken(token, opts);
  const printable = await printableOf(row, async (assetId) => {
    await core().getAsset(row.organizationId, row.id, assetId);
    return publicAssetUrl(origin, token, assetId);
  });
  return { title: printable.title, html: printable.html, fileName: printable.fileName, pageCount: printable.pageCount, updatedAt: row.updatedAt, language: row.language };
}

export async function getSharedDocumentPdf(token: string, origin: string) {
  const shared = await getSharedDocument(token, origin);
  const { renderPdf } = await import('../documents/render-pdf.ts');
  return { pdf: await renderPdf(shared.html), fileName: shared.fileName };
}

export async function resolveSharedAsset(token: string, assetId: string, origin: string): Promise<{ redirect: string } | { data: Buffer; contentType: string }> {
  const { row } = await sharing().resolveToken(token);
  const asset = await core().getAsset(row.organizationId, row.id, assetId);
  if (asset.data) return { data: Buffer.from(asset.data, 'base64'), contentType: asset.contentType };
  if (store().kind === 'memory') throw new (await import('../http/errors.ts')).ApiError(404, 'NOT_FOUND', 'Image not found.');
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

// ── AI sync ──────────────────────────────────────────────────────────────────────────────
//
// When a meeting finishes processing, its saved documents and its project's documents are
// updated in the background (lib/pdfdoc/sync.ts decides what may change). Each document is
// synced on its own: one failing never stops the others, and nothing here can fail the
// meeting pipeline.

type FreshModule = typeof import('../../lib/pdfdoc/fresh.ts');
type MeetingDto = NonNullable<Awaited<ReturnType<typeof import('./meeting.service.ts').getMeetingForJob>>>;

function meetingSource(m: MeetingDto): import('../../lib/pdfdoc/fresh.ts').MeetingSource {
  return {
    id: m.id,
    title: m.title,
    createdAt: m.createdAt,
    summary: m.summary ?? undefined,
    analysis: (m.analysis ?? null) as Record<string, unknown> | null,
    transcript: (m.transcript ?? null) as import('../../lib/pdfdoc/fresh.ts').MeetingSource['transcript'],
    transcripts: (m.transcripts ?? null) as import('../../lib/pdfdoc/fresh.ts').MeetingSource['transcripts'],
  };
}

async function loadProjectSource(orgId: string, projectId: string) {
  const { gqlRead } = await import('../firebase/admin.ts');
  const res = await gqlRead<{ project: { organizationId: string; name: string; description?: string | null; timeline?: string | null; budget?: number | null; currency?: string | null; overview?: string | null; lead?: { name?: string | null } | null } | null }>(
    `query ServerDocProject($id: UUID!) {
      project(id: $id) { organizationId name description timeline budget currency overview lead { name } }
    }`,
    { id: projectId },
  );
  const p = res.project;
  if (!p || p.organizationId !== orgId) return null;
  return {
    id: projectId,
    name: p.name,
    leadName: p.lead?.name ?? undefined,
    description: p.description ?? undefined,
    timeline: p.timeline ?? undefined,
    budget: p.budget ?? null,
    currency: p.currency ?? undefined,
    overview: p.overview ?? undefined,
  };
}

/** Translates with the AI settings of [uid] (only text missing from a document's translation memory). */
function serverTranslator(uid: string | null, organizationId: string): import('../../lib/pdfdoc/fresh.ts').Translator | undefined {
  if (!uid) return undefined;
  return async (texts, target) => {
    const [{ resolveServerAiConfigForUser }, { translateTextsServer }] = await Promise.all([import('./ai.service.ts'), import('../ai/provider.ts')]);
    const cfg = await resolveServerAiConfigForUser(uid, { organizationId });
    const out = await translateTextsServer({ cfg, items: Object.entries(texts).map(([id, text]) => ({ id, text })), targetLanguage: target });
    return Object.fromEntries(out.map((t) => [t.id, t.text]));
  };
}

interface SyncSources {
  brand: string;
  meeting?: import('../../lib/pdfdoc/fresh.ts').MeetingSource | null;
  project?: import('../../lib/pdfdoc/fresh.ts').ProjectSource | null;
  meetings?: import('../../lib/pdfdoc/fresh.ts').MeetingSource[];
}

async function syncOne(orgId: string, row: import('../documents/store.ts').PdfDocumentRow, sources: SyncSources, uid: string | null, fresh: FreshModule) {
  const { syncPageDoc } = await import('../../lib/pdfdoc/sync.ts');
  const actor = uid ?? row.updatedByUid ?? row.createdByUid ?? 'system';
  let report: import('../../lib/pdfdoc/sync.ts').SyncReport | null = null;
  const res = await core().applyUpdate(orgId, actor, row.id, async (doc) => {
    const next = await fresh.freshContentFor(doc, sources, serverTranslator(uid ?? row.updatedByUid ?? row.createdByUid, orgId));
    if (!next) return null;
    const synced = syncPageDoc(doc, next.content, { now: new Date().toISOString(), source: sources.meeting?.id });
    report = synced.report;
    if (!synced.changed) return null;
    return next.translationMemory ? { ...synced.doc, meta: { ...synced.doc.meta, translationMemory: next.translationMemory } } : synced.doc;
  }, 'ai_sync');
  return { ...res, report: report as import('../../lib/pdfdoc/sync.ts').SyncReport | null };
}

/**
 * Background: updates every saved document of [meetingId] and of its project from the latest
 * AI content. Never throws; returns what happened per document.
 */
export async function syncDocumentsForMeeting(orgId: string, meetingId: string, opts: { uid?: string | null } = {}) {
  const results: Array<{ id: string; changed?: boolean; revision?: number; error?: string }> = [];
  try {
    const [{ getMeetingForJob, listProjectMeetingsForJob }, fresh, { AppConfig }] = await Promise.all([
      import('./meeting.service.ts'),
      import('../../lib/pdfdoc/fresh.ts'),
      import('../../app/config.ts'),
    ]);
    const meeting = await getMeetingForJob(orgId, meetingId);
    if (!meeting) return results;
    const rows = [
      ...(await core().listForScope(orgId, 'meeting', meetingId)),
      ...(meeting.projectId ? await core().listForScope(orgId, 'project', meeting.projectId) : []),
    ];
    if (!rows.length) return results;
    const sources: SyncSources = { brand: AppConfig.appName, meeting: meetingSource(meeting) };
    if (meeting.projectId && rows.some((r) => r.scopeKind === 'project')) {
      const [project, meetings] = await Promise.all([loadProjectSource(orgId, meeting.projectId), listProjectMeetingsForJob(orgId, meeting.projectId)]);
      sources.project = project;
      sources.meetings = meetings.map(meetingSource);
    }
    for (const row of rows) {
      try {
        const r = await syncOne(orgId, row, sources, opts.uid ?? null, fresh);
        results.push({ id: row.id, changed: r.changed, revision: r.revision });
      } catch (err) {
        results.push({ id: row.id, error: err instanceof Error ? err.message : String(err) });
        console.warn(`[documents] AI sync of ${row.id} failed:`, err);
      }
    }
  } catch (err) {
    console.warn(`[documents] AI sync for meeting ${meetingId} failed:`, err);
  }
  return results;
}

/** "Sync with latest AI" in the editor: syncs one document now. */
export async function syncDocumentNow(ctx: AuthContext, orgId: string, id: string) {
  await requireOrgPermission(ctx, orgId, 'documents.edit');
  const row = await core().load(orgId, id);
  const [{ getMeetingForJob, listProjectMeetingsForJob }, fresh, { AppConfig }] = await Promise.all([
    import('./meeting.service.ts'),
    import('../../lib/pdfdoc/fresh.ts'),
    import('../../app/config.ts'),
  ]);
  const sources: SyncSources = { brand: AppConfig.appName };
  if (row.scopeKind === 'meeting') {
    const meeting = await getMeetingForJob(orgId, row.scopeId);
    if (!meeting) throw new (await import('../http/errors.ts')).ApiError(404, 'NOT_FOUND', 'The meeting of this document no longer exists.');
    sources.meeting = meetingSource(meeting);
  } else if (row.scopeKind === 'project') {
    const [project, meetings] = await Promise.all([loadProjectSource(orgId, row.scopeId), listProjectMeetingsForJob(orgId, row.scopeId)]);
    if (!project) throw new (await import('../http/errors.ts')).ApiError(404, 'NOT_FOUND', 'The project of this document no longer exists.');
    sources.project = project;
    sources.meetings = meetings.map(meetingSource);
  } else {
    throw new (await import('../http/errors.ts')).ApiError(400, 'BAD_REQUEST', 'Plan documents are versioned: open the new plan version instead.');
  }
  const res = await syncOne(orgId, row, sources, ctx.uid, fresh);
  return { changed: res.changed, revision: res.revision, report: res.report, document: { ...res.document, store: documentStoreKind() } };
}

/**
 * Gives the latest analysis of [meetingId] stable item ids (carried over from the meeting's
 * earlier analyses and the project's other meetings) so document boxes keep their identity
 * across re-analyses. Stores them on the analysis row; no-op when it already has ids.
 */
export async function ensureStableItemIds(orgId: string, meetingId: string): Promise<void> {
  const [{ gqlRead, gqlWrite }, { assignStableItemIds }] = await Promise.all([import('../firebase/admin.ts'), import('../../lib/ai/item-ids.ts')]);
  type Row = { id: string; meetingId?: string | null; analysis: Record<string, unknown> | null };
  const res = await gqlRead<{ meeting: { organizationId: string; projectId: string | null; aiAnalyses_on_meeting: Row[] } | null }>(
    `query ServerDocMeetingAnalyses($id: UUID!) {
      meeting(id: $id) { organizationId projectId aiAnalyses_on_meeting(orderBy: [{ createdAt: DESC }], limit: 6) { id analysis } }
    }`,
    { id: meetingId },
  );
  const m = res.meeting;
  if (!m || m.organizationId !== orgId) return;
  const [latest, ...older] = m.aiAnalyses_on_meeting ?? [];
  if (!latest?.analysis || (latest.analysis as { itemIds?: unknown }).itemIds) return;
  let others: Row[] = [];
  if (m.projectId) {
    try {
      const p = await gqlRead<{ aiAnalyses: Row[] }>(
        `query ServerDocProjectAnalyses($projectId: UUID!) {
          aiAnalyses(where: { projectId: { eq: $projectId } }, orderBy: [{ createdAt: DESC }], limit: 60) { id meetingId analysis }
        }`,
        { projectId: m.projectId },
      );
      // Latest analysis per other meeting.
      const seen = new Set<string>([meetingId]);
      for (const r of p.aiAnalyses ?? []) {
        if (!r.meetingId || seen.has(r.meetingId)) continue;
        seen.add(r.meetingId);
        others.push(r);
      }
    } catch {
      others = [];
    }
  }
  const analysis = assignStableItemIds(latest.analysis, [...older, ...others].map((r) => r.analysis));
  await gqlWrite(
    `mutation ServerDocAnalysisItemIds($id: UUID!, $analysis: Any!) {
      aiAnalysis_update(id: $id, data: { analysis: $analysis })
    }`,
    { id: latest.id, analysis },
  );
}

/** Called when a meeting's analysis is saved (any processing path): stable ids, then document sync. */
export async function onMeetingAnalyzed(orgId: string, meetingId: string, uid?: string | null) {
  try {
    await ensureStableItemIds(orgId, meetingId);
  } catch (err) {
    console.warn(`[documents] stable item ids for meeting ${meetingId} failed:`, err);
  }
  return syncDocumentsForMeeting(orgId, meetingId, { uid });
}
