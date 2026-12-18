'use client';

import {
  AlertTriangle,
  Info,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Smartphone,
  TabletSmartphone,
  Trash2,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';

import { EmptyState, Panel } from '@/components/briefly/ui';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Input, Select, Textarea } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { useToast } from '@/components/ui/toast';
import { apiDelete, apiGet, apiPatch, apiPost, invalidateApiCache } from '@/lib/api/client';
import { cn } from '@/lib/utils';
import { ErrorBanner, TableSkeleton } from './SuperadminShared';

interface MobileVersionItem {
  id: string;
  version: string;
  androidEnabled: boolean;
  iosEnabled: boolean;
  releaseNotes: string;
  forceUpdate: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

interface MobileVersionsPayload {
  items: MobileVersionItem[];
  counts: {
    total: number;
    activeAndroid: number;
    activeIos: number;
    forcedUpdates: number;
  };
}

interface VersionFormState {
  version: string;
  androidEnabled: boolean;
  iosEnabled: boolean;
  releaseNotes: string;
  forceUpdate: boolean;
  isActive: boolean;
}

const INITIAL_FORM: VersionFormState = {
  version: '',
  androidEnabled: true,
  iosEnabled: true,
  releaseNotes: '',
  forceUpdate: false,
  isActive: true,
};

function ToggleSwitch({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50',
        checked ? 'bg-emerald-600 dark:bg-emerald-500' : 'bg-zinc-300 dark:bg-zinc-700',
      )}
    >
      <span
        className={cn(
          'inline-block h-4.5 w-4.5 rounded-full bg-white shadow-sm transition-transform',
          checked ? 'translate-x-5.5' : 'translate-x-1',
        )}
      />
    </button>
  );
}

function formatCreatedAt(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(undefined, {
    month: 'numeric',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function MobileVersionsPage() {
  const { toast } = useToast();

  const [items, setItems] = useState<MobileVersionItem[]>([]);
  const [counts, setCounts] = useState({
    total: 0,
    activeAndroid: 0,
    activeIos: 0,
    forcedUpdates: 0,
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [platformFilter, setPlatformFilter] = useState<'all' | 'android' | 'ios'>('all');
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<MobileVersionItem | null>(null);
  const [form, setForm] = useState<VersionFormState>(INITIAL_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [deleting, setDeleting] = useState<MobileVersionItem | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const loadVersions = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const data = await apiGet<MobileVersionsPayload>('/superadmin/mobile-versions', {
        fresh: isRefresh,
      });
      setItems(data.items ?? []);
      setCounts(
        data.counts ?? {
          total: data.items?.length ?? 0,
          activeAndroid: 0,
          activeIos: 0,
          forcedUpdates: 0,
        },
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load mobile versions');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadVersions(false);
  }, [loadVersions]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = items.filter((item) => {
      if (platformFilter === 'android' && !item.androidEnabled) return false;
      if (platformFilter === 'ios' && !item.iosEnabled) return false;
      if (!q) return true;
      return (
        item.version.toLowerCase().includes(q) ||
        `v${item.version}`.toLowerCase().includes(q) ||
        item.releaseNotes.toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) => {
      const ta = new Date(a.createdAt).getTime() || 0;
      const tb = new Date(b.createdAt).getTime() || 0;
      return sortOrder === 'newest' ? tb - ta : ta - tb;
    });
  }, [items, search, platformFilter, sortOrder]);

  function openCreateModal() {
    setEditing(null);
    setForm(INITIAL_FORM);
    setFormError(null);
    setModalOpen(true);
  }

  function openEditModal(item: MobileVersionItem) {
    setEditing(item);
    setForm({
      version: item.version,
      androidEnabled: item.androidEnabled,
      iosEnabled: item.iosEnabled,
      releaseNotes: item.releaseNotes,
      forceUpdate: item.forceUpdate,
      isActive: item.isActive,
    });
    setFormError(null);
    setModalOpen(true);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);

    const trimmedVersion = form.version.trim();
    if (!trimmedVersion) {
      setFormError('Version number is required (e.g. 1.0.0 or 1.0.1+24).');
      return;
    }
    if (!form.androidEnabled && !form.iosEnabled) {
      setFormError('Enable at least one platform (Android or iOS).');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        version: trimmedVersion,
        androidEnabled: form.androidEnabled,
        iosEnabled: form.iosEnabled,
        releaseNotes: form.releaseNotes.trim(),
        forceUpdate: form.forceUpdate,
        isActive: form.isActive,
      };
      if (editing) {
        await apiPatch(`/superadmin/mobile-versions/${editing.id}`, payload);
        toast(`Updated v${trimmedVersion.replace(/^[vV]+/, '')}`, 'success');
      } else {
        await apiPost('/superadmin/mobile-versions', payload);
        toast(`Created release v${trimmedVersion.replace(/^[vV]+/, '')}`, 'success');
      }
      invalidateApiCache('/superadmin/mobile-versions');
      setModalOpen(false);
      await loadVersions(true);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save version');
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleting) return;
    setDeleteBusy(true);
    try {
      await apiDelete(`/superadmin/mobile-versions/${deleting.id}`);
      toast(`Deleted v${deleting.version}`, 'success');
      invalidateApiCache('/superadmin/mobile-versions');
      setDeleting(null);
      await loadVersions(true);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to delete version', 'error');
    } finally {
      setDeleteBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--border-subtle)] bg-gradient-to-r from-emerald-50/70 via-[var(--bg-card)] to-emerald-50/40 p-5 dark:from-emerald-950/25 dark:via-[var(--bg-card)] dark:to-emerald-950/15">
        <div className="flex items-center gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-emerald-500/20 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
            <Smartphone className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight text-[var(--text-primary)]">
              Mobile Versions
            </h1>
            <p className="text-xs text-[var(--text-muted)]">
              Manage mobile application updates, release notes, and force-update rules for Flutter.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Refresh mobile versions"
            title="Refresh"
            disabled={refreshing}
            onClick={() => void loadVersions(true)}
          >
            <RefreshCw className={cn('h-4 w-4', refreshing && 'animate-spin')} />
          </Button>
          <Button
            type="button"
            className="bg-emerald-600 text-white hover:bg-emerald-700 dark:bg-emerald-600 dark:hover:bg-emerald-500"
            onClick={openCreateModal}
          >
            <Plus className="h-4 w-4" />
            New version
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="Total Releases"
          value={counts.total}
          icon={<Smartphone className="h-4.5 w-4.5" />}
          tone="emerald"
        />
        <KpiCard
          label="Active Android"
          value={counts.activeAndroid}
          icon={<TabletSmartphone className="h-4.5 w-4.5" />}
          tone="sky"
        />
        <KpiCard
          label="Active iOS"
          value={counts.activeIos}
          icon={<Smartphone className="h-4.5 w-4.5" />}
          tone="amber"
        />
        <KpiCard
          label="Forced Updates"
          value={counts.forcedUpdates}
          icon={<AlertTriangle className="h-4.5 w-4.5" />}
          tone="rose"
        />
      </div>

      {/* Search & Filter Bar */}
      <Panel className="p-3.5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
            <Input
              aria-label="Search versions"
              placeholder="Search versions by number or release notes…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10"
            />
          </div>
          <div className="flex items-center gap-2.5">
            <Select
              aria-label="Filter by platform"
              value={platformFilter}
              onChange={(e) => setPlatformFilter(e.target.value as 'all' | 'android' | 'ios')}
              className="w-40"
            >
              <option value="all">All Platforms</option>
              <option value="android">Android</option>
              <option value="ios">iOS</option>
            </Select>
            <Select
              aria-label="Sort releases"
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value as 'newest' | 'oldest')}
              className="w-44"
            >
              <option value="newest">Newest Release</option>
              <option value="oldest">Oldest Release</option>
            </Select>
          </div>
        </div>
      </Panel>

      {error && <ErrorBanner message={error} onRetry={() => void loadVersions(true)} />}

      {/* Table */}
      <Panel className="overflow-hidden p-0">
        {loading ? (
          <div className="p-4">
            <TableSkeleton rows={6} cols={7} />
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title={items.length === 0 ? 'No mobile versions yet' : 'No matching versions'}
              body={
                items.length === 0
                  ? 'Add your first Flutter release to notify users when updates are available.'
                  : 'Try adjusting your search or platform filter.'
              }
              action={
                items.length === 0 ? (
                  <Button type="button" onClick={openCreateModal}>
                    <Plus className="h-4 w-4" />
                    Add New Version
                  </Button>
                ) : undefined
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)]/50 text-xs font-semibold text-[var(--text-muted)]">
                  <th className="px-4 py-3">Version</th>
                  <th className="px-4 py-3">Platforms</th>
                  <th className="px-4 py-3">Release Notes</th>
                  <th className="px-4 py-3">Force Update</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Created At</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {filteredItems.map((item) => (
                  <tr
                    key={item.id}
                    className="transition-colors hover:bg-[var(--bg-elevated)]/40"
                  >
                    <td className="px-4 py-3.5 font-mono text-[13px] font-semibold text-[var(--text-primary)]">
                      v{item.version}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {item.androidEnabled && <Badge tone="info">Android</Badge>}
                        {item.iosEnabled && <Badge tone="warning">iOS</Badge>}
                      </div>
                    </td>
                    <td className="max-w-[360px] px-4 py-3.5 text-[13px] text-[var(--text-secondary)]">
                      {item.releaseNotes ? (
                        <span className="line-clamp-2 whitespace-pre-line">{item.releaseNotes}</span>
                      ) : (
                        <span className="italic text-[var(--text-muted)]">No notes</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge tone={item.forceUpdate ? 'danger' : 'neutral'}>
                        {item.forceUpdate ? 'Required' : 'Optional'}
                      </Badge>
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge tone={item.isActive ? 'success' : 'neutral'}>
                        {item.isActive ? 'Active' : 'Inactive'}
                      </Badge>
                    </td>
                    <td className="px-4 py-3.5 text-xs whitespace-nowrap text-[var(--text-muted)]">
                      {formatCreatedAt(item.createdAt)}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={`Edit v${item.version}`}
                          title="Edit"
                          onClick={() => openEditModal(item)}
                        >
                          <Pencil className="h-4 w-4 text-[var(--text-secondary)]" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={`Delete v${item.version}`}
                          title="Delete"
                          onClick={() => setDeleting(item)}
                        >
                          <Trash2 className="h-4 w-4 text-rose-600 dark:text-rose-400" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      {/* Add / Edit Version Modal */}
      <Modal
        open={modalOpen}
        onClose={() => {
          if (!saving) setModalOpen(false);
        }}
        title={editing ? `Edit Version v${editing.version}` : 'Add New Version'}
        subtitle="Define target version info, release notes, platform support, and update triggers."
        maxWidth="max-w-lg"
      >
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          {formError && (
            <div
              role="alert"
              className="rounded-xl border border-rose-500/30 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800 dark:bg-rose-950/40 dark:text-rose-200"
            >
              {formError}
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="mv-version" className="block text-xs font-semibold text-[var(--text-primary)]">
              Version Number
            </label>
            <Input
              id="mv-version"
              autoFocus
              placeholder="e.g. 1.0.0 or 1.0.1+24"
              value={form.version}
              onChange={(e) => setForm((f) => ({ ...f, version: e.target.value }))}
              disabled={saving}
            />
          </div>

          <div className="space-y-1.5">
            <span className="block text-xs font-semibold text-[var(--text-primary)]">Platforms</span>
            <div className="grid grid-cols-2 gap-2.5">
              <div className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 px-3.5 py-2.5">
                <span className="flex items-center gap-2 text-sm font-medium text-[var(--text-primary)]">
                  <TabletSmartphone className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                  Android
                </span>
                <ToggleSwitch
                  checked={form.androidEnabled}
                  onChange={(next) => setForm((f) => ({ ...f, androidEnabled: next }))}
                  label="Enable Android"
                  disabled={saving}
                />
              </div>
              <div className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 px-3.5 py-2.5">
                <span className="flex items-center gap-2 text-sm font-medium text-[var(--text-primary)]">
                  <Smartphone className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                  iOS
                </span>
                <ToggleSwitch
                  checked={form.iosEnabled}
                  onChange={(next) => setForm((f) => ({ ...f, iosEnabled: next }))}
                  label="Enable iOS"
                  disabled={saving}
                />
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="mv-notes" className="block text-xs font-semibold text-[var(--text-primary)]">
              Release Notes
            </label>
            <Textarea
              id="mv-notes"
              rows={3}
              placeholder="List new features, bugs fixed, and improvements…"
              value={form.releaseNotes}
              onChange={(e) => setForm((f) => ({ ...f, releaseNotes: e.target.value }))}
              disabled={saving}
            />
          </div>

          <div className="space-y-3 border-t border-[var(--border-subtle)] pt-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-1.5 text-sm font-semibold text-[var(--text-primary)]">
                  Force Update
                  <Info className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                </div>
                <p className="text-xs text-[var(--text-muted)]">
                  Block older app versions until users update from the store.
                </p>
              </div>
              <ToggleSwitch
                checked={form.forceUpdate}
                onChange={(next) => setForm((f) => ({ ...f, forceUpdate: next }))}
                label="Force Update"
                disabled={saving}
              />
            </div>

            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-sm font-semibold text-[var(--text-primary)]">Status</div>
                <p className="text-xs text-[var(--text-muted)]">
                  Active versions are evaluated. Disabled versions are ignored.
                </p>
              </div>
              <ToggleSwitch
                checked={form.isActive}
                onChange={(next) => setForm((f) => ({ ...f, isActive: next }))}
                label="Active Status"
                disabled={saving}
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-[var(--border-subtle)] pt-4">
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              onClick={() => setModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={saving}
              className="bg-emerald-600 text-white hover:bg-emerald-700 dark:bg-emerald-600 dark:hover:bg-emerald-500"
            >
              {saving ? 'Saving…' : editing ? 'Save Changes' : 'Create Release'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={handleConfirmDelete}
        title="Delete mobile version?"
        description={
          deleting ? (
            <>
              Remove release <strong>v{deleting.version}</strong>? Users will no longer be evaluated
              against this version.
            </>
          ) : null
        }
        confirmLabel="Delete"
        busy={deleteBusy}
      />
    </div>
  );
}

function KpiCard({
  label,
  value,
  icon,
  tone,
}: {
  label: string;
  value: number;
  icon: React.ReactNode;
  tone: 'emerald' | 'sky' | 'amber' | 'rose';
}) {
  const toneClasses: Record<typeof tone, string> = {
    emerald: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
    sky: 'bg-sky-500/10 text-sky-600 dark:text-sky-400',
    amber: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
    rose: 'bg-rose-500/10 text-rose-600 dark:text-rose-400',
  };
  return (
    <div className="flex items-center justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-5 py-4">
      <div>
        <div className="text-xs font-medium text-[var(--text-muted)]">{label}</div>
        <div className="mt-1 text-2xl font-bold tracking-tight text-[var(--text-primary)]">
          {value}
        </div>
      </div>
      <div className={cn('flex h-10 w-10 items-center justify-center rounded-xl', toneClasses[tone])}>
        {icon}
      </div>
    </div>
  );
}
