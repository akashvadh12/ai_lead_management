# Transcript Speaker Map + Chat Bubbles Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let users assign leads/team/custom names to transcript speakers and show WhatsApp-style chat bubbles (me right, others left) in Flutter and admin web.

**Architecture:** Keep segment speaker IDs stable (`spk_N`). Persist person assignment in `transcript.speakerMap`. Optional `Meeting.attendees` feeds the STT prompt and soft-suggest UI. Remap updates the map (and merge remaps IDs) without re-transcription. Chat alignment uses `type==user && refId==currentUserId`.

**Tech Stack:** Flutter (Dart), Next.js/admin_web (TypeScript), Cloud Functions (`meeting_processor`), Data Connect (`Meeting.attendees: Any`).

**Spec:** `docs/superpowers/specs/2026-12-15-transcript-speaker-map-chat-design.md`

## Global Constraints

- No true acoustic diarization in v1.
- No per-segment speaker edit UI in v1.
- Never auto-commit attendee↔speaker soft-suggest without user confirm.
- Remap must not re-run STT.
- Only schema change allowed: `Meeting.attendees: Any` (default empty).
- No new Speakers table; no new npm/Flutter dependencies.
- Flutter + admin web ship together for the same JSON shape.
- Backward compatible: old transcripts without `speakerMap` still render.

## File map

| Unit | Path | Responsibility |
|------|------|----------------|
| TS speaker core | `admin_web/src/server/ai/speakers/core.ts` | normalize labels→`spk_N`, merge, resolveDisplayName, applyMap |
| TS tests | `admin_web/src/server/ai/speakers/core.test.ts` | node:test |
| Flutter models | `flutter_app/lib/features/ai_analysis/domain/speaker_person.dart` | `SpeakerPerson`, `SpeakerMapEntry` |
| Flutter transcript | `flutter_app/lib/features/ai_analysis/domain/transcript.dart` | `speakerMap`, resolve helpers, `toPromptText` |
| Flutter normalize | `flutter_app/lib/features/ai_analysis/domain/speaker_normalize.dart` | mirror TS normalize/merge |
| Flutter tests | `flutter_app/test/features/ai/speaker_map_test.dart` | domain round-trip + bubble side |
| Schema | `dataconnect/schema/schema.gql` | `Meeting.attendees` |
| API | `admin_web/src/server/services/meeting.service.ts` | create/update Zod + SQL insert/update |
| Hydration | wherever meetings are mapped from SQL (e.g. `hydration.ts`) | pass `attendees` through |
| Prompts | `ai_prompts.dart`, `admin_web/src/lib/ai/prompts.ts`, `functions/.../meeting_processor.ts` | attendees in system/user prompt |
| STT normalize | `meeting_processor.ts`, admin transcribe path | run normalize after Gemini/Whisper |
| Flutter start | `start_meeting_screen.dart` + small attendees widget | picker |
| Flutter meeting create | `meeting_repository.dart`, `meeting.dart` | send/load `attendees` |
| Flutter chat UI | `analysis_details_screen.dart` `TranscriptView` | bubbles + tap assign |
| Flutter manage | new widget under `meetings/presentation/widgets/` | Manage speakers sheet |
| Flutter details | `meeting_details_screen.dart` | header Manage button; save map |
| Admin UI | `MeetingStudioDrawer.tsx` (+ small speaker components) | chat + manage |
| Export | `meeting_export.dart` | resolved names via `toPromptText` |

---

### Task 1: Speaker core (TypeScript) + tests

**Files:**
- Create: `admin_web/src/server/ai/speakers/core.ts`
- Create: `admin_web/src/server/ai/speakers/core.test.ts`

**Interfaces:**
- Produces:
  - `export type SpeakerPersonType = 'user' | 'lead' | 'custom'`
  - `export type SpeakerMapEntry = { label: string; displayName: string; type: SpeakerPersonType; refId: string | null }`
  - `export type SpeakerMap = Record<string, SpeakerMapEntry>`
  - `export function normalizeTranscriptSpeakers(input: { segments: { speaker: string; text: string; start?: number; end?: number }[]; speakers?: string[]; speakerMap?: SpeakerMap }): { segments; speakers: string[]; speakerMap: SpeakerMap }`
  - `export function resolveSpeakerDisplayName(map: SpeakerMap | undefined, speakerId: string): string`
  - `export function mergeSpeakers(map: SpeakerMap, segments: { speaker: string }[], sourceId: string, targetId: string): { speakerMap: SpeakerMap; segments }`
  - `export function isMeSpeaker(entry: SpeakerMapEntry | undefined, currentUserId: string | null): boolean`
  - `export function seedMapFromLabels(labels: string[]): SpeakerMap`

**Steps:**

- [ ] **Step 1: Write failing tests** in `core.test.ts` covering:
  - `"Speaker 1"` / `"Speaker 2"` → `spk_1` / `spk_2`; labels preserved
  - Same display label used twice keeps one ID
  - Named label `"Rahul (Client)"` → `spk_N` with that label
  - Existing `spk_*` IDs left stable; map entries kept
  - `resolveSpeakerDisplayName` prefers `displayName` then `label` then id
  - `mergeSpeakers('spk_3','spk_1')` remaps segments and drops `spk_3`
  - `isMeSpeaker` true only for `type==='user' && refId===currentUserId`
  - Empty speakers → empty map

```ts
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  normalizeTranscriptSpeakers,
  resolveSpeakerDisplayName,
  mergeSpeakers,
  isMeSpeaker,
} from './core.ts';

test('normalize maps Speaker N to spk_N', () => {
  const out = normalizeTranscriptSpeakers({
    segments: [
      { speaker: 'Speaker 1', text: 'Hi' },
      { speaker: 'Speaker 2', text: 'Hello' },
      { speaker: 'Speaker 1', text: 'Again' },
    ],
  });
  assert.deepEqual(out.speakers, ['spk_1', 'spk_2']);
  assert.equal(out.segments[0].speaker, 'spk_1');
  assert.equal(out.speakerMap.spk_1.label, 'Speaker 1');
  assert.equal(out.speakerMap.spk_1.displayName, '');
  assert.equal(out.speakerMap.spk_1.type, 'custom');
  assert.equal(out.speakerMap.spk_1.refId, null);
});

test('mergeSpeakers remaps source onto target', () => {
  const map = {
    spk_1: { label: 'Speaker 1', displayName: 'Akash', type: 'user' as const, refId: 'u1' },
    spk_3: { label: 'Speaker 3', displayName: 'Also Akash', type: 'custom' as const, refId: null },
  };
  const segments = [{ speaker: 'spk_3' }, { speaker: 'spk_1' }];
  const out = mergeSpeakers(map, segments, 'spk_3', 'spk_1');
  assert.equal(out.segments[0].speaker, 'spk_1');
  assert.equal(out.speakerMap.spk_3, undefined);
  assert.equal(out.speakerMap.spk_1.displayName, 'Akash');
});

test('isMeSpeaker', () => {
  assert.equal(isMeSpeaker({ label: '', displayName: 'A', type: 'user', refId: 'u1' }, 'u1'), true);
  assert.equal(isMeSpeaker({ label: '', displayName: 'L', type: 'lead', refId: 'l1' }, 'u1'), false);
});
```

- [ ] **Step 2: Run tests — expect FAIL**

```bash
cd admin_web && node --import tsx --test src/server/ai/speakers/core.test.ts
```

Expected: FAIL (module missing)

- [ ] **Step 3: Implement `core.ts`** — order of first appearance assigns `spk_1`, `spk_2`, …; if label already looks like `^spk_\d+$`, reuse it; seed empty map entries with `type: 'custom'`, empty `displayName`, `refId: null`.

- [ ] **Step 4: Re-run tests — expect PASS**

- [ ] **Step 5: Commit**

```bash
git add admin_web/src/server/ai/speakers/core.ts admin_web/src/server/ai/speakers/core.test.ts
git commit -m "$(cat <<'EOF'
feat(speakers): add transcript speaker normalize and merge core

EOF
)"
```

---

### Task 2: Flutter speaker domain + tests

**Files:**
- Create: `flutter_app/lib/features/ai_analysis/domain/speaker_person.dart`
- Create: `flutter_app/lib/features/ai_analysis/domain/speaker_normalize.dart`
- Modify: `flutter_app/lib/features/ai_analysis/domain/transcript.dart`
- Create: `flutter_app/test/features/ai/speaker_map_test.dart`
- Modify: `flutter_app/test/features/ai/ai_parsing_test.dart` only if existing assertions break on new fields

**Interfaces:**
- Consumes: same semantics as Task 1
- Produces:
  - `class SpeakerMapEntry` with `label`, `displayName`, `type` (`SpeakerPersonType`), `refId`
  - `Transcript.speakerMap` (`Map<String, SpeakerMapEntry>`)
  - `Transcript.displayNameFor(String speakerId)`
  - `Transcript.isMe(String speakerId, String? currentUserId)`
  - `Transcript withSpeakerMap(...)` / copy helpers as needed
  - `normalizeTranscriptSpeakers(Transcript) → Transcript`
  - `mergeSpeakers(Transcript, sourceId, targetId) → Transcript`
  - `toPromptText()` must use `displayNameFor`

**Steps:**

- [ ] **Step 1: Failing tests** in `speaker_map_test.dart`:

```dart
test('fromMap keeps speakerMap and resolves display names', () {
  final t = Transcript.fromMap({
    'segments': [
      {'speaker': 'spk_1', 'text': 'Hi', 'start': 0},
      {'speaker': 'spk_2', 'text': 'Hey', 'start': 2},
    ],
    'speakers': ['spk_1', 'spk_2'],
    'speakerMap': {
      'spk_1': {'label': 'Speaker 1', 'displayName': 'Akash', 'type': 'user', 'refId': 'u1'},
      'spk_2': {'label': 'Speaker 2', 'displayName': 'Rahul', 'type': 'lead', 'refId': 'l1'},
    },
  });
  expect(t.displayNameFor('spk_1'), 'Akash');
  expect(t.isMe('spk_1', 'u1'), isTrue);
  expect(t.isMe('spk_2', 'u1'), isFalse);
  expect(t.toPromptText(), contains('Akash: Hi'));
  expect(Transcript.fromMap(t.toMap()).speakerMap['spk_1']!.refId, 'u1');
});

test('normalizeTranscriptSpeakers assigns stable spk ids', () {
  final t = Transcript.fromMap({
    'segments': [
      {'speaker': 'Speaker 1', 'text': 'A'},
      {'speaker': 'Speaker 2', 'text': 'B'},
    ],
  });
  final n = normalizeTranscriptSpeakers(t);
  expect(n.segments.map((s) => s.speaker).toList(), ['spk_1', 'spk_2']);
  expect(n.speakerMap['spk_1']!.label, 'Speaker 1');
});
```

- [ ] **Step 2:** `cd flutter_app && flutter test test/features/ai/speaker_map_test.dart` — expect FAIL

- [ ] **Step 3: Implement models** — extend `Transcript.fromMap`/`toMap` with `speakerMap` (default `{}`); defensive parse like other fields via `json_read.dart`.

- [ ] **Step 4:** Tests PASS; also run `flutter test test/features/ai/ai_parsing_test.dart`

- [ ] **Step 5: Commit** `feat(speakers): add Flutter speakerMap on Transcript`

---

### Task 3: Data Connect + API `attendees`

**Files:**
- Modify: `dataconnect/schema/schema.gql` (`Meeting` type ~187–211)
- Modify: `admin_web/src/server/services/meeting.service.ts` (`createMeetingSchema`, `updateMeetingSchema`, insert/update SQL)
- Modify: hydration / list/get meeting mappers that build API JSON (search `attendees` absence; touch files that map Meeting rows)
- Modify: `flutter_app/lib/features/meetings/domain/meeting.dart`
- Modify: `flutter_app/lib/features/meetings/data/meeting_repository.dart` create + decode
- Test: extend `flutter_app/test/features/meetings/meetings_test.dart` for `attendees` round-trip
- Test: Zod parse smoke in a small node test or existing meeting service test if present

**Attendee shape (API + Flutter):**

```ts
z.array(z.object({
  displayName: z.string().trim().min(1).max(160),
  type: z.enum(['user', 'lead', 'custom']),
  refId: z.string().trim().max(128).nullable().optional().default(null),
})).optional().default([])
```

**Steps:**

- [ ] **Step 1:** Add to schema:

```graphql
attendees: Any @default(value: [])
```

on `Meeting` (after `summary` or near related metadata). Deploy/migrate per repo’s Data Connect workflow (document exact command used in commit message notes).

- [ ] **Step 2:** Wire Zod + `meeting_insert` / update to read/write `attendees` JSON. Ensure Get/List responses include `attendees`.

- [ ] **Step 3:** Flutter `Meeting.attendees` as `List<SpeakerMapEntry>` (or dedicated `MeetingAttendee` typedef same fields without `label`). Create/update send `attendees` in POST/PATCH body.

- [ ] **Step 4:** `flutter test test/features/meetings/meetings_test.dart` + admin typecheck

```bash
cd admin_web && npm run typecheck
```

- [ ] **Step 5: Commit** `feat(meetings): persist attendees on Meeting`

---

### Task 4: Prompts + normalize after STT

**Files:**
- Modify: `flutter_app/lib/features/ai_analysis/data/ai_prompts.dart` (`transcriptionSystem` ~39–47; add helper that appends attendees)
- Modify: `admin_web/src/lib/ai/prompts.ts`
- Modify: `functions/src/workers/meeting_processor.ts` (~261–279) — after parse, call shared normalize (duplicate small TS helper in functions OR import if package layout allows; if not, copy `normalizeTranscriptSpeakers` into `functions/src/lib/speakers.ts` keeping behavior identical to Task 1 — add a one-line comment `ponytail: duplicated until shared package`)
- Modify: admin transcribe path that builds transcript JSON (`provider.ts` / meeting services / chunked) — normalize before upsert
- Modify: `admin_web/src/server/ai/fallback.ts` — still may be all Speaker 1; normalize still yields `spk_1`
- Pass meeting `attendees` into prompt builder from worker + `/ai/transcribe` when available

**Prompt addition (exact intent):**

```
Known attendees (use these names when a speaker is clearly one of them; otherwise keep Speaker N):
- Akash (team)
- Rahul (lead)
If unsure, use Speaker 1, Speaker 2, ... consistently — do not invent people.
```

**Steps:**

- [ ] **Step 1:** Update all three prompt sources with attendees block (empty attendees → omit block).

- [ ] **Step 2:** After Gemini/Whisper JSON parse, run `normalizeTranscriptSpeakers` before write.

- [ ] **Step 3:** Soft-suggest is UI-only (Task 5/6); server only seeds empty `displayName` map entries.

- [ ] **Step 4:** Run speaker core tests + functions build if available.

- [ ] **Step 5: Commit** `feat(speakers): pass attendees into STT prompts and normalize ids`

---

### Task 5: Flutter attendees picker + start meeting

**Files:**
- Create: `flutter_app/lib/features/meetings/presentation/widgets/meeting_attendees_picker.dart`
- Modify: `flutter_app/lib/features/meetings/presentation/start_meeting_screen.dart` (~362–390 after Meeting details)
- Modify: meeting create path used by start flow so `attendees` (including auto current user) is saved

**UX:**
- Chips list; “Add” opens sheet: Leads search / Team (`MembersCubit`) / Custom name field / Me (if not already)
- Skip allowed (empty besides auto-me is OK — still include logged-in user)

**Steps:**

- [ ] **Step 1:** Widget with callbacks `List<SpeakerMapEntry> attendees` / `onChanged`.

- [ ] **Step 2:** Insert into start meeting details card; on create meeting include attendees.

- [ ] **Step 3:** Manual check: start meeting UI shows chips; create payload includes attendees (debug log or repository breakpoint). Prefer a small widget test if patterns exist; otherwise `flutter analyze`.

- [ ] **Step 4: Commit** `feat(meetings): add attendees picker before recording`

---

### Task 6: Flutter chat TranscriptView + Manage speakers

**Files:**
- Modify: `flutter_app/lib/features/ai_analysis/presentation/analysis_details_screen.dart` (`TranscriptView` ~300–362)
- Create: `flutter_app/lib/features/meetings/presentation/widgets/manage_speakers_sheet.dart`
- Modify: `flutter_app/lib/features/meetings/presentation/meeting_details_screen.dart` (transcript header ~604–616)
- Modify: `meeting_repository.dart` `saveTranscripts` / PATCH to persist updated `speakerMap` (and segment id remaps on merge) for **all** language rows when present
- Ensure `transcriptsForStorage` no longer drops `segments` / `speakerMap` (fix the known drop at ~220–227)

**TranscriptView API:**

```dart
class TranscriptView extends StatelessWidget {
  const TranscriptView({
    required this.transcript,
    this.currentUserId,
    this.onSpeakerTap, // void Function(String speakerId)?
  });
}
```

- Bubble: `Align` right if `transcript.isMe(id, currentUserId)` else left
- Show `displayNameFor` above bubble; tap → `onSpeakerTap`
- Keep timestamp small near bubble (not a left column dominating layout)

**Manage speakers sheet:**
- List each id + sample first segment text + current displayName
- Actions: Assign lead / team / custom / me; Unassign; Merge into…

**Soft-suggest:** if `meeting.attendees.length == distinctSpeakers.length` and all map `displayName` empty, show confirm dialog with 1:1 order suggestion; on confirm write map.

**Steps:**

- [ ] **Step 1:** Widget/unit test for `isMe` alignment helper if extracted; else golden-free test on resolve after assign.

- [ ] **Step 2:** Implement chat `TranscriptView` + sheet + header button; wire save.

- [ ] **Step 3:** Fix secondary-language storage to keep `segments` + `speakerMap`.

- [ ] **Step 4:** `flutter analyze` + `flutter test test/features/ai/speaker_map_test.dart`

- [ ] **Step 5: Commit** `feat(meetings): chat transcript bubbles and manage speakers`

---

### Task 7: Admin Meeting Studio chat + manage speakers

**Files:**
- Modify: `admin_web/src/features/meetings/MeetingStudioDrawer.tsx` (~663–735)
- Create: `admin_web/src/features/meetings/SpeakerChatTranscript.tsx`
- Create: `admin_web/src/features/meetings/ManageSpeakersPanel.tsx`
- Reuse: `admin_web/src/server/ai/speakers/core.ts` logic via a small client-safe copy under `admin_web/src/lib/speakers.ts` (same functions, no server-only imports) — UI imports from `lib/speakers.ts`; server keeps importing core OR both import from `lib/speakers.ts` if that avoids duplication (prefer **one** `admin_web/src/lib/speakers.ts` used by server+client; move Task 1 code there if cleaner and update imports)

**Steps:**

- [ ] **Step 1:** Prefer relocating Task 1 module to `admin_web/src/lib/speakers.ts` so client+server share one file; update tests import path.

- [ ] **Step 2:** Chat bubbles in studio; Manage speakers panel saves via existing meeting update API (`transcript` / `transcripts` with new map). Sync map to all language transcripts on save (client loops languages or server helper — prefer client loop using already-loaded transcripts for v1).

- [ ] **Step 3:** `npm run typecheck && npm run lint`

- [ ] **Step 4: Commit** `feat(admin): speaker chat transcript and manage panel`

---

### Task 8: Export + analysis prompt text

**Files:**
- Modify: `flutter_app/lib/features/meetings/export/meeting_export.dart` (uses `toPromptText` — should already pick up Task 2; verify)
- Grep analysis paths that concatenate raw `segment.speaker` and switch to `displayNameFor` if any remain

**Steps:**

- [ ] **Step 1:** Grep `segment.speaker` / `Speaker 1` in export and analysis builders.

- [ ] **Step 2:** Ensure exports show mapped names.

- [ ] **Step 3:** Commit only if code changes: `fix(export): use speaker display names in transcript export`

---

## Spec coverage checklist

| Spec requirement | Task |
|------------------|------|
| `speakerMap` in transcript JSON | 1, 2 |
| Stable `spk_N` IDs + normalize | 1, 2, 4 |
| `Meeting.attendees` | 3, 5 |
| Attendees in STT prompts | 4 |
| Remap UI + merge | 6, 7 |
| Soft-suggest with confirm | 6 |
| Chat bubbles me-right | 6, 7 |
| Flutter + admin | 6, 7 |
| Export display names | 2, 8 |
| Sync map across languages | 6, 7 |
| Backward compatible old transcripts | 2, 6 |
| No diarization / no per-segment edit | constrained |

## Self-review notes

- No TBD placeholders in tasks.
- Types aligned: `SpeakerMapEntry` fields identical in Dart/TS.
- Whisper single-speaker still works via map UI (Task 4 + 6).
- `transcriptsForStorage` segment drop called out in Task 6 (required fix).
