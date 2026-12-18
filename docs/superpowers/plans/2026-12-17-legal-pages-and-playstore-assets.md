# Public Legal Pages & Play Store Assets Implementation Plan

> **For agentic workers:** Follow TDD (`test-driven-development`) and `verification-before-completion`.

**Goal:** Publish public Privacy Policy and Terms & Conditions pages on `admin_web`, and design Google Play Store listing graphics on Canva using the existing app logo for user approval before promoting to Production.

**Architecture:**
- Centralize verified ResilienceSoft contact metadata and structured policy sections from `pasted-text.txt` in `admin_web/src/lib/legal/policies.ts`.
- Allow `/privacy-policy`, `/terms-and-conditions`, `/privacy`, and `/terms` in `admin_web/src/middleware.ts`.
- Render both pages via a shared `LegalDocumentView` component matching `admin_web`'s Fraunces + warm parchment / dark theme design system.
- Upload `flutter_app/assets/logo.png` to Canva, generate a 16:9/2:1 Feature Graphic and 9:16 Phone Feature Showcase designs, export PNGs, inspect them, and share them with the user before touching Play Console Production.

**Tech Stack:** Next.js 16 App Router, TypeScript, Tailwind CSS v4, Node built-in test runner (`node --test`), Canva MCP.

---

### Task 1: Policy Data & Public Middleware Guard (TDD)
- Write failing test `admin_web/src/lib/legal/policies.test.ts` verifying `isPublicPath` permits `/privacy-policy`, `/terms-and-conditions`, `/privacy`, `/terms`, rejects `/meetings`, and verifies `PRIVACY_POLICY` (14 sections) & `TERMS_AND_CONDITIONS` (18 sections) contain zero `[Insert ...]` placeholders.
- Run `npm test` to confirm failure.
- Implement `admin_web/src/lib/legal/policies.ts` and export `isPublicPath` in `admin_web/src/middleware.ts`.
- Re-run `npm test` to confirm pass.

### Task 2: Public Legal Routes & Shared UI
- Create `admin_web/src/components/legal/LegalDocumentView.tsx`.
- Create `admin_web/src/app/privacy-policy/page.tsx`, `admin_web/src/app/terms-and-conditions/page.tsx`, and redirect routes `admin_web/src/app/privacy/page.tsx`, `admin_web/src/app/terms/page.tsx`.
- Add subtle footer links to `/privacy-policy` and `/terms-and-conditions` in `admin_web/src/features/auth/LoginPage.tsx`.
- Run `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build` in `admin_web`.

### Task 3: Canva Play Store Graphics (with App Logo)
- Upload `flutter_app/assets/logo.png` to Canva (`create-upload-url` + POST raw bytes).
- Generate Feature Graphic (1024x500) and 3 Phone Showcase Graphics (1080x1920) on Canva referencing the uploaded logo and `pasted-text.txt` copy.
- Export PNGs, resize `app_icon.png` to 512x512 PNG, inspect every image, and attach them for user approval before Play Store upload & Production promotion.
