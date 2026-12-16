# PDF AI design-cursor reveal: design

## Intent
While the PDF assistant generates or edits a document, the UI should feel like work is
happening in real time: chat replies reveal with a soft-glow pulse caret, and the canvas
shows a smooth “AI designing” cursor that outlines and reveals changed elements. Flutter
app and web both get this because they embed the same `admin_web` editor.

## Decisions (locked)
- Both chat + canvas effects.
- Hybrid timing: chat word-reveal (existing fake stream of the real reply); canvas
  fake-smooth reveal after batch AI ops return (no SSE into canvas in v1).
- Soft-glow pulse caret for chat/status (not a plain blink bar, not a labelled agent chip).
- Approach 1: install `react-design-cursor` for canvas; extend `StreamingText` for caret.
- Scope: `admin_web` only. No Flutter Dart package; WebView/browser already hosts the editor.
- Out of scope: true token SSE into canvas, forever-loop idle demos, Flutter-native cursor.

## Approaches considered
1. **Package-first (chosen).** `react-design-cursor` gradient reveal on touched canvas
   nodes after `applyAiOps`; glow caret on `StreamingText` / rewrite busy UI.
2. Custom-only glow caret + typewriter into boxes, no npm. More code; ignores named package.
3. DesignCursor on canvas only; leave chat as plain `StreamingText`. Misses “both”.

## Design

### Architecture
```
DocumentAssistantPanel / RewritePanel
  → POST assistant/edit or rewrite (unchanged batch API)
  → chat: StreamingText + glow caret while summary reveals
  → onApplyAi / apply rewrite
       → applyAiOps (unchanged)
       → tag changed element DOM nodes
       → AiDesignReveal (DesignCursor, one-shot)
       → clear tags, restore pointer
```

Flutter `DocumentEditorScreen` needs no code change for the effect itself.

### Components

**`StreamingText` (`admin_web/src/components/ui/streaming-text.tsx`)**
- Keep progressive word reveal of the real assistant text.
- While revealing: soft-glow pulse caret at the end of visible text.
- When complete: hide caret.
- If `prefers-reduced-motion: reduce`: show full text immediately, no caret animation.

**`AiDesignReveal` (new, small wrapper under documents/editor)**
- Wraps or overlays the current page canvas region.
- Props: active flag, selector for tagged nodes (e.g. `[data-ai-reveal]`), `onComplete`.
- Uses `DesignCursor` from `react-design-cursor` with:
  - `variant="gradient"`
  - `color="#2563eb"` (editor blue; avoid package purple default)
  - `label="AI"`
  - `loop={false}`
  - modest `speed` (≈1–1.5)
  - dust / glow / iris defaults from gradient variant
- On complete: call `onComplete`, unmount or deactivate.
- If reduced motion or zero matching nodes: skip animation, call `onComplete` immediately.

**`DocumentEditor.applyAiEdit`**
- After successful `applyAiOps` with `changed`:
  - Mark DOM for applied element ids (from result.applied / ops targets).
  - Set `aiRevealActive` so canvas pointer is blocked and `AiDesignReveal` runs.
- Empty ops or no visual change: no DesignCursor.
- Undo during reveal: cancel reveal state, then normal undo (whole AI command remains one undo step after commit).

**`DocumentAssistantPanel`**
- Keep busy spinner until response arrives.
- Assistant turns still use `StreamingText` (now with caret).
- `onApplyAi` path triggers parent reveal after ops apply.

**`RewritePanel`**
- Same glow caret / short status while busy.
- After rewrite applies to canvas, trigger the same reveal path.

### Multi-page
If ops touch another page: switch to that page (or first touched page), then run reveal for
nodes on the visible page. Do not attempt a multi-page DesignCursor walk in v1.

### Dependency
- `admin_web`: `npm i react-design-cursor`
- No new Flutter deps.

### Accessibility & embed
- Honor `prefers-reduced-motion` for both caret and DesignCursor.
- Flutter WebView / desktop browser / `admin_web` embed routes share the same React path.

### Error handling
- AI request failure: no reveal; existing error toast/copy unchanged.
- DesignCursor throw/fail: catch, clear tags, restore pointer, document already updated.

### Testing
- Manual: edit-mode assistant request → chat caret → canvas gradient reveal → editable again.
- Manual: rewrite one box → same reveal.
- Manual: reduced-motion OS setting → instant apply, no caret pulse / no DesignCursor.
- Manual: empty ops summary → no canvas animation.
- Manual: Flutter Android/iOS WebView embed still shows effect.

## Non-goals (v1)
- Streaming ops from the server into the canvas.
- Per-character typewriter inside every text box.
- Changing PDF export / Chromium render pipeline.
- Looping DesignCursor on idle documents.
