/**
 * Read-only client share links and the "approve before sending" gate for editable PDFs
 * (pdf-editor step 7). Independent of auth wiring so it can be unit-tested with the memory store.
 */

import { createHash, randomBytes } from 'node:crypto';
import { z } from 'zod';
import { orgBrandingSchema } from '../../lib/pdfdoc/branding.ts';
import { ApiError } from '../http/errors.ts';
import type { DocumentStore, PdfDocumentRow, PdfShareLinkRow } from './store.ts';

export const SHARE_EXPIRY_DAYS = [7, 14, 30] as const;
const TOKEN_RE = /^[A-Za-z0-9_-]{32,64}$/;
const DAY_MS = 86_400_000;

export const createShareLinkSchema = z.object({
  /** 7 / 14 / 30 days, or null for a link that never expires. */
  expiresInDays: z.union([z.literal(7), z.literal(14), z.literal(30), z.null()]).default(14),
  label: z.string().trim().max(120).optional().nullable(),
  recipientEmail: z.string().trim().toLowerCase().email().max(254).optional().nullable(),
});

export const approvalActionSchema = z.object({ action: z.enum(['request', 'approve', 'reset']) });

export const emailDocumentSchema = z.object({
  to: z.array(z.string().trim().toLowerCase().email().max(254)).min(1, 'Add at least one recipient.').max(10, 'Up to 10 recipients.'),
  subject: z.string().trim().min(1, 'Add a subject.').max(200),
  message: z.string().trim().max(5000).optional().default(''),
  includeShareLink: z.boolean().optional().default(false),
  /** Put the transcript in the emailed PDF. Off unless asked for. */
  includeTranscripts: z.boolean().optional().default(false),
  shareExpiresInDays: z.union([z.literal(7), z.literal(14), z.literal(30), z.null()]).optional().default(14),
});

export const hashShareToken = (token: string) => createHash('sha256').update(token).digest('hex');
export const newShareToken = () => randomBytes(24).toString('base64url');
export const isShareTokenShape = (token: string) => TOKEN_RE.test(token);

export type ApprovalStatus = 'not_required' | 'draft' | 'pending_approval' | 'approved';

/** Effective approval: an approval counts only for the revision it was given on. */
export function approvalState(row: PdfDocumentRow, requireClientApproval: boolean) {
  const required = requireClientApproval && row.audience === 'client';
  const approvedNow = row.approvalStatus === 'approved' && row.approvedRevision === row.revision;
  let status: ApprovalStatus = 'not_required';
  if (required) status = approvedNow ? 'approved' : row.approvalStatus === 'pending_approval' ? 'pending_approval' : 'draft';
  return {
    required,
    status,
    /** Approved earlier, then edited: needs approving again. */
    stale: row.approvalStatus === 'approved' && !approvedNow,
    approvedByUid: approvedNow ? (row.approvedByUid ?? null) : null,
    approvedAt: approvedNow ? (row.approvedAt ?? null) : null,
    approvedRevision: approvedNow ? (row.approvedRevision ?? null) : null,
    canSend: !required || approvedNow,
  };
}

export type LinkStatus = 'active' | 'expired' | 'revoked';

export function linkStatus(link: Pick<PdfShareLinkRow, 'expiresAt' | 'revokedAt'>, now = Date.now()): LinkStatus {
  if (link.revokedAt) return 'revoked';
  if (link.expiresAt && Date.parse(link.expiresAt) <= now) return 'expired';
  return 'active';
}

export function serializeShareLink(link: PdfShareLinkRow, now = Date.now()) {
  return {
    id: link.id,
    tokenPrefix: link.tokenPrefix,
    label: link.label,
    recipientEmail: link.recipientEmail,
    createdAt: link.createdAt,
    expiresAt: link.expiresAt,
    revokedAt: link.revokedAt,
    status: linkStatus(link, now),
    viewCount: link.viewCount,
    firstViewedAt: link.firstViewedAt,
    lastViewedAt: link.lastViewedAt,
  };
}

export const sharePath = (token: string) => `/share/${token}`;

export function createSharingCore(store: DocumentStore, clock: () => number = Date.now) {
  async function load(organizationId: string, id: string) {
    const row = await store.get(id);
    if (!row || row.organizationId !== organizationId) throw new ApiError(404, 'NOT_FOUND', 'Document not found.');
    return row;
  }

  async function requiresApproval(organizationId: string): Promise<boolean> {
    const row = await store.getBranding(organizationId);
    const parsed = row ? orgBrandingSchema.safeParse(row.branding) : null;
    return parsed?.success ? parsed.data.requireClientApproval === true : false;
  }

  async function approvalOf(organizationId: string, id: string) {
    const row = await load(organizationId, id);
    return { row, approval: approvalState(row, await requiresApproval(organizationId)) };
  }

  /** Throws 409 APPROVAL_REQUIRED when a client document must be approved first. */
  async function assertCanSend(organizationId: string, id: string) {
    const res = await approvalOf(organizationId, id);
    if (!res.approval.canSend) {
      throw new ApiError(409, 'CONFLICT', 'This client document must be approved before it can be shared or emailed.', { reason: 'APPROVAL_REQUIRED', approvalStatus: res.approval.status });
    }
    return res;
  }

  return {
    load,
    requiresApproval,
    approvalOf,
    assertCanSend,

    async setApproval(organizationId: string, uid: string, id: string, action: z.infer<typeof approvalActionSchema>['action'], canApprove: boolean) {
      const { row, approval } = await approvalOf(organizationId, id);
      if (!approval.required) throw new ApiError(400, 'BAD_REQUEST', 'This document does not need approval.');
      if (action === 'request') {
        if (approval.status === 'approved') return approval;
        await store.setApproval(id, { approvalStatus: 'pending_approval', approvalRequestedByUid: uid, approvedByUid: null, approvedAt: null, approvedRevision: null });
      } else if (action === 'approve') {
        if (!canApprove) throw new ApiError(403, 'FORBIDDEN', 'Only organisation admins can approve client documents.');
        await store.setApproval(id, { approvalStatus: 'approved', approvalRequestedByUid: row.approvalRequestedByUid ?? null, approvedByUid: uid, approvedAt: new Date(clock()).toISOString(), approvedRevision: row.revision });
      } else {
        await store.setApproval(id, { approvalStatus: 'draft', approvalRequestedByUid: null, approvedByUid: null, approvedAt: null, approvedRevision: null });
      }
      return (await approvalOf(organizationId, id)).approval;
    },

    async createLink(organizationId: string, uid: string, id: string, body: z.infer<typeof createShareLinkSchema>) {
      await assertCanSend(organizationId, id);
      const token = newShareToken();
      const expiresAt = body.expiresInDays ? new Date(clock() + body.expiresInDays * DAY_MS).toISOString() : null;
      const link = await store.insertShareLink({
        organizationId,
        documentId: id,
        tokenHash: hashShareToken(token),
        tokenPrefix: token.slice(0, 6),
        label: body.label || null,
        recipientEmail: body.recipientEmail || null,
        createdByUid: uid,
        expiresAt,
      });
      return { link: serializeShareLink(link, clock()), token, path: sharePath(token) };
    },

    async listLinks(organizationId: string, id: string) {
      await load(organizationId, id);
      const now = clock();
      return (await store.listShareLinks(id)).map((l) => serializeShareLink(l, now));
    },

    async revokeLink(organizationId: string, id: string, linkId: string) {
      const link = await store.getShareLink(linkId);
      if (!link || link.organizationId !== organizationId || link.documentId !== id) throw new ApiError(404, 'NOT_FOUND', 'Share link not found.');
      await store.revokeShareLink(linkId, new Date(clock()).toISOString());
      return serializeShareLink({ ...link, revokedAt: link.revokedAt ?? new Date(clock()).toISOString() }, clock());
    },

    /**
     * Resolves a public token to its document. Unknown, revoked and expired links all fail the
     * same way (404) so tokens cannot be probed. [countView] records a view.
     */
    async resolveToken(token: string, opts: { countView?: boolean } = {}) {
      if (!isShareTokenShape(token)) throw new ApiError(404, 'NOT_FOUND', 'This link is invalid or has expired.');
      const link = await store.getShareLinkByHash(hashShareToken(token));
      if (!link || linkStatus(link, clock()) !== 'active') throw new ApiError(404, 'NOT_FOUND', 'This link is invalid or has expired.');
      const row = await store.get(link.documentId);
      if (!row || row.organizationId !== link.organizationId) throw new ApiError(404, 'NOT_FOUND', 'This link is invalid or has expired.');
      // A client document that lost its approval (edited since) stops being shown.
      if (!approvalState(row, await requiresApproval(row.organizationId)).canSend) throw new ApiError(404, 'NOT_FOUND', 'This document is being updated. Ask the sender for a new link.');
      if (opts.countView) await store.recordShareView(link.id, new Date(clock()).toISOString());
      return { link, row };
    },
  };
}

/** Safe `<title>.pdf` attachment name. */
export function pdfAttachmentName(title: string): string {
  const base = title
    .normalize('NFC')
    // oxlint-disable-next-line no-control-regex -- strip control characters from file names
    .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120);
  return `${base || 'document'}.pdf`;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** Plain-text and HTML body of the "here is your PDF" email. */
export function buildDocumentEmail(opts: { message: string; title: string; senderName: string; orgName: string; shareUrl?: string | null }) {
  const lines = [opts.message.trim(), '', `Attached: ${opts.title}.pdf`];
  if (opts.shareUrl) lines.push(`View online: ${opts.shareUrl}`);
  lines.push('', `— ${opts.senderName}${opts.orgName ? `, ${opts.orgName}` : ''}`);
  const text = lines.filter((l, i) => !(i === 0 && !l)).join('\n');
  const html = `<div style="font-family:system-ui,-apple-system,Segoe UI,sans-serif;font-size:14px;line-height:1.55;color:#0f172a">
${opts.message.trim() ? `<p>${esc(opts.message.trim()).replace(/\n/g, '<br>')}</p>` : ''}
<p>The PDF <strong>${esc(opts.title)}</strong> is attached.</p>
${opts.shareUrl ? `<p><a href="${esc(opts.shareUrl)}" style="display:inline-block;padding:9px 16px;background:#2563eb;color:#fff;border-radius:8px;text-decoration:none">View online</a></p>` : ''}
<p style="color:#64748b">— ${esc(opts.senderName)}${opts.orgName ? `, ${esc(opts.orgName)}` : ''}</p></div>`;
  return { text, html };
}
