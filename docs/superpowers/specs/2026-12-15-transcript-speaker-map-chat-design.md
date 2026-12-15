# Transcript speaker map + chat bubbles: design

## Intent
Meeting transcripts currently show opaque labels (`Speaker 1`, `Speaker 2`). Users need to
assign real people (leads, team members, or free-text guests) to those speakers so they know
who discussed what. Transcript UI should read like WhatsApp/Instagram chat: logged-in user on
the right, everyone else on the left. Meetings often have 2–N participants; mapping must be
fully dynamic and easy to change after the fact. True acoustic diarization is out of v1.

## Decisions (locked)
- Attendees optional before recording; always remappable after.
- Assignable people: leads + org/team users + free-text custom names.
- “Me” (right-side bubbles) = logged-in user for that session.
- v1: better prompts + attendee context + speaker map UI; real diarization later.
- Ship Flutter meeting transcript + admin web Meeting Studio together.
- Approach: stable speaker IDs + separate `speakerMap` (do not rewrite segment strings on remap).

## Approaches considered
1. **Speaker map on transcript JSON (chosen).** Segments keep stable IDs (`spk_1`…); map holds
   display name + person ref. Remap is cheap, undo-friendly, shared by Flutter and admin.
2. Rewrite `segment.speaker` strings on assign. Brittle undo/export; name collisions.
3. Per-segment reassign only. Fixes mis-splits but painful for long meetings.

## Design

### Data
Store inside existing `MeetingTranscript.transcript` JSON (no new Data Connect table for v1):

```json
{
  "speakers": ["spk_1", "spk_2"],
  "speakerMap": {
    "spk_1": {
      "label": "Speaker 1",
      "displayName": "Akash",
      "type": "user",
      "refId": "<uid>"
    },
    "spk_2": {
      "label": "Speaker 2",
      "displayName": "Rahul",
      "type": "lead",
      "refId": "<leadId>"
    },
    "spk_3": {
      "label": "Speaker 3",
      "displayName": "Guest CTO",
      "type": "custom",
      "refId": null
    }
  },
  "segments": [
    { "text": "...", "speaker": "spk_1", "start": 0, "end": 4.2 }
  ]
}
```

`type` is one of `user` | `lead` | `custom`.

**Attendees persistence:** add optional `attendees: Any` on Data Connect `Meeting`
(default empty list). Same shape as map entries (`displayName`, `type`, `refId`). No separate
Speakers table. Logged-in user is auto-included when starting a meeting.

```json
"attendees": [
  { "displayName": "Akash", "type": "user", "refId": "<uid>" },
  { "displayName": "Rahul", "type": "lead", "refId": "<leadId>" }
]
```

**Normalize after STT:** convert AI labels (`Speaker 1`, `Rahul (Client)`, …) into stable
`spk_N` IDs once. Keep original string in `speakerMap[id].label`. Display always uses
`displayName` when set, else `label`, else `spk_N`.

**Backward compatibility:** old transcripts without `speakerMap` keep showing raw
`segment.speaker` strings. Opening Manage speakers seeds a map from distinct speaker labels.

### Flows
1. **Before meeting (optional):** Start meeting → “Who’s in this call?” → search leads / pick
   team / add custom name → save `attendees`. Skip allowed.
2. **Transcription:** Prompt includes attendee names/roles and asks for consistent speaker
   turns. Worker + Flutter `/ai/transcribe` + admin prompts stay aligned. Output normalized
   to `spk_N` + seeded `speakerMap`.
3. **Soft suggest:** If attendee count equals distinct speaker count, UI can pre-fill suggested
   mappings; user confirms. Never auto-commit without confirmation in v1.
4. **Manage speakers:** List each `spk_N` with a sample line → Assign lead / team / custom / me
   → Unassign. **Merge:** “Speaker 3 is same as Speaker 1” remaps segment IDs + map entries.
5. **Chat UI:** Bubble right iff mapped entry `type==user` and `refId==currentUserId`; else
   left. Unmapped speakers left with gray “Speaker N”; tap opens assign sheet.
6. **Export / analysis prompts:** Use resolved `displayName` from map.

Remap never re-runs STT. Whisper fallback may still collapse to one speaker; map UI still
lets user label that speaker.

### Surfaces
- **Flutter:** attendees picker on start meeting; chat-bubble `TranscriptView`; Manage speakers
  bottom sheet; tap speaker name → assign.
- **Admin web:** same model in Meeting Studio (chat transcript + manage speakers panel).

### AI (v1 only)
- Pass `attendees` into transcription system/user prompts (Flutter `ai_prompts.dart`,
  `admin_web` prompts, `functions` meeting_processor).
- Prefer named labels when clear; still emit consistent turn IDs the normalizer can map.
- Out of scope: pyannote / vendor diarization APIs, voice enrollment.

### Edge cases
- 1 speaker → still manage; map to lead or me.
- N speakers → map grows from distinct IDs; no hard cap in UI.
- Secondary languages: each `MeetingTranscript` row has its own JSON. On assign/merge in UI,
  write the same `speakerMap` (and ID remaps) to every language row for that meeting when
  those rows exist; if a row is missing, seed its map from its own labels on first open.
- Pasted plain-text transcripts (no segments): no bubbles until segments exist; Manage speakers
  hidden or no-op.
- Merge of two IDs that both have person refs: keep the target’s mapping; drop the source entry.

### Error handling
- Failed save of `speakerMap` → toast/snackbar; keep local edit until retry succeeds.
- Missing lead/user ref (deleted): show `displayName` still; mark ref stale in assign UI.
- Soft-suggest mismatch (counts differ): show map empty / AI labels only; no forced pairing.

## Non-goals (v1)
- True acoustic speaker diarization.
- Per-segment speaker edit UI.
- Auto-commit attendee↔speaker mapping without confirmation.
- Separate Speakers table (only allowed schema change: `Meeting.attendees: Any`).
- Changing PDF/email export layouts beyond using display names.
- Admin-only or Flutter-only ship (both are in scope together).

## Success criteria
- User can add any number of attendees before a meeting (leads, team, custom).
- After transcript, user can map each speaker to a person and see names in chat bubbles.
- Logged-in user’s bubbles align right; others left.
- Remapping updates all turns for that speaker without re-transcription.
- Flutter and admin web show the same names for the same meeting.
