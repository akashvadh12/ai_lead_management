# PDF AI Design-Cursor Reveal Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make PDF AI edit/rewrite feel realtime: soft-glow pulse caret on chat streaming text, and a one-shot `react-design-cursor` gradient reveal on touched canvas elements after batch ops apply.

**Architecture:** Keep batch assistant/rewrite APIs. Extend `applyAiOps` to return `touchedIds` + `focusPageIndex`. Chat upgrades `StreamingText` with a glow caret. After apply, `DocumentEditor` jumps page if needed, tags `[data-id]` nodes with `data-ai-reveal`, runs `AiDesignReveal` (`DesignCursor` + `selector="[data-ai-reveal]"`, `trigger="mount"`), then clears tags. Flutter unchanged (embeds same editor).

**Tech Stack:** Next.js/React (`admin_web`), `react-design-cursor`, existing `StreamingText`, node:test.

**Spec:** `docs/superpowers/specs/2026-12-16-pdf-ai-design-cursor-reveal-design.md`

## Global Constraints

- Scope: `admin_web` only; no Flutter Dart changes for the effect.
- No SSE into canvas in v1; canvas reveal is fake-smooth after batch ops.
- Soft-glow pulse caret (not plain bar, not labelled agent chip) for chat/status.
- DesignCursor: `variant="gradient"`, `color="#2563eb"`, `label="AI"`, `loop={false}`, modest speed, no infinite loop.
- Honor `prefers-reduced-motion: reduce` → skip caret pulse and DesignCursor; apply instantly.
- One undo step still covers the whole AI command after commit (reveal is cosmetic only).
- Empty ops / no visual element change → no DesignCursor.
- Multi-page: switch to first touched page, reveal that page only.
- Brand color `#2563eb` (not package purple default).

## File map

| Unit | Path | Responsibility |
|------|------|----------------|
| Dep | `admin_web/package.json` | add `react-design-cursor` |
| Ops result | `admin_web/src/lib/pdfdoc/ai-edit.ts` | `touchedIds`, `focusPageIndex` on `AiEditResult` |
| Ops tests | `admin_web/src/lib/pdfdoc/ai-edit.test.ts` | assert touched ids / page |
| Motion helper | `admin_web/src/lib/ui/prefers-reduced-motion.ts` | `prefersReducedMotion()` |
| Streaming caret | `admin_web/src/components/ui/streaming-text.tsx` | glow pulse caret |
| Reveal wrapper | `admin_web/src/features/documents/editor/AiDesignReveal.tsx` | DesignCursor one-shot |
| Canvas tag | `admin_web/src/features/documents/editor/EditorCanvas.tsx` | expose page root / apply `data-ai-reveal` |
| Wire apply | `admin_web/src/features/documents/editor/DocumentEditor.tsx` | reveal state, page jump, pointer lock |
| Assistant | `admin_web/src/features/documents/editor/DocumentAssistantPanel.tsx` | unchanged flow; inherits caret via StreamingText |
| Rewrite | `admin_web/src/features/documents/editor/RewritePanel.tsx` | optional caret on busy; call `onReveal` after apply |

---

### Task 1: Track touched element ids in `applyAiOps`

**Files:**
- Modify: `admin_web/src/lib/pdfdoc/ai-edit.ts`
- Modify: `admin_web/src/lib/pdfdoc/ai-edit.test.ts`

**Interfaces:**
- Produces:
  - `AiEditResult` gains:
    - `touchedIds: string[]` — unique element ids created or mutated (not deleted; not page-only ops)
    - `focusPageIndex: number | null` — 0-based page index of first touch, or `null` if none
  - Existing `applied` / `skipped` / `changed` / `doc` unchanged in meaning

**Steps:**

- [ ] **Step 1: Extend failing tests** in `ai-edit.test.ts`

Add assertions to existing tests (or new ones):

```ts
test('applyAiOps reports touchedIds for set_text and add_text', () => {
  const r = applyAiOps(doc(), [op({ op: 'set_text', id: 'a', text: 'Hello world' })], { newId: ids });
  assert.equal(r.changed, true);
  assert.deepEqual(r.touchedIds, ['a']);
  assert.equal(r.focusPageIndex, 0);
});

test('applyAiOps omits deleted ids from touchedIds', () => {
  const r = applyAiOps(doc(), [op({ op: 'delete', id: 'b' })], { newId: ids });
  assert.equal(r.changed, true);
  assert.deepEqual(r.touchedIds, []);
  assert.equal(r.focusPageIndex, 0); // page that had the delete, for navigation context — OR null if no revealable elements
});

test('add_text includes new element id and focus page', () => {
  const r = applyAiOps(doc(), [op({ op: 'add_text', page: 1, text: 'New box' })], { newId: ids });
  assert.equal(r.changed, true);
  assert.equal(r.touchedIds.length, 1);
  assert.equal(r.focusPageIndex, 0);
});
```

For delete-only: set `focusPageIndex` to the page index of the delete (for navigation) but `touchedIds` empty so DesignCursor is skipped. Document that in a one-line comment on the interface.

- [ ] **Step 2: Run tests — expect FAIL**

```bash
cd admin_web && npm test -- src/lib/pdfdoc/ai-edit.test.ts
```

Expected: FAIL (missing `touchedIds` / `focusPageIndex`).

- [ ] **Step 3: Implement tracking in `applyAiOps`**

Update interface:

```ts
export interface AiEditResult {
  doc: PageDoc;
  applied: string[];
  skipped: string[];
  changed: boolean;
  /** Element ids created or mutated (excludes deletes and page-only ops). */
  touchedIds: string[];
  /** 0-based page of first touch/delete/page op; null if nothing applied. */
  focusPageIndex: number | null;
}
```

Inside `run`, collect side effects into locals `touched: string[]` and `focusPages: number[]`:

- `set_text` / `style_text` / `move` / `style_shape` / `set_table`: push `el.id`; push page index
- `add_text` / `add_shape` / `add_table`: push new `el.id`; push page index
- `delete`: push page index only (no id)
- `add_page` / `delete_page` / `move_page` / `page_background` / `set_title`: push focus page when meaningful; no element id

On early returns (`!applied.length` or invalid parse), return `touchedIds: []`, `focusPageIndex: null`.

On success:

```ts
const touchedIds = [...new Set(touched)];
const focusPageIndex = focusPages.length ? focusPages[0]! : null;
return { doc: next, applied, skipped, changed: true, touchedIds, focusPageIndex };
```

Update every `return { … }` in the function to include the new fields.

- [ ] **Step 4: Run tests — expect PASS**

```bash
cd admin_web && npm test -- src/lib/pdfdoc/ai-edit.test.ts
```

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add admin_web/src/lib/pdfdoc/ai-edit.ts admin_web/src/lib/pdfdoc/ai-edit.test.ts
git commit -m "feat(pdfdoc): return touchedIds from applyAiOps"
```

---

### Task 2: Soft-glow pulse caret on `StreamingText`

**Files:**
- Create: `admin_web/src/lib/ui/prefers-reduced-motion.ts`
- Create: `admin_web/src/lib/ui/prefers-reduced-motion.test.ts`
- Modify: `admin_web/src/components/ui/streaming-text.tsx`

**Interfaces:**
- Produces:
  - `export function prefersReducedMotion(): boolean`
  - `StreamingText` shows glow caret while words still revealing; hides when done; reduced-motion → full text, no caret

**Steps:**

- [ ] **Step 1: Failing test for motion helper**

```ts
// admin_web/src/lib/ui/prefers-reduced-motion.test.ts
import assert from 'node:assert/strict';
import test from 'node:test';
import { prefersReducedMotion } from './prefers-reduced-motion.ts';

test('prefersReducedMotion is false when matchMedia missing', () => {
  const prev = globalThis.matchMedia;
  // @ts-expect-error test stub
  globalThis.matchMedia = undefined;
  assert.equal(prefersReducedMotion(), false);
  globalThis.matchMedia = prev;
});

test('prefersReducedMotion reads matchMedia', () => {
  const prev = globalThis.matchMedia;
  globalThis.matchMedia = ((query: string) => ({
    matches: query.includes('prefers-reduced-motion'),
    media: query,
    onchange: null,
    addListener() {},
    removeListener() {},
    addEventListener() {},
    removeEventListener() {},
    dispatchEvent() { return false; },
  })) as typeof matchMedia;
  assert.equal(prefersReducedMotion(), true);
  globalThis.matchMedia = prev;
});
```

- [ ] **Step 2: Run — expect FAIL**

```bash
cd admin_web && npm test -- src/lib/ui/prefers-reduced-motion.test.ts
```

- [ ] **Step 3: Implement helper + StreamingText**

```ts
// prefers-reduced-motion.ts
export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
```

Replace `streaming-text.tsx` with:

```tsx
'use client';

import { useEffect, useState } from 'react';
import { prefersReducedMotion } from '@/lib/ui/prefers-reduced-motion';

/** Reveals the assistant's actual response progressively; it does not use demo content. */
export default function StreamingText({ text }: { text: string }) {
  const reduce = prefersReducedMotion();
  const words = text.split(/(\s+)/).filter(Boolean);
  const [visibleWords, setVisibleWords] = useState(reduce ? words.length : 0);

  useEffect(() => {
    if (reduce) {
      setVisibleWords(words.length);
      return;
    }
    setVisibleWords(0);
    let count = 0;
    const timer = window.setInterval(() => {
      count += 2;
      setVisibleWords(Math.min(count, words.length));
      if (count >= words.length) window.clearInterval(timer);
    }, 18);
    return () => window.clearInterval(timer);
  }, [text, words.length, reduce]);

  const done = visibleWords >= words.length;
  return (
    <span aria-label={text}>
      {words.slice(0, visibleWords).join('')}
      {!done && (
        <span
          aria-hidden
          className="ml-0.5 inline-block h-[1em] w-[2px] translate-y-[0.1em] rounded-sm bg-[#2563eb] align-baseline shadow-[0_0_8px_2px_rgba(37,99,235,0.55)] animate-pulse"
        />
      )}
    </span>
  );
}
```

- [ ] **Step 4: Run helper tests PASS; typecheck StreamingText**

```bash
cd admin_web && npm test -- src/lib/ui/prefers-reduced-motion.test.ts && npm run typecheck
```

Expected: PASS / no errors from these files.

- [ ] **Step 5: Commit**

```bash
git add admin_web/src/lib/ui/prefers-reduced-motion.ts admin_web/src/lib/ui/prefers-reduced-motion.test.ts admin_web/src/components/ui/streaming-text.tsx
git commit -m "feat(ui): soft-glow caret on StreamingText"
```

---

### Task 3: Install `react-design-cursor` + `AiDesignReveal`

**Files:**
- Modify: `admin_web/package.json` / lockfile via npm install
- Create: `admin_web/src/features/documents/editor/AiDesignReveal.tsx`

**Interfaces:**
- Consumes: `prefersReducedMotion`, `DesignCursor` from `react-design-cursor`
- Produces:
  - `export function AiDesignReveal(props: { active: boolean; onComplete: () => void; children: React.ReactNode }): JSX.Element`

**Steps:**

- [ ] **Step 1: Install dependency**

```bash
cd admin_web && npm i react-design-cursor
```

Confirm `package.json` lists `react-design-cursor`.

- [ ] **Step 2: Create `AiDesignReveal.tsx`**

```tsx
'use client';

import { DesignCursor } from 'react-design-cursor';
import { useEffect, useRef } from 'react';
import { prefersReducedMotion } from '@/lib/ui/prefers-reduced-motion';

/**
 * One-shot AI "designing" reveal over tagged canvas nodes (`[data-ai-reveal]`).
 * When inactive or reduced-motion / no matches, children render normally and onComplete fires.
 */
export function AiDesignReveal({
  active,
  onComplete,
  children,
}: {
  active: boolean;
  onComplete: () => void;
  children: React.ReactNode;
}) {
  const completed = useRef(false);
  const finish = () => {
    if (completed.current) return;
    completed.current = true;
    onComplete();
  };

  useEffect(() => {
    completed.current = false;
  }, [active]);

  useEffect(() => {
    if (!active) return;
    if (prefersReducedMotion()) {
      finish();
      return;
    }
    // Safety: if DesignCursor never fires (no nodes), unblock after a short wait.
    const t = window.setTimeout(finish, 12_000);
    return () => window.clearTimeout(t);
  }, [active]);

  if (!active || prefersReducedMotion()) {
    return <>{children}</>;
  }

  return (
    <DesignCursor
      variant="gradient"
      color="#2563eb"
      label="AI"
      loop={false}
      replay={false}
      speed={1.35}
      startDelay={120}
      trigger="mount"
      selector="[data-ai-reveal]"
      maxSteps={14}
      box={{ showName: true, showSize: false }}
      onComplete={finish}
      className="relative"
    >
      {children}
    </DesignCursor>
  );
}
```

Note: `DesignCursor` hides matching selector nodes then reveals them — only tag elements that should animate; do not tag the whole page root.

- [ ] **Step 3: Typecheck**

```bash
cd admin_web && npm run typecheck
```

Expected: PASS (or only pre-existing unrelated errors). Fix import path / types if `DesignCursor` named export differs — check `node_modules/react-design-cursor/dist/index.d.ts` and adjust.

- [ ] **Step 4: Commit**

```bash
git add admin_web/package.json admin_web/package-lock.json admin_web/src/features/documents/editor/AiDesignReveal.tsx
git commit -m "feat(editor): add AiDesignReveal with react-design-cursor"
```

---

### Task 4: Wire reveal into `DocumentEditor` + canvas tags

**Files:**
- Modify: `admin_web/src/features/documents/editor/EditorCanvas.tsx`
- Modify: `admin_web/src/features/documents/editor/DocumentEditor.tsx`
- Modify: `admin_web/src/features/documents/editor/RewritePanel.tsx` (optional `onReveal` after apply)

**Interfaces:**
- Consumes: `AiEditResult.touchedIds`, `focusPageIndex`, `AiDesignReveal`
- Produces:
  - Editor state `aiRevealIds: string[]` (empty = idle)
  - `startAiReveal(ids: string[], pageIndex: number | null)`
  - Canvas marks `[data-id]` nodes with `data-ai-reveal` + `data-dc-name="AI"` while revealing
  - Pointer overlay while `aiRevealIds.length > 0`

**Steps:**

- [ ] **Step 1: Tag nodes in EditorCanvas when `revealIds` prop set**

Add prop:

```ts
revealIds?: string[];
```

After `html` / layout effect, when `revealIds?.length`:

```ts
useLayoutEffect(() => {
  const root = staticRef.current;
  if (!root) return;
  root.querySelectorAll<HTMLElement>('[data-ai-reveal]').forEach((n) => {
    n.removeAttribute('data-ai-reveal');
    n.removeAttribute('data-dc-name');
  });
  for (const id of revealIds ?? []) {
    const node = root.querySelector<HTMLElement>(`[data-id="${CSS.escape(id)}"]`);
    if (!node) continue;
    node.setAttribute('data-ai-reveal', '1');
    node.setAttribute('data-dc-name', 'AI');
  }
}, [html, revealIds]);
```

- [ ] **Step 2: DocumentEditor reveal orchestration**

Add state:

```ts
const [aiRevealIds, setAiRevealIds] = useState<string[]>([]);
```

Helpers:

```ts
const clearAiReveal = () => setAiRevealIds([]);

const startAiReveal = (ids: string[], pageIndex: number | null) => {
  if (!ids.length || prefersReducedMotion()) {
    clearAiReveal();
    return;
  }
  if (pageIndex !== null && pageIndex !== pageIndex /* state.pageIndex */) {
    dispatch({ type: 'setPage', index: pageIndex });
  }
  // Defer so page HTML commits before DesignCursor measures
  requestAnimationFrame(() => setAiRevealIds(ids.slice(0, 14)));
};
```

Use `state.pageIndex` correctly (do not shadow). Example:

```ts
const startAiReveal = (ids: string[], focusPageIndex: number | null) => {
  if (!ids.length || prefersReducedMotion()) {
    setAiRevealIds([]);
    return;
  }
  if (focusPageIndex !== null && focusPageIndex !== state.pageIndex) {
    dispatch({ type: 'setPage', index: focusPageIndex });
  }
  requestAnimationFrame(() => setAiRevealIds(ids.slice(0, 14)));
};
```

Update `applyAiEdit`:

```ts
const applyAiEdit = async (ops: AiOp[]) => {
  const result = await withFontMeasurer((measurer) => applyAiOps(doc, ops, { measurer }));
  if (result.changed) {
    applyWholeDoc(result.doc);
    startAiReveal(result.touchedIds, result.focusPageIndex);
  }
  return result;
};
```

Wrap canvas pad:

```tsx
<AiDesignReveal active={aiRevealIds.length > 0} onComplete={clearAiReveal}>
  <div data-canvas-pad="1" className={cn('m-auto', compact ? 'p-3' : 'p-8')}>
    <EditorCanvas … revealIds={aiRevealIds} />
  </div>
</AiDesignReveal>
{aiRevealIds.length > 0 && (
  <div className="absolute inset-0 z-20 cursor-wait" aria-hidden />
)}
```

Place the blocking overlay inside the canvas `main` `relative` container so chrome still works; ensure it covers the scroll viewport only.

Cancel reveal on undo: if editor listens to undo hotkey / dispatch, when user undoes while revealing call `clearAiReveal()` first. Minimal approach: in the existing keydown undo handler (if any), call `setAiRevealIds([])` before undo. Grep `undo` in `DocumentEditor.tsx` and add one line.

- [ ] **Step 3: RewritePanel hook**

Add optional callback:

```ts
onReveal?: (elementId: string) => void;
```

On Apply click, after `dispatch({ type: 'rewriteText', … })`:

```ts
onReveal?.(el.id);
```

In `Inspector` / wherever `RewritePanel` is mounted, pass `onReveal={(id) => startAiReveal([id], pageIndex)}` from `DocumentEditor` (thread prop if needed — fewest files: pass through Inspector only if already has access; otherwise call a small context or lift callback). Prefer threading one prop rather than new context.

- [ ] **Step 4: Typecheck + unit tests**

```bash
cd admin_web && npm run typecheck && npm test -- src/lib/pdfdoc/ai-edit.test.ts src/lib/ui/prefers-reduced-motion.test.ts
```

Expected: PASS.

- [ ] **Step 5: Manual smoke (checklist in commit body optional)**

1. Open document editor → assistant edit → chat caret pulses → canvas DesignCursor on touched boxes → editable again.
2. Rewrite one box → Apply → short reveal on that box.
3. OS reduced-motion on → instant apply, no caret pulse / no DesignCursor.
4. Empty/no-op AI summary → no canvas animation.
5. Flutter WebView embed (if available) shows same effect.

- [ ] **Step 6: Commit**

```bash
git add admin_web/src/features/documents/editor/EditorCanvas.tsx \
  admin_web/src/features/documents/editor/DocumentEditor.tsx \
  admin_web/src/features/documents/editor/RewritePanel.tsx \
  admin_web/src/features/documents/editor/Inspector.tsx
git commit -m "feat(editor): AI design-cursor reveal after PDF edits"
```

---

## Spec coverage (self-review)

| Spec requirement | Task |
|------------------|------|
| Chat soft-glow pulse caret | Task 2 |
| Hybrid: batch ops + fake canvas reveal | Task 1 + 4 |
| `react-design-cursor` gradient, blue, label AI, no loop | Task 3 |
| Tag changed DOM / selector | Task 4 |
| Reduced motion | Task 2 + 3 + 4 |
| Empty ops → no DesignCursor | Task 1 + 4 (`touchedIds` empty) |
| Multi-page → jump then reveal | Task 4 `startAiReveal` |
| Undo during reveal cancels animation | Task 4 |
| Flutter no code | Global constraint |
| Rewrite path | Task 4 |
| Error: AI fail → no reveal | unchanged error paths; only start reveal after `changed` |

## Placeholder / consistency check

- No TBD/TODO left.
- `touchedIds` (not `applied` prose) used for DOM tagging — matches Task 1 interface.
- `AiDesignReveal` `onComplete` / `active` names consistent across Tasks 3–4.
- Selector always `[data-ai-reveal]`; attribute set only on `[data-id]` render nodes.
