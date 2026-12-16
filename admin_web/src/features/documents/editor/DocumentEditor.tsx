'use client';

import {
  AlertTriangle,
  ArrowLeft,
  Bot,
  Bookmark,
  BookOpen,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Circle,
  CloudOff,
  FileSignature,
  History,
  ImagePlus,
  LayoutTemplate,
  ListTree,
  Loader2,
  Minus,
  PanelLeft,
  SlidersHorizontal,
  Palette,
  PanelTop,
  Plus,
  Printer,
  Share2,
  Redo2,
  RefreshCw,
  Scan,
  Shapes,
  Sparkles,
  Square,
  Table2,
  Type,
  Undo2,
  X,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { applyBranding, brandingOfDoc, type OrgBranding } from '@/lib/pdfdoc/branding';
import type { DocumentLibrary } from '@/lib/pdfdoc/editor/library';
import { useToast } from '@/components/ui/toast';
import { browserFontCss, runPdfJob } from '@/lib/pdf/client';
import type { SaveSnapshot } from '@/lib/pdfdoc/editor/autosave';
import { fitImageSize, newImage, newShape, newTable, newTextBox } from '@/lib/pdfdoc/editor/factories';
import type { DocumentPersistence, DocumentRecord } from '@/lib/pdfdoc/editor/persistence';
import { audienceLabel as audienceName, type CopyPayload } from '@/lib/pdfdoc/editor/copy';
import { newId, type EditorAction } from '@/lib/pdfdoc/editor/state';
import type { DocLanguage } from '@/lib/pdf/labels';
import { editorPageCss, MM_PX } from '@/lib/pdfdoc/editor/view';
import { applyAiOps, type AiOp } from '@/lib/pdfdoc/ai-edit';
import { printPageDocInFrame, withFontMeasurer } from '@/lib/pdfdoc/print';
import { hasTranscript, withTranscripts } from '@/lib/pdfdoc/transcripts';
import { pendingUpdates } from '@/lib/pdfdoc/sync';
import { hasEmbedHost, postEmbedEvent, type EmbedBridgeApi } from '@/lib/pdfdoc/editor/embed';
import type { DocAudience, PageDoc, PageElement } from '@/lib/pdfdoc/types';
import { prefersReducedMotion } from '@/lib/ui/prefers-reduced-motion';
import { cn } from '@/lib/utils';
import { AiDesignReveal } from './AiDesignReveal';
import { AiUpdatesDialog } from './AiUpdatesDialog';
import { BrandingDialog } from './BrandingDialog';
import { InsertBlockDialog, type InsertBlockKind } from './InsertBlockDialog';
import { TemplatesDialog } from './TemplatesDialog';
import { EditorCanvas } from './EditorCanvas';
import { HistoryPanel } from './HistoryPanel';
import { Inspector } from './Inspector';
import { PagesPanel } from './PagesPanel';
import { ExportDialog } from './ExportDialog';
import { StructurePanel } from './StructurePanel';
import { EMPTY_FORMAT, readFormatState, type FormatState } from './format';
import { TextFormatBar } from './TextFormatBar';
import { useDocumentEditor } from './useDocumentEditor';
import { COARSE_QUERY, COMPACT_QUERY, useMediaQuery } from './useMedia';
import { VersionsMenu, type CopyScope } from './VersionsMenu';
import { ApprovalControls, ShareDialog, useDocumentSharing } from './ShareDialog';
import { DocumentAssistantPanel } from './DocumentAssistantPanel';

/** Other versions of the document (client / team, English / Hindi); provided by the page. */
export interface EditorVersions {
  /** Opens (building it the first time) another version and navigates to it. */
  open: (audience: DocAudience, language: DocLanguage) => Promise<void>;
  /** Copies into the other audience's version; resolves with feedback and its document id. */
  copy: (payload: CopyPayload, loadAsset: (assetId: string) => Promise<Blob>) => Promise<{ targetId: string; targetAudience: DocAudience; message: string }>;
  /** Navigates to a document by id. */
  go: (docId: string) => void;
}

const ZOOM_STEPS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 3];
const IMAGE_TYPES = 'image/png,image/jpeg,image/webp,image/gif';
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

function isTypingTarget(t: EventTarget | null): boolean {
  if (!(t instanceof HTMLElement)) return false;
  return t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName);
}

function SaveIndicator({ save, readOnly, onRetry }: { save: SaveSnapshot; readOnly: boolean; onRetry: () => void }) {
  if (readOnly) return <span className="text-[11px] text-[var(--text-muted)]">View only</span>;
  const time = save.savedAt ? new Date(save.savedAt).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }) : '';
  const map: Record<SaveSnapshot['status'], { icon: ReactNode; text: string; cls: string }> = {
    saved: { icon: <Check className="h-3.5 w-3.5" />, text: time ? `Saved · ${time}` : 'Saved', cls: 'text-emerald-600' },
    dirty: { icon: <Circle className="h-2.5 w-2.5 fill-current" />, text: 'Unsaved changes', cls: 'text-amber-600' },
    saving: { icon: <Loader2 className="h-3.5 w-3.5 animate-spin" />, text: 'Saving…', cls: 'text-[var(--text-muted)]' },
    error: { icon: <CloudOff className="h-3.5 w-3.5" />, text: 'Save failed · retrying', cls: 'text-red-600' },
    conflict: { icon: <AlertTriangle className="h-3.5 w-3.5" />, text: 'Changed elsewhere', cls: 'text-red-600' },
  };
  const m = map[save.status];
  return (
    <span className={cn('inline-flex items-center gap-1 text-[11px] font-medium', m.cls)} role="status" aria-live="polite" title={save.error ?? undefined}>
      {m.icon}
      {m.text}
      {save.status === 'error' && (
        <button type="button" onClick={onRetry} className="ml-1 underline">
          Retry now
        </button>
      )}
    </span>
  );
}

function ToolBtn({ label, onClick, disabled, children, active }: { label: string; onClick: () => void; disabled?: boolean; children: ReactNode; active?: boolean }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-[12px] font-medium text-[var(--text-primary)] transition hover:bg-[var(--bg-elevated)] disabled:pointer-events-none disabled:opacity-40',
        active && 'bg-[#2563eb]/10 text-[#2563eb]',
      )}
    >
      {children}
    </button>
  );
}

export function DocumentEditor({
  persistence,
  initial,
  readOnly,
  canExport,
  backHref,
  onReload,
  versions,
  library,
  embedded,
  sharingTarget,
}: {
  persistence: DocumentPersistence;
  initial: DocumentRecord;
  readOnly: boolean;
  canExport: boolean;
  backHref: string;
  onReload: () => void;
  versions?: EditorVersions;
  /** Organisation templates and branding (hidden when absent). */
  library?: DocumentLibrary;
  /** Embedded in the mobile app (WebView) or a frame: no workspace chrome; close / save / export go to the host. */
  embedded?: { orgId: string; parentOrigin: string | null };
  /** Saved (API) documents: enables share links, email and client approval. */
  sharingTarget?: { orgId: string; docId: string };
}) {
  const router = useRouter();
  const { toast } = useToast();
  const { state, dispatch: rawDispatch, save, flush, savedRevision, applyRecord, assets, resolveAsset, refreshAssets } = useDocumentEditor(persistence, initial, readOnly);
  const { doc, pageIndex, selection } = state;
  const page = doc.pages[pageIndex] ?? doc.pages[0]!;

  const [editingState, setEditingIdState] = useState<string | null>(null);
  const [zoomMode, setZoomMode] = useState<'fit' | number>('fit');
  const [fitZoom, setFitZoom] = useState(1);
  const [showMarkers, setShowMarkers] = useState(true);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [structureOpen, setStructureOpen] = useState(false);
  const [shapeMenu, setShapeMenu] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [format, setFormat] = useState<FormatState>(EMPTY_FORMAT);
  const [aiReview, setAiReview] = useState<{ focusId: string | null } | null>(null);
  const [syncing, setSyncing] = useState(false);
  const closeAiReview = useCallback(() => setAiReview(null), []);
  const [insertMenu, setInsertMenu] = useState(false);
  const [insertKind, setInsertKind] = useState<InsertBlockKind | null>(null);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [brandingOpen, setBrandingOpen] = useState(false);
  const [orgBranding, setOrgBranding] = useState<OrgBranding | null>(null);
  const [naming, setNaming] = useState<string | null>(null);
  const [namingBusy, setNamingBusy] = useState(false);
  const [historyKey, setHistoryKey] = useState(0);
  const compact = useMediaQuery(COMPACT_QUERY);
  const coarse = useMediaQuery(COARSE_QUERY);
  const [drawer, setDrawer] = useState<'pages' | 'panel' | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [copyNotice, setCopyNotice] = useState<{ targetId: string; targetAudience: DocAudience; message: string } | null>(null);
  const [aiRevealIds, setAiRevealIds] = useState<string[]>([]);
  const editableRef = useRef<HTMLDivElement | null>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const replaceTargetRef = useRef<string | null>(null);
  const pageIndexRef = useRef(pageIndex);
  pageIndexRef.current = pageIndex;

  const zoom = zoomMode === 'fit' ? fitZoom : zoomMode;
  // Editing ends by itself when the edited box disappears (undo, delete, page change).
  const editingId = editingState && page.elements.some((el) => el.id === editingState && !el.locked) ? editingState : null;

  const setEditingId = useCallback((id: string | null) => {
    setEditingIdState(id);
    if (!id) setFormat(EMPTY_FORMAT);
  }, []);

  /** Read-only users can select and look, never change. */
  const dispatch = useCallback(
    (a: EditorAction) => {
      if (readOnly && !['select', 'setPage', 'copy'].includes(a.type)) return;
      rawDispatch(a);
    },
    [readOnly, rawDispatch],
  );

  // Fit the page to the viewport.
  useLayoutEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const compute = () => {
      // Small screens fit the page width (scroll down the page); large ones fit the whole page.
      const pad = compact ? 24 : 64;
      const w = vp.clientWidth - pad;
      const h = vp.clientHeight - pad;
      const z = compact ? w / (page.w * MM_PX) : Math.min(w / (page.w * MM_PX), h / (page.h * MM_PX));
      setFitZoom(Math.max(0.2, Math.min(2, Math.floor(z * 100) / 100)));
    };
    compute();
    const ro = new ResizeObserver(compute);
    ro.observe(vp);
    return () => ro.disconnect();
  }, [page.w, page.h, compact]);

  const stepZoom = useCallback(
    (dir: 1 | -1) => {
      setZoomMode(() => {
        const current = zoom;
        const next = dir > 0 ? ZOOM_STEPS.find((z) => z > current + 0.001) : [...ZOOM_STEPS].reverse().find((z) => z < current - 0.001);
        return next ?? current;
      });
    },
    [zoom],
  );


  const selected = useMemo(() => page.elements.filter((el) => selection.includes(el.id)), [page, selection]);

  const placeAt = (w: number, h: number) => ({ x: Math.max(0, (page.w - w) / 2), y: Math.max(0, Math.min(page.h - h, page.h / 3 - h / 2)) });

  const addText = () => {
    const el = newTextBox(doc.theme, placeAt(80, 12));
    dispatch({ type: 'addElement', element: el });
    setEditingId(el.id);
  };
  const addShape = (shape: 'rect' | 'ellipse' | 'line') => {
    setShapeMenu(false);
    const probe = newShape(doc.theme, shape, { x: 0, y: 0 });
    dispatch({ type: 'addElement', element: { ...probe, ...placeAt(probe.w, probe.h) } });
  };
  const addTable = () => {
    const probe = newTable(doc.theme, { x: 0, y: 0 });
    dispatch({ type: 'addElement', element: { ...probe, ...placeAt(probe.w, probe.h) } });
  };

  async function onImageFile(file: File) {
    if (!IMAGE_TYPES.split(',').includes(file.type)) {
      toast('Only PNG, JPEG, WebP or GIF images can be added.', 'error');
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      toast('Images can be up to 10 MB.', 'error');
      return;
    }
    const localUrl = URL.createObjectURL(file);
    try {
      const dims = await new Promise<{ w: number; h: number }>((resolve) => {
        const img = new Image();
        img.onload = () => resolve({ w: img.naturalWidth, h: img.naturalHeight });
        img.onerror = () => resolve({ w: 0, h: 0 });
        img.src = localUrl;
      });
      const uploaded = await persistence.uploadImage(file);
      assets.put(uploaded.assetId, localUrl);
      refreshAssets();
      const target = replaceTargetRef.current;
      replaceTargetRef.current = null;
      const existing = target ? page.elements.find((el) => el.id === target) : undefined;
      if (existing && existing.type === 'image') {
        dispatch({ type: 'updateElement', id: existing.id, element: { ...existing, src: { kind: 'asset', assetId: uploaded.assetId } } });
      } else {
        const size = fitImageSize(dims.w, dims.h);
        dispatch({ type: 'addElement', element: newImage({ kind: 'asset', assetId: uploaded.assetId }, placeAt(size.w, size.h), size, file.name.replace(/\.[a-z0-9]+$/i, '')) });
      }
    } catch (err) {
      URL.revokeObjectURL(localUrl);
      toast(err instanceof Error ? err.message : 'Could not upload the image.', 'error');
    }
  }

  /** The host app (Flutter) makes the PDF itself: WebViews cannot print. */
  const hostExports = !!embedded && typeof window !== 'undefined' && hasEmbedHost(window as never, embedded.parentOrigin);

  /** Makes the PDF. The transcript is only in it when [includeTranscripts] is true (never by default). */
  const exportPdf = useCallback(async (includeTranscripts = false) => {
    setEditingId(null);
    if (embedded && hasEmbedHost(window as never, embedded.parentOrigin)) {
      // The host app asks "Include transcripts?" itself and fetches the printable document.
      await flush();
      postEmbedEvent(window as never, { type: 'export', docId: initial.id, orgId: embedded.orgId, revision: savedRevision() ?? 0, title: doc.title }, embedded.parentOrigin);
      return;
    }
    setExporting(true);
    try {
      const out = withTranscripts(doc, includeTranscripts);
      await runPdfJob(async () => {
        const urls = await assets.dataUrls(out);
        await printPageDocInFrame(out, { resolveAsset: (id) => urls[id] });
      });
      setExportOpen(false);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not prepare the PDF.', 'error');
    } finally {
      setExporting(false);
    }
  }, [assets, doc, embedded, flush, initial.id, savedRevision, setEditingId, toast]);

  /** Export / Ctrl+P: asks "Include transcripts?" first when the document has a transcript. */
  const requestExport = useCallback(async () => {
    if (!hostExports && hasTranscript(doc)) {
      setEditingId(null);
      setExportOpen(true);
      return;
    }
    await exportPdf(false);
  }, [doc, exportPdf, hostExports, setEditingId]);

  /** Back / close: saves first; embedded editors tell the host app, others go back. */
  const closeEditor = useCallback(async () => {
    setEditingId(null);
    if (embedded && hasEmbedHost(window as never, embedded.parentOrigin)) {
      await flush().catch(() => undefined);
      postEmbedEvent(window as never, { type: 'close', revision: savedRevision() }, embedded.parentOrigin);
      return;
    }
    void flush();
    if (window.history.length > 1) router.back();
    else router.push(backHref);
  }, [backHref, embedded, flush, router, savedRevision, setEditingId]);

  const sharing = useDocumentSharing(sharingTarget, save.revision);

  // Embedded: tell the host when the editor is ready and how saving goes; let it close / save / export.
  const embedReadyRef = useRef(false);
  useEffect(() => {
    if (!embedded || embedReadyRef.current) return;
    embedReadyRef.current = true;
    postEmbedEvent(
      window as never,
      { type: 'ready', docId: initial.id, orgId: embedded.orgId, title: initial.doc.title, audience: initial.doc.audience, language: initial.doc.language, revision: initial.revision, canEdit: !readOnly, canExport },
      embedded.parentOrigin,
    );
  }, [embedded, initial, readOnly, canExport]);
  useEffect(() => {
    if (!embedded) return;
    postEmbedEvent(window as never, { type: 'save', status: save.status, revision: save.revision, savedAt: save.savedAt }, embedded.parentOrigin);
  }, [embedded, save.status, save.revision, save.savedAt]);
  useEffect(() => {
    if (!embedded) return;
    const w = window as unknown as { brieflyEditorBridge?: EmbedBridgeApi };
    const api: EmbedBridgeApi = {
      requestClose: () => closeEditor(),
      flush: async () => {
        await flush();
        return savedRevision();
      },
      requestExport: () => requestExport(),
    };
    w.brieflyEditorBridge = api;
    return () => {
      if (w.brieflyEditorBridge === api) delete w.brieflyEditorBridge;
    };
  }, [embedded, closeEditor, requestExport, flush, savedRevision]);

  async function openVersion(audience: DocAudience, language: DocLanguage) {
    if (!versions) return;
    setEditingId(null);
    await flush();
    try {
      await versions.open(audience, language);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not open that version.', 'error');
    }
  }

  async function copyToOther(scope: CopyScope) {
    if (!versions || readOnly) return;
    setEditingId(null);
    const payload: CopyPayload =
      scope === 'elements' ? { kind: 'elements', pageIndex, elements: selected as PageElement[] } : { kind: 'pages', pages: scope === 'page' ? [page] : doc.pages };
    if (payload.kind === 'elements' && !payload.elements.length) return;
    try {
      const result = await versions.copy(payload, (id) => assets.blob(id));
      setCopyNotice(result);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not copy to the other version.', 'error');
    }
  }

  // Organisation branding (name and logo) prefills the cover, header / footer and branding forms.
  useEffect(() => {
    if (!library) return;
    let cancelled = false;
    library
      .getBranding()
      .then((s) => !cancelled && setOrgBranding(s.branding))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [library]);
  const orgName = orgBranding?.orgName || undefined;
  const docBranding = useMemo(() => brandingOfDoc(doc, orgName), [doc, orgName]);

  /** Replaces the whole document as one undoable step (templates, branding). */
  const applyWholeDoc = (next: PageDoc, message?: string) => {
    setEditingId(null);
    dispatch({ type: 'applyDoc', doc: next });
    if (message) toast(message, 'success');
  };

  const clearAiReveal = useCallback(() => setAiRevealIds([]), []);

  const startAiReveal = useCallback(
    (ids: string[], focusPageIndex: number | null) => {
      if (!ids.length || prefersReducedMotion()) {
        setAiRevealIds([]);
        return;
      }
      if (focusPageIndex !== null && focusPageIndex !== pageIndexRef.current) {
        dispatch({ type: 'setPage', index: focusPageIndex });
      }
      requestAnimationFrame(() => setAiRevealIds(ids.slice(0, 14)));
    },
    [dispatch],
  );

  /** Runs AI edit operations with the real font and commits them as one undoable step. */
  const applyAiEdit = async (ops: AiOp[]) => {
    const result = await withFontMeasurer((measurer) => applyAiOps(doc, ops, { measurer }));
    if (result.changed) {
      applyWholeDoc(result.doc);
      startAiReveal(result.touchedIds, result.focusPageIndex);
    }
    return result;
  };

  /** Saves pending edits, then names the saved revision. */
  async function saveNamedVersion(label: string) {
    if (!persistence.labelRevision) return;
    setNamingBusy(true);
    try {
      await flush();
      const revision = savedRevision() ?? save.revision;
      await persistence.labelRevision(revision, label.trim());
      toast(`Saved version ${revision} as “${label.trim()}”.`, 'success');
      setNaming(null);
      setHistoryKey((k) => k + 1);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not name this version.', 'error');
    } finally {
      setNamingBusy(false);
    }
  }

  const aiUpdates = useMemo(() => pendingUpdates(doc), [doc]);
  const canSync = !readOnly && !!persistence.syncWithAi && doc.scope.kind !== 'plan';

  /** "Sync with latest AI": saves pending edits, applies the latest AI content on the server, then loads the result. */
  async function syncWithAi() {
    if (!persistence.syncWithAi || syncing) return;
    setEditingId(null);
    setSyncing(true);
    try {
      await flush();
      const result = await persistence.syncWithAi();
      applyRecord(result.record);
      const r = result.report;
      const parts = r
        ? [
            r.updated.length && `${r.updated.length} updated`,
            r.inserted.length && `${r.inserted.length} added`,
            r.pending.length && `${r.pending.length} to review`,
          ].filter(Boolean)
        : [];
      toast(result.changed ? `Synced with the latest AI notes${parts.length ? `: ${parts.join(', ')}` : ''}.` : 'Already up to date with the latest AI notes.', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not sync with the latest AI notes.', 'error');
    } finally {
      setSyncing(false);
    }
  }

  async function restore(revision: number) {
    await flush();
    try {
      const record = await persistence.restore(revision);
      setEditingId(null);
      applyRecord(record);
      toast(`Restored version ${revision}.`, 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not restore this version.', 'error');
      throw err;
    }
  }

  // Keyboard shortcuts (ignored while typing in a field or text box, except Escape / save).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      const key = e.key.toLowerCase();
      if (mod && key === 's') {
        e.preventDefault();
        void flush();
        return;
      }
      if (mod && key === 'p' && canExport) {
        e.preventDefault();
        void requestExport();
        return;
      }
      if (isTypingTarget(e.target)) return;
      if (mod && key === 'z') {
        e.preventDefault();
        setAiRevealIds([]);
        dispatch({ type: e.shiftKey ? 'redo' : 'undo' });
        return;
      }
      if (mod && key === 'y') {
        e.preventDefault();
        dispatch({ type: 'redo' });
        return;
      }
      if (mod && key === 'c') {
        if (selection.length) {
          e.preventDefault();
          dispatch({ type: 'copy' });
        }
        return;
      }
      if (mod && key === 'v') {
        e.preventDefault();
        dispatch({ type: 'paste' });
        return;
      }
      if (mod && key === 'd') {
        e.preventDefault();
        dispatch({ type: 'duplicateSelected' });
        return;
      }
      if (mod && key === 'a') {
        e.preventDefault();
        dispatch({ type: 'select', ids: page.elements.filter((el) => !el.hidden).map((el) => el.id) });
        return;
      }
      if (mod && (key === '=' || key === '+')) {
        e.preventDefault();
        stepZoom(1);
        return;
      }
      if (mod && key === '-') {
        e.preventDefault();
        stepZoom(-1);
        return;
      }
      if (mod && key === '0') {
        e.preventDefault();
        setZoomMode('fit');
        return;
      }
      if (key === 'delete' || key === 'backspace') {
        if (selection.length) {
          e.preventDefault();
          dispatch({ type: 'deleteSelected' });
        }
        return;
      }
      if (key === 'escape') {
        dispatch({ type: 'select', ids: [] });
        return;
      }
      if (key === 'enter' && selected.length === 1 && selected[0]!.type === 'text' && !selected[0]!.locked && !readOnly) {
        e.preventDefault();
        setEditingId(selected[0]!.id);
        return;
      }
      const arrows: Record<string, [number, number]> = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] };
      const arrow = arrows[key];
      if (arrow && selection.length) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1;
        dispatch({ type: 'nudge', dx: arrow[0] * step, dy: arrow[1] * step });
        return;
      }
      if (key === 'pagedown' || key === 'pageup') {
        e.preventDefault();
        dispatch({ type: 'setPage', index: pageIndex + (key === 'pagedown' ? 1 : -1) });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [canExport, dispatch, requestExport, flush, page.elements, pageIndex, readOnly, selected, selection.length, setEditingId, stepZoom]);

  // Ctrl/⌘ + wheel zooms around the page.
  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const onWheel = (e: WheelEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      e.preventDefault();
      setZoomMode(() => Math.max(0.2, Math.min(3, Math.round(zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1) * 100) / 100)));
    };
    vp.addEventListener('wheel', onWheel, { passive: false });
    return () => vp.removeEventListener('wheel', onWheel);
  }, [zoom]);

  const fontCss = useMemo(() => (typeof window === 'undefined' ? '' : browserFontCss()), []);
  const pageCss = useMemo(() => editorPageCss(doc.theme.fontFamily), [doc.theme.fontFamily]);
  const refreshFormat = useCallback(() => setFormat(readFormatState(editableRef.current)), []);

  const audienceLabel = doc.audience === 'client' ? 'Client version' : 'Team member version';
  const canUndo = state.past.length > 0;
  const canRedo = state.future.length > 0;

  // Menus escape the scrolling compact toolbar.
  const menuPos = compact ? 'fixed top-[6.75rem] left-2 z-50' : 'absolute top-full left-0 z-20';
  const exportJsx = (
    <>
      {sharingTarget && canExport && (
        <Button size="sm" variant="outline" onClick={() => setShareOpen(true)} title="Share a read-only link or send the PDF by email" data-testid="editor-share">
          <Share2 className="h-3.5 w-3.5" /> {!compact && 'Share'}
        </Button>
      )}
    {canExport && (
      <Button size="sm" variant="solid" onClick={() => void requestExport()} disabled={exporting} title={hostExports ? 'Export, share or print the PDF' : 'Print or save as PDF (Ctrl+P)'}>
        {exporting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Printer className="h-3.5 w-3.5" />} {compact ? 'PDF' : 'Export PDF'}
      </Button>
    )}
    </>
  );
  const toolsJsx = (
    <>
    {!readOnly && (
      <>
        <ToolBtn label="Add text box" onClick={addText}>
          <Type className="h-4 w-4" /> Text
        </ToolBtn>
        <ToolBtn label="Upload an image" onClick={() => fileRef.current?.click()}>
          <ImagePlus className="h-4 w-4" /> Image
        </ToolBtn>
        <div className="relative">
          <ToolBtn label="Add shape" onClick={() => setShapeMenu((v) => !v)} active={shapeMenu}>
            <Shapes className="h-4 w-4" /> Shape
          </ToolBtn>
          {shapeMenu && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setShapeMenu(false)} />
              <div role="menu" className={cn(menuPos, 'mt-1 w-40 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-1 shadow-xl')}>
                {(
                  [
                    ['rect', 'Rectangle', <Square key="r" className="h-4 w-4" />],
                    ['ellipse', 'Circle / ellipse', <Circle key="e" className="h-4 w-4" />],
                    ['line', 'Line', <Minus key="l" className="h-4 w-4" />],
                  ] as const
                ).map(([shape, label, icon]) => (
                  <button key={shape} role="menuitem" type="button" onClick={() => addShape(shape)} className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[12px] hover:bg-[var(--bg-elevated)]">
                    {icon} {label}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
        <ToolBtn label="Add table" onClick={addTable}>
          <Table2 className="h-4 w-4" /> Table
        </ToolBtn>
        <div className="relative">
          <ToolBtn label="Insert a ready-made block" onClick={() => setInsertMenu((v) => !v)} active={insertMenu}>
            <BookOpen className="h-4 w-4" /> Insert <ChevronDown className="h-3 w-3" />
          </ToolBtn>
          {insertMenu && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setInsertMenu(false)} />
              <div role="menu" className={cn(menuPos, 'mt-1 w-48 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-1 shadow-xl')}>
                {(
                  [
                    ['cover', 'Cover page', <BookOpen key="c" className="h-4 w-4" />],
                    ['headerFooter', 'Header & footer', <PanelTop key="h" className="h-4 w-4" />],
                    ['signature', 'Signature block', <FileSignature key="s" className="h-4 w-4" />],
                  ] as const
                ).map(([kind, label, icon]) => (
                  <button
                    key={kind}
                    role="menuitem"
                    type="button"
                    onClick={() => {
                      setInsertMenu(false);
                      setEditingId(null);
                      setInsertKind(kind);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[12px] hover:bg-[var(--bg-elevated)]"
                  >
                    {icon} {label}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
        {library && (
          <>
            <ToolBtn label="Templates" onClick={() => setTemplatesOpen(true)}>
              <LayoutTemplate className="h-4 w-4" /> <span className="hidden 2xl:inline">Templates</span>
            </ToolBtn>
            <ToolBtn label="Branding" onClick={() => setBrandingOpen(true)}>
              <Palette className="h-4 w-4" /> <span className="hidden 2xl:inline">Branding</span>
            </ToolBtn>
          </>
        )}
        <span className="mx-1.5 h-6 w-px bg-[var(--border-subtle)]" />
        <ToolBtn label="Undo (Ctrl+Z)" onClick={() => { setAiRevealIds([]); setEditingId(null); dispatch({ type: 'undo' }); }} disabled={!canUndo}>
          <Undo2 className="h-4 w-4" />
        </ToolBtn>
        <ToolBtn label="Redo (Ctrl+Y)" onClick={() => { setEditingId(null); dispatch({ type: 'redo' }); }} disabled={!canRedo}>
          <Redo2 className="h-4 w-4" />
        </ToolBtn>
      </>
    )}
    </>
  );
  const actionsJsx = (
    <>
      <ToolBtn
        label={structureOpen ? 'Close sections' : 'Sections: switch on or off and reorder'}
        onClick={() => {
          setStructureOpen((open) => !open);
          setAssistantOpen(false);
          setHistoryOpen(false);
          if (compact) setDrawer('panel');
        }}
        active={structureOpen}
      >
        <ListTree className="h-4 w-4" /> <span className="hidden sm:inline">Sections</span>
      </ToolBtn>
      <ToolBtn
        label={assistantOpen ? 'Close PDF assistant' : 'Open PDF assistant'}
        onClick={() => {
          setAssistantOpen((open) => !open);
          setHistoryOpen(false);
          setStructureOpen(false);
          if (compact) setDrawer('panel');
        }}
        active={assistantOpen}
      >
        <Bot className="h-4 w-4" /> <span className="hidden sm:inline">Assistant</span>
      </ToolBtn>
      <ApprovalControls sharing={sharing} saving={save.status === 'saving' || save.status === 'dirty'} compact={compact} />
    {aiUpdates.length > 0 && (
      <div className="mr-1 flex items-center gap-1 rounded-lg bg-[#2563eb]/10 py-0.5 pr-0.5 pl-2" data-testid="ai-updates-indicator">
        <button type="button" className="inline-flex items-center gap-1 text-[12px] font-medium text-[#2563eb]" onClick={() => setAiReview({ focusId: null })} title="Review the AI updates">
          <Sparkles className="h-3.5 w-3.5" /> {aiUpdates.length} AI {aiUpdates.length === 1 ? 'update' : 'updates'}
        </button>
        {!readOnly && (
          <Button size="sm" variant="solid" className="h-7 px-2 text-[11px]" onClick={() => dispatch({ type: 'acceptAllAi' })} title="Use the new AI version in every box with an update">
            Accept all
          </Button>
        )}
      </div>
    )}
    {canSync && (
      <ToolBtn label="Sync with latest AI" onClick={() => void syncWithAi()} disabled={syncing}>
        {syncing ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
        <span className="hidden xl:inline">Sync with latest AI</span>
      </ToolBtn>
    )}
    {versions && (
      <VersionsMenu
        audience={doc.audience}
        language={doc.language}
        readOnly={readOnly}
        selectionCount={selected.length}
        pageNumber={pageIndex + 1}
        pageCount={doc.pages.length}
        onOpen={openVersion}
        onCopy={copyToOther}
      />
    )}
    <ToolBtn label={showMarkers ? 'Hide AI / edited markers' : 'Show AI / edited markers'} onClick={() => setShowMarkers((v) => !v)} active={showMarkers}>
      <Sparkles className="h-4 w-4" />
    </ToolBtn>
    {!readOnly && persistence.labelRevision && (
      <ToolBtn label="Save named version" onClick={() => setNaming('')}>
        <Bookmark className="h-4 w-4" />
      </ToolBtn>
    )}
    <ToolBtn
        label="Version history"
        onClick={() => {
          setHistoryOpen((v) => !v);
          setAssistantOpen(false);
          setStructureOpen(false);
          if (compact) setDrawer('panel');
        }}
        active={historyOpen}
      >
      <History className="h-4 w-4" />
    </ToolBtn>
      {!compact && exportJsx}
    </>
  );

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-[var(--bg-ground)] text-[var(--text-primary)]" data-testid="pdf-editor">
      <style>{`${fontCss}\n${pageCss}`}</style>

      {/* Top bar */}
      <header className="flex h-14 shrink-0 items-center gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-card)] px-2 sm:px-3">
        <Button
          variant="ghost"
          size="icon"
          aria-label={embedded ? 'Close editor' : 'Back'}
          title={embedded ? 'Close' : 'Back'}
          onClick={() => void closeEditor()}
        >
          {embedded ? <X className="h-4 w-4" /> : <ArrowLeft className="h-4 w-4" />}
        </Button>
        <div className={cn('min-w-0', compact && 'flex-1')}>
          <input
            aria-label="Document title"
            className={cn(compact ? 'w-full' : 'w-[min(34vw,420px)]', 'truncate rounded-md border border-transparent bg-transparent px-1.5 py-0.5 text-[14px] font-semibold outline-none hover:border-[var(--border-subtle)] focus:border-[#2563eb]')}
            value={doc.title}
            readOnly={readOnly}
            onChange={(e) => dispatch({ type: 'setTitle', title: e.target.value })}
          />
          <div className="flex items-center gap-2 px-1.5">
            <span className={cn('rounded px-1.5 text-[10px] font-semibold', doc.audience === 'client' ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400' : 'bg-[#2563eb]/10 text-[#2563eb]')}>{audienceLabel}</span>
            <SaveIndicator save={save} readOnly={readOnly} onRetry={() => void flush()} />
            {save.status === 'conflict' && (
              <button type="button" className="text-[11px] font-medium text-[#2563eb] underline" onClick={onReload}>
                Reload latest
              </button>
            )}
          </div>
        </div>

        {!compact && <div className="mx-auto flex items-center gap-0.5">{toolsJsx}</div>}
        {!compact && <div className="flex items-center gap-1">{actionsJsx}</div>}
        {compact && <div className="ml-auto flex shrink-0 items-center gap-1">{exportJsx}</div>}
      </header>
      {compact && (
        <div className="flex h-12 shrink-0 items-center gap-0.5 overflow-x-auto border-b border-[var(--border-subtle)] bg-[var(--bg-card)] px-1.5 [scrollbar-width:none]" data-testid="editor-compact-toolbar">
          <ToolBtn label="Pages" onClick={() => setDrawer((d) => (d === 'pages' ? null : 'pages'))} active={drawer === 'pages'}>
            <PanelLeft className="h-4 w-4" /> {doc.pages.length}
          </ToolBtn>
          {toolsJsx}
          <span className="mx-1 h-6 w-px shrink-0 bg-[var(--border-subtle)]" />
          {actionsJsx}
          <ToolBtn label="Properties" onClick={() => { setAssistantOpen(false); setHistoryOpen(false); setStructureOpen(false); setDrawer((d) => (d === 'panel' ? null : 'panel')); }} active={drawer === 'panel' && !assistantOpen && !structureOpen}>
            <SlidersHorizontal className="h-4 w-4" />
          </ToolBtn>
        </div>
      )}

      {editingId && (
        <div className="flex h-11 shrink-0 items-center gap-2 overflow-x-auto border-b border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 [scrollbar-width:none]">
          <TextFormatBar editableRef={editableRef} format={format} onChanged={refreshFormat} />
          <Button size="sm" variant="ghost" className="ml-auto shrink-0" onClick={() => setEditingId(null)}>
            Done
          </Button>
        </div>
      )}

      {initial.store === 'memory' && (
        <div className="shrink-0 bg-amber-500/10 px-4 py-1.5 text-center text-[11px] text-amber-700 dark:text-amber-400">
          Development store: this document is saved on this computer only until the PDF document tables are deployed to Data Connect.
        </div>
      )}

      <div className="flex min-h-0 flex-1">
        {compact && drawer && <div className="fixed inset-0 z-[45] bg-black/30" onClick={() => setDrawer(null)} aria-hidden="true" data-testid="editor-drawer-backdrop" />}
        <aside
          className={cn(
            'border-r border-[var(--border-subtle)] bg-[var(--bg-card)]',
            compact
              ? cn('fixed inset-y-0 left-0 z-[46] w-[184px] shadow-2xl transition-transform duration-200', drawer === 'pages' ? 'translate-x-0' : '-translate-x-full')
              : 'w-[168px] shrink-0',
          )}
          aria-hidden={compact && drawer !== 'pages' ? true : undefined}
          data-testid="editor-pages-panel"
        >
          <PagesPanel
            doc={doc}
            pageIndex={pageIndex}
            dispatch={(a) => {
              dispatch(a);
              if (compact && a.type === 'setPage') setDrawer(null);
            }}
            readOnly={readOnly}
            resolveAsset={resolveAsset}
            touch={coarse}
          />
        </aside>

        <main className="relative flex min-w-0 flex-1 flex-col">
          <div
            ref={viewportRef}
            className="flex flex-1 overflow-auto bg-[#e5e7eb] dark:bg-[#1f2430]"
            onPointerDown={(e) => {
              if (e.target === e.currentTarget || (e.target as HTMLElement).dataset.canvasPad) {
                setEditingId(null);
                dispatch({ type: 'select', ids: [] });
              }
            }}
          >
            <AiDesignReveal active={aiRevealIds.length > 0} onComplete={clearAiReveal}>
              <div data-canvas-pad="1" className={cn('m-auto', compact ? 'p-3' : 'p-8')}>
                <EditorCanvas
                  doc={doc}
                  page={page}
                  selection={selection}
                  dispatch={dispatch}
                  zoom={zoom}
                  readOnly={readOnly}
                  showMarkers={showMarkers}
                  resolveAsset={resolveAsset}
                  editingId={editingId}
                  setEditingId={setEditingId}
                  editableRef={editableRef}
                  onTextSelectionChange={refreshFormat}
                  onOpenAiUpdate={(id) => setAiReview({ focusId: id })}
                  coarse={coarse}
                  revealIds={aiRevealIds}
                />
              </div>
            </AiDesignReveal>
            {aiRevealIds.length > 0 && <div className="absolute inset-0 z-20 cursor-wait" aria-hidden />}
          </div>
          {copyNotice && (
            <div role="status" className="absolute bottom-14 left-1/2 z-10 flex -translate-x-1/2 items-center gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-4 py-2.5 text-[12px] shadow-xl">
              <Check className="h-4 w-4 shrink-0 text-emerald-600" />
              <span>{copyNotice.message}</span>
              {versions && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    void flush();
                    versions.go(copyNotice.targetId);
                  }}
                >
                  Open {audienceName(copyNotice.targetAudience).toLowerCase()}
                </Button>
              )}
              <button type="button" aria-label="Dismiss" className="rounded p-0.5 text-[var(--text-muted)] hover:bg-[var(--bg-elevated)]" onClick={() => setCopyNotice(null)}>
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
          <div className="flex h-10 shrink-0 items-center justify-between border-t border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 text-[12px]">
            <div className="flex items-center gap-1">
              <button type="button" aria-label="Previous page" className="rounded p-1 hover:bg-[var(--bg-elevated)] disabled:opacity-30" disabled={pageIndex === 0} onClick={() => dispatch({ type: 'setPage', index: pageIndex - 1 })}>
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="tabular-nums">
                Page {pageIndex + 1} of {doc.pages.length}
              </span>
              <button type="button" aria-label="Next page" className="rounded p-1 hover:bg-[var(--bg-elevated)] disabled:opacity-30" disabled={pageIndex >= doc.pages.length - 1} onClick={() => dispatch({ type: 'setPage', index: pageIndex + 1 })}>
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
            <div className="flex items-center gap-1" aria-label="Zoom">
              <button type="button" aria-label="Zoom out" className="rounded p-1 hover:bg-[var(--bg-elevated)]" onClick={() => stepZoom(-1)}>
                <Minus className="h-4 w-4" />
              </button>
              <select
                aria-label="Zoom level"
                className="h-7 rounded-md border border-[var(--border-strong)] bg-[var(--bg-card)] px-1 text-[12px] tabular-nums"
                value={zoomMode === 'fit' ? 'fit' : String(zoomMode)}
                onChange={(e) => setZoomMode(e.target.value === 'fit' ? 'fit' : Number(e.target.value))}
              >
                <option value="fit">Fit ({Math.round(fitZoom * 100)}%)</option>
                {ZOOM_STEPS.map((z) => (
                  <option key={z} value={String(z)}>
                    {Math.round(z * 100)}%
                  </option>
                ))}
                {zoomMode !== 'fit' && !ZOOM_STEPS.includes(zoomMode) && <option value={String(zoomMode)}>{Math.round(zoomMode * 100)}%</option>}
              </select>
              <button type="button" aria-label="Zoom in" className="rounded p-1 hover:bg-[var(--bg-elevated)]" onClick={() => stepZoom(1)}>
                <Plus className="h-4 w-4" />
              </button>
              <button type="button" aria-label="Fit page" title="Fit page (Ctrl+0)" className="rounded p-1 hover:bg-[var(--bg-elevated)]" onClick={() => setZoomMode('fit')}>
                <Scan className="h-4 w-4" />
              </button>
            </div>
          </div>
        </main>

        <aside
          className={cn(
            'overflow-y-auto border-l border-[var(--border-subtle)] bg-[var(--bg-card)]',
            compact
              ? cn('fixed inset-y-0 right-0 z-[46] w-[min(320px,88vw)] shadow-2xl transition-transform duration-200', drawer === 'panel' ? 'translate-x-0' : 'translate-x-full')
              : 'w-[288px] shrink-0',
          )}
          aria-hidden={compact && drawer !== 'panel' ? true : undefined}
          data-testid="editor-side-panel"
        >
          {structureOpen ? (
            <StructurePanel
              doc={doc}
              dispatch={dispatch}
              readOnly={readOnly}
              touch={coarse}
              onClose={() => {
                setStructureOpen(false);
                if (compact) setDrawer(null);
              }}
            />
          ) : assistantOpen ? (
            <DocumentAssistantPanel
              doc={doc}
              orgId={sharingTarget?.orgId ?? embedded?.orgId}
              docId={initial.id}
              save={save}
              readOnly={readOnly}
              dispatch={dispatch}
              selection={selection}
              pageNumber={pageIndex + 1}
              onApplyAi={applyAiEdit}
              canUndo={canUndo}
              onClose={() => {
                setAssistantOpen(false);
                if (compact) setDrawer(null);
              }}
            />
          ) : historyOpen ? (
            <HistoryPanel
              persistence={persistence}
              currentRevision={save.revision}
              canRestore={!readOnly}
              onRestore={restore}
              onClose={() => {
                setHistoryOpen(false);
                if (compact) setDrawer(null);
              }}
              resolveAsset={resolveAsset}
              canLabel={!readOnly}
              refreshKey={historyKey}
            />
          ) : (
            <Inspector
              doc={doc}
              page={page}
              pageIndex={pageIndex}
              selected={selected as PageElement[]}
              dispatch={dispatch}
              readOnly={readOnly}
              onReplaceImage={(id) => {
                replaceTargetRef.current = id;
                fileRef.current?.click();
              }}
              onCompareAi={(id) => setAiReview({ focusId: id })}
              onRewrite={persistence.rewrite ? (req) => persistence.rewrite!(req) : undefined}
              onReveal={(id) => startAiReveal([id], pageIndex)}
            />
          )}
        </aside>
      </div>

      {aiReview && (
        <AiUpdatesDialog updates={aiUpdates} focusId={aiReview.focusId} readOnly={readOnly} dispatch={dispatch} onClose={closeAiReview} />
      )}

      <InsertBlockDialog key={insertKind ?? 'none'} kind={insertKind} onClose={() => setInsertKind(null)} doc={doc} pageIndex={pageIndex} orgName={orgName ?? docBranding.orgName} dispatch={dispatch} />
      {exportOpen && <ExportDialog open onClose={() => setExportOpen(false)} onExport={(include) => void exportPdf(include)} exporting={exporting} />}
      {sharingTarget && shareOpen && (
        <ShareDialog open onClose={() => setShareOpen(false)} target={sharingTarget} title={doc.title} sharing={sharing} flush={flush} hasTranscript={hasTranscript(doc)} />
      )}
      {library && (
        <>
          <TemplatesDialog open={templatesOpen} onClose={() => setTemplatesOpen(false)} library={library} doc={doc} orgName={orgName ?? docBranding.orgName} readOnly={readOnly} onChange={applyWholeDoc} />
          {brandingOpen && (
            <BrandingDialog
              open
              onClose={() => {
                setBrandingOpen(false);
                sharing.refresh();
              }}
              library={library}
              current={docBranding}
              readOnly={readOnly}
              onApply={(b) => {
                if (b.orgName) setOrgBranding((o) => ({ ...(o ?? b), orgName: b.orgName }));
                applyWholeDoc(applyBranding(doc, b, newId), 'Branding applied to this document.');
              }}
            />
          )}
        </>
      )}
      <Modal
        open={naming !== null}
        onClose={() => !namingBusy && setNaming(null)}
        title="Save named version"
        subtitle="Saves your changes and names this version so you can find it in the history."
        maxWidth="max-w-sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setNaming(null)} disabled={namingBusy}>
              Cancel
            </Button>
            <Button variant="default" disabled={namingBusy || !naming?.trim()} onClick={() => naming && void saveNamedVersion(naming)} data-testid="named-version-save">
              {namingBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />} Save version
            </Button>
          </>
        }
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (naming?.trim()) void saveNamedVersion(naming);
          }}
        >
          <Input aria-label="Version name" autoFocus maxLength={80} placeholder="e.g. Sent to client · 12 Dec" value={naming ?? ''} onChange={(e) => setNaming(e.target.value)} />
        </form>
      </Modal>

      <input
        ref={fileRef}
        type="file"
        accept={IMAGE_TYPES}
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file) void onImageFile(file);
        }}
      />
    </div>
  );
}
