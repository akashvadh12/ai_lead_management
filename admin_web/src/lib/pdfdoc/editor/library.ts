/**
 * Organisation-wide document library used by the editor: templates and branding. API-backed
 * in the app; an in-memory version serves previews and tests.
 */

import { apiRequest } from '@/lib/api/client';
import type { OrgBranding } from '../branding.ts';
import { builtInTemplateSummaries, templateContentFromDoc, type TemplateMeta, type TemplateSummary } from '../templates.ts';
import type { PageDoc } from '../types.ts';

export interface BrandingState {
  branding: OrgBranding;
  /** False when nothing was saved yet (the value is a suggestion from the organisation profile). */
  saved: boolean;
  /** Whether the user may save organisation branding (organization.manage). */
  canManage?: boolean;
}

export interface DocumentLibrary {
  listTemplates(): Promise<{ items: TemplateSummary[]; builtIn: TemplateSummary[] }>;
  getTemplate(id: string): Promise<TemplateSummary & { content: PageDoc }>;
  saveTemplate(meta: TemplateMeta, content: PageDoc): Promise<TemplateSummary>;
  updateTemplate(id: string, patch: Partial<TemplateMeta>): Promise<TemplateSummary>;
  deleteTemplate(id: string): Promise<void>;
  getBranding(): Promise<BrandingState>;
  saveBranding(branding: OrgBranding): Promise<BrandingState>;
}

export function createApiLibrary(orgId: string): DocumentLibrary {
  const base = `/api/v1/organizations/${encodeURIComponent(orgId)}/documents`;
  return {
    async listTemplates() {
      return (await apiRequest<{ items: TemplateSummary[]; builtIn: TemplateSummary[] }>(`${base}/templates`, { cache: 'no-store' })).data;
    },
    async getTemplate(id) {
      return (await apiRequest<TemplateSummary & { content: PageDoc }>(`${base}/templates/${encodeURIComponent(id)}`, { cache: 'no-store' })).data;
    },
    async saveTemplate(meta, content) {
      return (await apiRequest<TemplateSummary>(`${base}/templates`, { method: 'POST', json: { ...meta, content } })).data;
    },
    async updateTemplate(id, patch) {
      return (await apiRequest<TemplateSummary>(`${base}/templates/${encodeURIComponent(id)}`, { method: 'PATCH', json: patch })).data;
    },
    async deleteTemplate(id) {
      await apiRequest(`${base}/templates/${encodeURIComponent(id)}`, { method: 'DELETE' });
    },
    async getBranding() {
      return (await apiRequest<BrandingState>(`${base}/branding`, { cache: 'no-store' })).data;
    },
    async saveBranding(branding) {
      return (await apiRequest<BrandingState>(`${base}/branding`, { method: 'PUT', json: branding })).data;
    },
  };
}

/** In-memory library (previews and tests). */
export function createLocalLibrary(initialBranding: OrgBranding, opts: { canManage?: boolean } = {}): DocumentLibrary & { templates: Map<string, TemplateSummary & { content: PageDoc }> } {
  const templates = new Map<string, TemplateSummary & { content: PageDoc }>();
  let branding: BrandingState = { branding: initialBranding, saved: false, canManage: opts.canManage ?? true };
  let n = 0;
  const strip = ({ content: _c, ...t }: TemplateSummary & { content: PageDoc }): TemplateSummary => t;
  return {
    templates,
    async listTemplates() {
      return { items: [...templates.values()].map(strip), builtIn: builtInTemplateSummaries() };
    },
    async getTemplate(id) {
      const t = templates.get(id);
      if (!t) throw new Error('Template not found.');
      return structuredClone(t);
    },
    async saveTemplate(meta, content) {
      n += 1;
      const c = templateContentFromDoc(content);
      const t = { id: `tpl_${n}`, name: meta.name, description: meta.description ?? '', audience: meta.audience ?? null, isDefault: !!meta.isDefault, pageCount: c.pages.length, content: c, updatedAt: new Date().toISOString() };
      if (t.isDefault) for (const o of templates.values()) if (o.audience === t.audience) o.isDefault = false;
      templates.set(t.id, t);
      return strip(t);
    },
    async updateTemplate(id, patch) {
      const t = templates.get(id);
      if (!t) throw new Error('Template not found.');
      Object.assign(t, { ...patch, description: patch.description ?? t.description, audience: patch.audience === undefined ? t.audience : (patch.audience ?? null) });
      if (patch.isDefault) for (const o of templates.values()) if (o.id !== id && o.audience === t.audience) o.isDefault = false;
      return strip(t);
    },
    async deleteTemplate(id) {
      templates.delete(id);
    },
    async getBranding() {
      return structuredClone(branding);
    },
    async saveBranding(b) {
      branding = { branding: structuredClone(b), saved: true, canManage: branding.canManage };
      return structuredClone(branding);
    },
  };
}
