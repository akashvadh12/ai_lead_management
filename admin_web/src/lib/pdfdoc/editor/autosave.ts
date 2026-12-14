/**
 * Debounced auto-saver for the page editor (pure, framework-free).
 *
 * Changes are saved 1.2 s after the last edit. Only one save runs at a time; edits made while a
 * save is in flight are saved right after it. A revision conflict stops saving until the editor
 * reloads; other errors retry with a back-off.
 */

import type { PageDoc } from '../types.ts';
import { RevisionConflictError } from './persistence.ts';

export const AUTOSAVE_DELAY_MS = 1200;
export const AUTOSAVE_RETRY_MS = 5000;

export type SaveStatus = 'saved' | 'dirty' | 'saving' | 'error' | 'conflict';

export interface SaveSnapshot {
  status: SaveStatus;
  revision: number;
  savedAt: string | null;
  error: string | null;
}

export interface AutoSaverOptions {
  save: (doc: PageDoc, baseRevision: number) => Promise<{ revision: number; updatedAt: string }>;
  onChange?: (snapshot: SaveSnapshot) => void;
  delayMs?: number;
  retryMs?: number;
  /** Injected for tests. */
  setTimer?: (fn: () => void, ms: number) => unknown;
  clearTimer?: (handle: unknown) => void;
}

export class AutoSaver {
  private snapshot: SaveSnapshot;
  private pending: PageDoc | null = null;
  private timer: unknown = null;
  private inFlight: Promise<void> | null = null;
  private disposed = false;
  private readonly opts: Required<Pick<AutoSaverOptions, 'delayMs' | 'retryMs'>> & AutoSaverOptions;

  constructor(revision: number, savedAt: string | null, opts: AutoSaverOptions) {
    this.snapshot = { status: 'saved', revision, savedAt, error: null };
    this.opts = { delayMs: AUTOSAVE_DELAY_MS, retryMs: AUTOSAVE_RETRY_MS, ...opts };
  }

  get state(): SaveSnapshot {
    return this.snapshot;
  }

  /** True while there are edits that are not saved yet. */
  get hasUnsaved(): boolean {
    return this.pending !== null || this.snapshot.status === 'saving';
  }

  private set(patch: Partial<SaveSnapshot>) {
    this.snapshot = { ...this.snapshot, ...patch };
    this.opts.onChange?.(this.snapshot);
  }

  private arm(ms: number) {
    this.cancelTimer();
    const setTimer = this.opts.setTimer ?? ((fn, t) => setTimeout(fn, t));
    this.timer = setTimer(() => {
      this.timer = null;
      void this.flush();
    }, ms);
  }

  private cancelTimer() {
    if (this.timer === null) return;
    (this.opts.clearTimer ?? ((h) => clearTimeout(h as ReturnType<typeof setTimeout>)))(this.timer);
    this.timer = null;
  }

  /** Queues [doc] to be saved after the debounce delay. */
  schedule(doc: PageDoc): void {
    if (this.disposed || this.snapshot.status === 'conflict') return;
    this.pending = doc;
    if (this.snapshot.status !== 'saving') this.set({ status: 'dirty', error: null });
    if (!this.inFlight) this.arm(this.opts.delayMs);
  }

  /** Saves the pending document now (no-op when there is nothing to save). */
  async flush(): Promise<void> {
    this.cancelTimer();
    if (this.inFlight) {
      await this.inFlight;
      if (this.pending && !this.disposed) return this.flush();
      return;
    }
    const doc = this.pending;
    if (!doc || this.disposed || this.snapshot.status === 'conflict') return;
    this.pending = null;
    this.set({ status: 'saving' });
    this.inFlight = (async () => {
      try {
        const res = await this.opts.save(doc, this.snapshot.revision);
        this.set({ status: this.pending ? 'dirty' : 'saved', revision: res.revision, savedAt: res.updatedAt, error: null });
      } catch (err) {
        if (err instanceof RevisionConflictError) {
          this.pending = null;
          this.set({ status: 'conflict', error: err.message });
          return;
        }
        // Keep the newest edits; retry later.
        this.pending = this.pending ?? doc;
        this.set({ status: 'error', error: err instanceof Error ? err.message : 'Could not save.' });
        if (!this.disposed) this.arm(this.opts.retryMs);
      } finally {
        this.inFlight = null;
      }
    })();
    await this.inFlight;
    if (this.pending && !this.disposed && this.snapshot.status === 'dirty') this.arm(this.opts.delayMs);
  }

  /** After a reload or restore: start again from [revision] with nothing pending. */
  reset(revision: number, savedAt: string | null): void {
    this.cancelTimer();
    this.pending = null;
    this.set({ status: 'saved', revision, savedAt, error: null });
  }

  dispose(): void {
    this.disposed = true;
    this.cancelTimer();
  }
}
