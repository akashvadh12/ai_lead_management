'use client';

import { apiGet, apiPatch, apiPost } from '@/lib/api/client';
import type { ProjectPlanData, ProjectPlanRecord } from '@/lib/plans/types';

/** Typed client for the Briefly AI endpoints (same routes the Flutter app uses). */

export interface DashboardData {
  stats: {
    projects: { total: number; thisMonth: number; trendPct: number };
    activeProjects: number;
    activeLeads?: number;
    sessions: { total: number; thisMonth: number; trendPct: number };
    transcripts: { total: number; thisMonth: number; trendPct: number };
    analyses: { total: number; thisMonth: number; trendPct: number };
    plans: { total: number; thisMonth: number; trendPct: number };
    totalMinutes: number;
  };
  series: Array<{ month: string; sessions: number; analyses: number; plans: number }>;
  statusCounts: Record<string, number>;
  leadPipeline?: Record<string, number>;
  followUpLeads?: Array<{
    id: string;
    name: string;
    status: string;
    priority: string;
    lastContactedAt: string;
  }>;
  recentSessions: Array<{
    id: string;
    title: string;
    status: string;
    source: string;
    projectId: string | null;
    projectName: string;
    leadName: string;
    durationSeconds: number;
    hasAudio: boolean;
    hasAnalysis: boolean;
    createdByName: string;
    createdAt: string;
  }>;
  delivery: { emailConfigured: boolean };
}

export interface TranscriptSegment {
  start: string;
  end?: string;
  speaker: string;
  text: string;
}

export interface SessionRecord {
  id: string;
  organizationId: string;
  leadId: string | null;
  leadName: string;
  projectId: string | null;
  projectName: string;
  title: string;
  status: string;
  source: string;
  language: string;
  durationSeconds: number;
  analysisId: string | null;
  summary: string;
  errorMessage: string;
  provider: string;
  transcriptionModel: string | null;
  analysisModel: string | null;
  audioStoragePath: string | null;
  audioFileName: string | null;
  audioMimeType: string | null;
  audioBytes: number | null;
  transcript: { language?: string; speakers?: string[]; segments: TranscriptSegment[]; fullText: string } | null;
  transcripts: Record<string, { language?: string; fullText: string; segments?: TranscriptSegment[] }>;
  pendingLanguages?: string[];
  translationErrors?: Record<string, string>;
  analysis: Record<string, unknown> | null;
  createdBy: string;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
}

export interface DeliveryResult {
  recipients: Array<{ uid: string | null; name: string; inApp: boolean; email: string; error?: string }>;
  emailProvider: 'resend' | 'none';
  sentAt: string;
}

export interface SendInput {
  recipientUids?: string[];
  emails?: string[];
  message?: string;
}

const org = (orgId: string) => `/organizations/${orgId}`;

export const brieflyApi = {
  dashboard: (orgId: string) => apiGet<DashboardData>(`${org(orgId)}/dashboard`),
  projectSessions: (orgId: string, projectId: string) =>
    apiGet<{ items: SessionRecord[] }>(`${org(orgId)}/projects/${projectId}/sessions`),
  sessions: (orgId: string) => apiGet<{ items: SessionRecord[] }>(`${org(orgId)}/meetings?limit=200`),
  session: (orgId: string, meetingId: string) => apiGet<SessionRecord>(`${org(orgId)}/meetings/${meetingId}`),
  moveSession: (
    orgId: string,
    meetingId: string,
    body: { projectId: string | null } | { newProject: { name: string; leadId?: string } },
  ) => apiPost<SessionRecord>(`${org(orgId)}/meetings/${meetingId}/move`, body),
  audioUrl: (orgId: string, meetingId: string) =>
    apiGet<{ url: string; expiresAt: string }>(`${org(orgId)}/meetings/${meetingId}/recording/download-url`),
  transcribe: (
    orgId: string,
    meetingId: string,
    body: { language?: string; languages?: string[]; analyze?: boolean; onlyMissing?: boolean },
  ) => apiPost<SessionRecord>(`${org(orgId)}/meetings/${meetingId}/transcribe`, body),
  analyze: (orgId: string, meetingId: string) => apiPost<SessionRecord>(`${org(orgId)}/meetings/${meetingId}/analyze`, {}),
  sendAnalysis: (orgId: string, meetingId: string, body: SendInput) =>
    apiPost<DeliveryResult>(`${org(orgId)}/meetings/${meetingId}/send`, body),
  projectPlans: (orgId: string, projectId: string) =>
    apiGet<{ items: ProjectPlanRecord[] }>(`${org(orgId)}/projects/${projectId}/plans`),
  orgPlans: (orgId: string) => apiGet<{ items: ProjectPlanRecord[] }>(`${org(orgId)}/plans`),
  plan: (orgId: string, projectId: string, planId: string) =>
    apiGet<ProjectPlanRecord>(`${org(orgId)}/projects/${projectId}/plans/${planId}`),
  generatePlan: (
    orgId: string,
    projectId: string,
    body: {
      instructions?: string;
      startDate?: string;
      reviseFromPlanId?: string;
      meetingIds?: string[];
      language?: 'en' | 'hi' | 'hinglish';
    },
  ) => apiPost<ProjectPlanRecord>(`${org(orgId)}/projects/${projectId}/plans`, body),
  updatePlan: (
    orgId: string,
    projectId: string,
    planId: string,
    body: { title?: string; status?: string; plan?: ProjectPlanData },
  ) => apiPatch<ProjectPlanRecord>(`${org(orgId)}/projects/${projectId}/plans/${planId}`, body),
  sendPlan: (orgId: string, projectId: string, planId: string, body: SendInput) =>
    apiPost<DeliveryResult>(`${org(orgId)}/projects/${projectId}/plans/${planId}/send`, body),
  notifications: (orgId: string) =>
    apiGet<{
      items: Array<{ id: string; projectId: string | null; entityType: string; entityId: string; subject: string; body: string; channel: string; deliveryStatus: string; senderName: string; readAt: string | null; createdAt: string }>;
      unread: number;
    }>(`${org(orgId)}/notifications`),
  markRead: (orgId: string, id: string) => apiPost(`${org(orgId)}/notifications/${id}/read`, {}),
  members: (orgId: string) =>
    apiGet<{ members: Array<{ userUid: string; name: string; email: string; role: string; status: string }> }>(
      `${org(orgId)}/members`,
    ),
};
