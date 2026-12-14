# AI Gaps, Improvement Suggestions & Client Q&A / Remarks Design

**Date:** 2026-12-11  
**Scope:** `admin_web` (LangGraph backend, REST APIs, Public Client Q&A Portal, PDF builder, Web UI) & `flutter_app` (Flutter Meeting UI)

---

## 1. Goals

1. **Proactive AI Gap & Improvement Discovery (LangGraph Node)**:
   - Extend `meeting-graph.ts` with a new **`discover_gaps`** node (running right after `verify_and_refine`, with its own live stage pill `"Gaps & Ideas"` in `AiStageStepper`).
   - Using `ChatGoogleGenerativeAI` + strict Zod schema, the AI inspects the transcript + extracted requirements + project context and produces:
     - **`gaps`**: Concrete missing details or blind spots (e.g., unclear budget, missing user roles, undefined hosting/security, ambiguous deadline) with `id`, `title`, `detail`, `severity` (`high | medium | low`), and `includeInPdf` (default `true` for Team PDF).
     - **`improvements`**: Proactive product, UX, or technical suggestions we can pitch to the client to add value (`id`, `title`, `detail`, `impact`, `includeInPdf`).
     - **`followUpQuestions`**: Actionable, polite client-ready questions (`id`, `question`, `reason`, `category`, `answer`, `remarks`, `answeredBy` (`'team' | 'client'`), `answeredAt`, `includeInPdf`).
   - Also provide an on-demand **"Refresh Gaps & Ideas"** endpoint (`POST .../meetings/[meetingId]/gaps/analyze`) so existing already-transcribed meetings can generate gaps, improvements, and follow-up questions without re-transcribing!

2. **Two-Way Client Q&A & Extra Remarks Capture**:
   - **Team Capture (Web & Flutter)**: Inside the meeting view, team members can:
     - Edit/add/remove follow-up questions, gaps, and improvements.
     - Type the **Client's Answer** and **Extra Remarks** inline.
     - Copy all unanswered questions as a clean WhatsApp/Email message in 1 click.
     - Toggle **`Include in PDF`** per section (`includeGaps`, `includeImprovements`, `includeUnansweredQuestions`, `includeAnsweredQa`) and per individual item.
   - **Public Shareable Client Q&A Link**:
     - Team clicks **"Share Client Q&A Link"** → `POST /api/v1/organizations/[orgId]/meetings/[meetingId]/qa-link` generates a secure, unguessable share token stored in GCS (`qa-links/{token}.json`) and returns `/qa/{token}`.
     - Client opens `/qa/{token}` (no login required, clean branded page) → sees the meeting summary (optional), the open follow-up questions, and an **Extra Remarks / Additional Notes** box.
     - When the client submits (`POST /api/public/qa/[token]`), their answers & extra remarks are saved directly onto the meeting's latest `MeetingAnalysis.analysis` JSON (marking `answeredBy: 'client'`, `answeredAt`), and automatically enabled for PDF export!

3. **Seamless PDF & PageDoc Integration**:
   - Extend `MeetingPdfAnalysis` and `buildMeetingPdfSections` (`admin_web/src/lib/pdf/meeting.ts`) + `pdfLabels` (`labels.ts`) to render:
     - **Identified Gaps** (when `pdfOptions.includeGaps` is on; Team PDF by default, toggleable)
     - **Suggested Improvements** (when `pdfOptions.includeImprovements` is on)
     - **Client Q&A & Extra Remarks** (answered questions + client/team extra remarks, included on both Team & Client PDFs when toggled on)
     - **Open Follow-Up Questions** (unanswered questions, when `pdfOptions.includeUnansweredQuestions` is on)
   - Because `pdfdoc/convert.ts` delegates to `buildMeetingPdfSections`, both direct PDF exports AND the PDF Studio editor pick up the new sections automatically!

---

## 2. Data Model (Zero Schema Migration)

Stored inside `MeetingAnalysis.analysis` JSON under a typed `insights` object (backward-compatible with all existing analyses):

```ts
export interface MeetingGapItem {
  id: string;
  title: string;
  detail: string;
  severity: 'high' | 'medium' | 'low';
  includeInPdf?: boolean;
}

export interface MeetingImprovementItem {
  id: string;
  title: string;
  detail: string;
  impact?: string;
  includeInPdf?: boolean;
}

export interface MeetingFollowUpQuestion {
  id: string;
  question: string;
  reason?: string;
  category?: string;
  answer?: string;
  remarks?: string;
  answeredBy?: 'team' | 'client';
  answeredAt?: string;
  includeInPdf?: boolean;
}

export interface MeetingInsightsPdfOptions {
  includeGaps: boolean;
  includeImprovements: boolean;
  includeUnansweredQuestions: boolean;
  includeAnsweredQa: boolean;
}

export interface MeetingInsightsData {
  gaps: MeetingGapItem[];
  improvements: MeetingImprovementItem[];
  followUpQuestions: MeetingFollowUpQuestion[];
  clientExtraRemarks?: string;
  pdfOptions: MeetingInsightsPdfOptions;
  qaShareToken?: string;
  generatedAt?: string;
}
```

---

## 3. API Endpoints (`admin_web`)

1. `PATCH /api/v1/organizations/[orgId]/meetings/[meetingId]/insights`
   - Saves edits to `gaps`, `improvements`, `followUpQuestions` (answers/remarks/includeInPdf), `clientExtraRemarks`, and `pdfOptions` onto the latest `MeetingAnalysis` row.
2. `POST /api/v1/organizations/[orgId]/meetings/[meetingId]/insights/generate`
   - Runs the LangGraph `discover_gaps` generator on an existing meeting's transcript & analysis and persists `insights`.
3. `POST /api/v1/organizations/[orgId]/meetings/[meetingId]/qa-link`
   - Creates (or returns existing) shareable client Q&A token stored in GCS (`qa-links/{token}.json`) and returns `{ token, url }`.
4. `GET /api/public/qa/[token]` & `POST /api/public/qa/[token]`
   - Public (token-authenticated) endpoints for the Client Q&A page `/qa/[token]`.
   - `GET`: Returns meeting title, project name, unanswered/answered questions, and existing extra remarks (never exposes internal team gaps or sensitive org data).
   - `POST`: Saves client's answers + `clientExtraRemarks` into the meeting's analysis `insights` and triggers realtime sync.

---

## 4. UI Components

- **Web (`admin_web`)**:
  - `admin_web/src/features/meetings/MeetingInsightsPanel.tsx`: Clean tabbed/grouped panel inside the meeting view (`Follow-Up Q&A`, `Gaps`, `Improvements`) with inline answer/remarks inputs, **Copy Questions**, **Share Client Q&A Link**, **PDF Inclusion Toggles**, and **Generate / Refresh with AI**.
  - `admin_web/src/app/qa/[token]/page.tsx`: Minimal, high-trust public Client Q&A page where clients answer questions and add extra remarks.
- **Flutter (`flutter_app`)**:
  - `flutter_app/lib/features/meetings/presentation/widgets/meeting_insights_card.dart`: Native Flutter card inside the meeting detail screen showing Gaps, Improvements, Follow-Up Questions with inline answer/remarks editing, Copy Questions, Share Client Q&A Link, and PDF inclusion toggles.

---

## 5. Verification Plan
- Unit tests for:
  - `discover_gaps` LangGraph node & `insights` Zod schema normalization
  - `buildMeetingPdfSections` with all `pdfOptions` toggle combinations (gaps, improvements, answered Q&A, extra remarks, unanswered questions)
- `npm test` & `tsc` check on all touched files in `admin_web`.
- `flutter analyze` on all new/modified Flutter files.
