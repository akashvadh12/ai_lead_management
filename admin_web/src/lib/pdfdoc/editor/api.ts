'use client';

/** API-backed persistence and "Edit PDF" entry points (open the saved document or create it). */

import { apiRequest, ApiClientError } from '@/lib/api/client';
import { translateTexts } from '../../pdf/client.ts';
import { pdfLabels, type DocLanguage } from '../../pdf/labels.ts';
import type { MeetingPdfInput } from '../../pdf/meeting.ts';
import { buildPlanPdfSections } from '../../pdf/plan.ts';
import { collectTexts } from '../../pdf/translate.ts';
import type { ProjectPlanData } from '../../plans/types.ts';
import { buildMeetingAudienceSections, buildProjectPdfContent, meetingPageDoc, planPageDoc, projectPageDoc, type ProjectContentInput } from '../convert.ts';
import { translationMemoryOf } from '../fresh.ts';
import type { RewriteItem } from '../rewrite.ts';
import { withFontMeasurer } from '../print.ts';
import type { DocAudience, DocScopeKind, PageDoc } from '../types.ts';
import { RevisionConflictError, type AiSyncReport, type DocumentPersistence, type DocumentRecord, type RevisionSummary } from './persistence.ts';

interface ApiDocument {
  id: string;
  revision: number;
  updatedAt: string;
  doc: PageDoc;
  store?: 'dataconnect' | 'memory';
  projectId?: string | null;
}

export function documentsBase(orgId: string): string {
  return `/api/v1/organizations/${encodeURIComponent(orgId)}/documents`;
}

export function createApiPersistence(orgId: string, docId: string): DocumentPersistence {
  const base = `${documentsBase(orgId)}/${encodeURIComponent(docId)}`;
  const toRecord = (d: ApiDocument): DocumentRecord => ({ id: d.id, revision: d.revision, updatedAt: d.updatedAt, doc: d.doc, store: d.store, projectId: d.projectId ?? null });
  return {
    async load() {
      return toRecord((await apiRequest<ApiDocument>(base, { cache: 'no-store' })).data);
    },
    async save(doc, baseRevision) {
      try {
        return (await apiRequest<{ revision: number; updatedAt: string }>(base, { method: 'PUT', json: { baseRevision, content: doc } })).data;
      } catch (err) {
        if (err instanceof ApiClientError && err.status === 409) {
          const details = err.details as { currentRevision?: number } | undefined;
          throw new RevisionConflictError(details?.currentRevision ?? -1);
        }
        throw err;
      }
    },
    async listRevisions() {
      return (await apiRequest<{ items: RevisionSummary[] }>(`${base}/revisions`, { cache: 'no-store' })).data.items;
    },
    async getRevision(revision) {
      return (await apiRequest<{ doc: PageDoc }>(`${base}/revisions/${revision}`, { cache: 'no-store' })).data.doc;
    },
    async restore(revision) {
      return toRecord((await apiRequest<ApiDocument>(`${base}/revisions/${revision}`, { method: 'POST', json: {} })).data);
    },
    async uploadImage(file) {
      const { data } = await apiRequest<{ assetId: string; url: string; upload: { url: string; method: 'PUT' | 'POST'; headers: Record<string, string> } }>(`${base}/assets`, {
        method: 'POST',
        json: { contentType: file.type, bytes: file.size },
      });
      if (data.upload.url.startsWith('/api/')) {
        await apiRequest(data.upload.url, { method: data.upload.method, body: file, headers: data.upload.headers });
      } else {
        const res = await fetch(data.upload.url, { method: data.upload.method, body: file, headers: data.upload.headers });
        if (!res.ok) throw new Error('Could not upload the image.');
      }
      return { assetId: data.assetId, url: data.url };
    },
    assetUrl(assetId) {
      return `${base}/assets/${encodeURIComponent(assetId)}`;
    },
    async labelRevision(revision, label) {
      return (await apiRequest<{ revision: number; label: string | null }>(`${base}/revisions/${revision}`, { method: 'PATCH', json: { label } })).data;
    },
    async rewrite(req) {
      return (await apiRequest<{ items: RewriteItem[] }>(`${base}/rewrite`, { method: 'POST', json: req })).data;
    },
    async syncWithAi() {
      const { data } = await apiRequest<{ changed: boolean; report: AiSyncReport | null; document: ApiDocument }>(`${base}/sync`, { method: 'POST', json: {} });
      return { changed: data.changed, report: data.report, record: toRecord(data.document) };
    },
  };
}

async function openOrCreate(orgId: string, body: Record<string, unknown>): Promise<string> {
  const { data } = await apiRequest<{ document: { id: string } }>(documentsBase(orgId), { method: 'POST', json: body });
  return data.document.id;
}

async function existing(orgId: string, q: Record<string, string>): Promise<string | null> {
  const qs = new URLSearchParams(q).toString();
  const { data } = await apiRequest<{ items: Array<{ id: string }> }>(`${documentsBase(orgId)}?${qs}`, { cache: 'no-store' });
  return data.items[0]?.id ?? null;
}

/** The saved document id for one (scope, audience, language), or null when it was never opened. */
export function findDocument(orgId: string, scopeKind: DocScopeKind, scopeId: string, audience: DocAudience, language: DocLanguage): Promise<string | null> {
  return existing(orgId, { scopeKind, scopeId, audience, language });
}

/**
 * Opens the saved project document (every meeting of the project), creating it from the
 * meetings' AI notes the first time.
 */
export async function openProjectDocument(opts: {
  orgId: string;
  projectId: string;
  audience: DocAudience;
  language: DocLanguage;
  brand: string;
  content: ProjectContentInput;
}): Promise<string> {
  const found = await existing(opts.orgId, { scopeKind: 'project', scopeId: opts.projectId, audience: opts.audience, language: opts.language });
  if (found) return found;
  let translations: Record<string, string> | null = null;
  let texts: Record<string, string> = {};
  if (opts.language !== 'en') {
    const labels = pdfLabels(opts.language);
    ({ texts } = collectTexts((tr) => buildProjectPdfContent(opts.content, labels, opts.language, opts.audience, tr)));
    if (Object.keys(texts).length) translations = await translateTexts(texts, opts.language);
  }
  const doc = await withFontMeasurer((measurer) =>
    projectPageDoc(
      { ...opts.content, id: `project-${opts.projectId}-${opts.audience}-${opts.language}`, projectId: opts.projectId, audience: opts.audience, language: opts.language, brand: opts.brand, translations, now: new Date().toISOString() },
      { measurer },
    ),
  );
  return openOrCreate(opts.orgId, { scopeKind: 'project', scopeId: opts.projectId, projectId: opts.projectId, audience: opts.audience, language: opts.language, content: withTranslationMemory(doc, texts, translations) });
}

/** Keeps the translations so AI sync reuses them for unchanged text (no spurious updates). */
function withTranslationMemory(doc: PageDoc, texts: Record<string, string>, translations: Record<string, string> | null): PageDoc {
  if (!translations) return doc;
  return { ...doc, meta: { ...doc.meta, translationMemory: translationMemoryOf(texts, translations) } };
}

/** Opens the saved meeting document (client or team), creating it from the meeting content the first time. */
export async function openMeetingDocument(opts: {
  orgId: string;
  meetingId: string;
  projectId?: string | null;
  audience: DocAudience;
  language: DocLanguage;
  brand: string;
  title: string;
  subtitle?: string;
  content: MeetingPdfInput;
}): Promise<string> {
  const found = await existing(opts.orgId, { scopeKind: 'meeting', scopeId: opts.meetingId, audience: opts.audience, language: opts.language });
  if (found) return found;
  let translations: Record<string, string> | null = null;
  let texts: Record<string, string> = {};
  if (opts.language !== 'en') {
    const labels = pdfLabels(opts.language);
    ({ texts } = collectTexts((tr) => buildMeetingAudienceSections(opts.content, labels, opts.language, opts.audience, tr)));
    if (Object.keys(texts).length) translations = await translateTexts(texts, opts.language);
  }
  const doc = await withFontMeasurer((measurer) =>
    meetingPageDoc(
      { id: `meeting-${opts.meetingId}-${opts.audience}-${opts.language}`, meetingId: opts.meetingId, audience: opts.audience, language: opts.language, brand: opts.brand, title: opts.title, subtitle: opts.subtitle, content: opts.content, translations, now: new Date().toISOString() },
      { measurer },
    ),
  );
  return openOrCreate(opts.orgId, { scopeKind: 'meeting', scopeId: opts.meetingId, projectId: opts.projectId ?? null, audience: opts.audience, language: opts.language, content: withTranslationMemory(doc, texts, translations) });
}

/** Opens the saved plan document, creating it from the plan the first time. */
export async function openPlanDocument(opts: {
  orgId: string;
  planId: string;
  projectId: string;
  audience: DocAudience;
  language: DocLanguage;
  brand: string;
  title: string;
  subtitle?: string;
  projectName?: string;
  version: number;
  plan: ProjectPlanData;
  translate: boolean;
}): Promise<string> {
  const found = await existing(opts.orgId, { scopeKind: 'plan', scopeId: opts.planId, audience: opts.audience, language: opts.language });
  if (found) return found;
  let translations: Record<string, string> | null = null;
  if (opts.translate) {
    const labels = pdfLabels(opts.language);
    const { texts } = collectTexts((tr) => {
      tr('title', opts.title);
      return buildPlanPdfSections(opts.plan, labels, tr);
    });
    if (Object.keys(texts).length) translations = await translateTexts(texts, opts.language);
  }
  const title = translations?.title?.trim() || opts.title;
  const doc = await withFontMeasurer((measurer) =>
    planPageDoc(
      { id: `plan-${opts.planId}-${opts.audience}-${opts.language}`, planId: opts.planId, audience: opts.audience, language: opts.language, brand: opts.brand, title, subtitle: opts.subtitle, projectName: opts.projectName, version: opts.version, plan: opts.plan, translations, now: new Date().toISOString() },
      { measurer },
    ),
  );
  return openOrCreate(opts.orgId, { scopeKind: 'plan', scopeId: opts.planId, projectId: opts.projectId, audience: opts.audience, language: opts.language, content: doc });
}
