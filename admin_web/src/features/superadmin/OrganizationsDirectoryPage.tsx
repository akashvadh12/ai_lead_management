'use client';

import {
  AlertTriangle,
  ArrowUpDown,
  Building2,
  ExternalLink,
  LogIn,
  PauseCircle,
  Pencil,
  PlayCircle,
  Plus,
  RefreshCw,
  RotateCcw,
  Shield,
  UserCog,
} from 'lucide-react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useId, useMemo, useRef, useState, type FormEvent } from 'react';

import {
  EmptyState,
  PageHeading,
  Panel,
  PanelTitle,
  StatusDot,
  formatDate,
} from '@/components/briefly/ui';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { Drawer, Modal } from '@/components/ui/modal';
import { useToast } from '@/components/ui/toast';
import { useOrg } from '@/features/organizations/useOrg';
import { apiGet, apiPatch, apiPost, apiRequest } from '@/lib/api/client';
import { cn } from '@/lib/utils';
import { ErrorBanner, PaginationFooter, TableSkeleton } from './SuperadminShared';

interface SuperOrgItem {
  id: string;
  name: string;
  slug: string;
  ownerId: string;
  plan: string;
  status: string;
  industry: string;
  website: string;
  memberCount: number;
  leadCount: number;
  meetingCount: number;
  usageLimits: { maxMembers?: number; maxLeads?: number };
  createdAt: string | null;
}

interface OrgMemberBrief {
  uid: string;
  name: string;
  email: string;
  role: string;
  status: string;
}

type SortKey = 'createdAt' | 'name' | 'memberCount' | 'leadCount' | 'meetingCount';

function QuotaCell({ used, max }: { used: number; max: number }) {
  const safeMax = Math.max(1, max);
  const pct = Math.min(100, Math.round((used / safeMax) * 100));
  const tone = pct >= 100 ? 'bg-red-500' : pct >= 85 ? 'bg-amber-500' : 'bg-[#2563eb]';
  return (
    <div className="min-w-[96px] space-y-1">
      <div className="flex items-center justify-between gap-2 font-mono text-xs tabular-nums">
        <span className={pct >= 95 ? 'font-semibold text-red-600 dark:text-red-400' : 'text-[var(--text-primary)]'}>
          {used}
        </span>
        <span className="text-[var(--text-muted)]">/ {max}</span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]" aria-hidden="true">
        <div className={cn('h-full rounded-full transition-all', tone)} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export function OrganizationsDirectoryPage() {
  const { inspectOrg } = useOrg();
  const { toast } = useToast();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const formId = useId();

  const [orgs, setOrgs] = useState<SuperOrgItem[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState(() => searchParams.get('q') ?? '');
  const [planFilter, setPlanFilter] = useState(() => searchParams.get('plan') ?? 'all');
  const [statusFilter, setStatusFilter] = useState(() => searchParams.get('status') ?? 'all');
  const [sortKey, setSortKey] = useState<SortKey>(
    () => (searchParams.get('sort') as SortKey) || 'createdAt',
  );
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>(
    () => (searchParams.get('dir') === 'asc' ? 'asc' : 'desc'),
  );

  // Sync filters to URL
  useEffect(() => {
    const params = new URLSearchParams();
    if (search.trim()) params.set('q', search.trim());
    if (planFilter !== 'all') params.set('plan', planFilter);
    if (statusFilter !== 'all') params.set('status', statusFilter);
    if (sortKey !== 'createdAt') params.set('sort', sortKey);
    if (sortDir !== 'desc') params.set('dir', sortDir);
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }, [search, planFilter, statusFilter, sortKey, sortDir, pathname, router]);

  // Create / Edit modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<SuperOrgItem | null>(null);
  const [name, setName] = useState('');
  const [ownerEmail, setOwnerEmail] = useState('');
  const [plan, setPlan] = useState('free');
  const [industry, setIndustry] = useState('');
  const [website, setWebsite] = useState('');
  const [maxMembers, setMaxMembers] = useState('25');
  const [maxLeads, setMaxLeads] = useState('5000');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Typed-name suspension / reactivation modal
  const [statusTarget, setStatusTarget] = useState<SuperOrgItem | null>(null);
  const [confirmNameInput, setConfirmNameInput] = useState('');
  const [statusBusy, setStatusBusy] = useState(false);

  // Organization Detail Drawer + Ownership Transfer
  const [detailOrg, setDetailOrg] = useState<SuperOrgItem | null>(null);
  const [detailMembers, setDetailMembers] = useState<OrgMemberBrief[]>([]);
  const [loadingMembers, setLoadingMembers] = useState(false);
  const [transferUid, setTransferUid] = useState('');
  const [transferBusy, setTransferBusy] = useState(false);

  const abortRef = useRef<AbortController | null>(null);

  const buildUrl = useCallback(
    (cursor?: string | null) => {
      const qs = new URLSearchParams({ limit: '50' });
      if (planFilter !== 'all') qs.set('plan', planFilter);
      if (statusFilter !== 'all') qs.set('status', statusFilter);
      if (cursor) qs.set('cursor', cursor);
      return `/superadmin/organizations?${qs.toString()}`;
    },
    [planFilter, statusFilter],
  );

  const load = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ items: SuperOrgItem[] }>(buildUrl(), {
        signal: controller.signal,
      });
      setOrgs(res.data.items ?? []);
      setNextCursor(res.meta.nextCursor ?? null);
    } catch (err) {
      if ((err as Error).name === 'AbortError') return;
      const msg = err instanceof Error ? err.message : 'Failed to load organizations';
      setError(msg);
    } finally {
      if (abortRef.current === controller) setLoading(false);
    }
  }, [buildUrl]);

  const loadMore = useCallback(async () => {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const res = await apiRequest<{ items: SuperOrgItem[] }>(buildUrl(nextCursor));
      setOrgs((prev) => {
        const seen = new Set(prev.map((o) => o.id));
        const extra = (res.data.items ?? []).filter((o) => !seen.has(o.id));
        return [...prev, ...extra];
      });
      setNextCursor(res.meta.nextCursor ?? null);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to load more organizations', 'error');
    } finally {
      setLoadingMore(false);
    }
  }, [nextCursor, loadingMore, buildUrl, toast]);

  useEffect(() => {
    void load();
    return () => abortRef.current?.abort();
  }, [load]);

  const openDetail = useCallback(
    async (org: SuperOrgItem) => {
      setDetailOrg(org);
      setTransferUid('');
      setDetailMembers([]);
      setLoadingMembers(true);
      try {
        const res = await apiGet<{ members: OrgMemberBrief[] }>(
          `/superadmin/organizations/${org.id}/access`,
        );
        setDetailMembers(res.members ?? []);
      } catch {
        setDetailMembers([]);
      } finally {
        setLoadingMembers(false);
      }
    },
    [],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = orgs.filter((o) => {
      if (!q) return true;
      return (
        o.name.toLowerCase().includes(q) ||
        o.slug.toLowerCase().includes(q) ||
        o.industry.toLowerCase().includes(q) ||
        o.id.toLowerCase().includes(q)
      );
    });
    const dir = sortDir === 'asc' ? 1 : -1;
    return [...list].sort((a, b) => {
      if (sortKey === 'name') return a.name.localeCompare(b.name) * dir;
      if (sortKey === 'memberCount') return (a.memberCount - b.memberCount) * dir;
      if (sortKey === 'leadCount') return (a.leadCount - b.leadCount) * dir;
      if (sortKey === 'meetingCount') return (a.meetingCount - b.meetingCount) * dir;
      const ta = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const tb = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return (ta - tb) * dir;
    });
  }, [orgs, search, sortKey, sortDir]);

  function toggleSort(key: SortKey) {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'name' ? 'asc' : 'desc');
    }
  }

  function openCreate() {
    setEditing(null);
    setName('');
    setOwnerEmail('');
    setPlan('free');
    setIndustry('');
    setWebsite('');
    setMaxMembers('25');
    setMaxLeads('5000');
    setFormError(null);
    setModalOpen(true);
  }

  function openEdit(org: SuperOrgItem) {
    setEditing(org);
    setName(org.name);
    setOwnerEmail('');
    setPlan(org.plan || 'free');
    setIndustry(org.industry || '');
    setWebsite(org.website || '');
    setMaxMembers(String(org.usageLimits?.maxMembers ?? 25));
    setMaxLeads(String(org.usageLimits?.maxLeads ?? 5000));
    setFormError(null);
    setModalOpen(true);
  }

  const parsedMaxMembers = Number.parseInt(maxMembers, 10);
  const parsedMaxLeads = Number.parseInt(maxLeads, 10);
  const quotaBelowCurrentMembers =
    editing && Number.isFinite(parsedMaxMembers) && parsedMaxMembers < editing.memberCount;
  const quotaBelowCurrentLeads =
    editing && Number.isFinite(parsedMaxLeads) && parsedMaxLeads < editing.leadCount;

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setFormError(null);

    if (!name.trim()) {
      setFormError('Organization name is required.');
      return;
    }
    if (!Number.isInteger(parsedMaxMembers) || parsedMaxMembers < 1 || parsedMaxMembers > 5000) {
      setFormError('Max members must be a whole number between 1 and 5,000.');
      return;
    }
    if (!Number.isInteger(parsedMaxLeads) || parsedMaxLeads < 1 || parsedMaxLeads > 500000) {
      setFormError('Max leads must be a whole number between 1 and 500,000.');
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        await apiPatch(`/superadmin/organizations/${editing.id}`, {
          name: name.trim(),
          plan,
          industry: industry.trim(),
          website: website.trim(),
          maxMembers: parsedMaxMembers,
          maxLeads: parsedMaxLeads,
        });
        toast('Organization updated', 'success');
      } else {
        await apiPost('/superadmin/organizations', {
          name: name.trim(),
          ownerEmail: ownerEmail.trim() || undefined,
          plan,
          status: 'active',
          industry: industry.trim(),
          website: website.trim(),
          maxMembers: parsedMaxMembers,
          maxLeads: parsedMaxLeads,
        });
        toast('Organization created', 'success');
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Save failed';
      setFormError(msg);
      toast(msg, 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmStatusToggle() {
    if (!statusTarget) return;
    const nextStatus = statusTarget.status === 'suspended' ? 'active' : 'suspended';
    setStatusBusy(true);
    try {
      await apiPatch(`/superadmin/organizations/${statusTarget.id}`, { status: nextStatus });
      toast(
        nextStatus === 'suspended'
          ? `Suspended "${statusTarget.name}"`
          : `Reactivated "${statusTarget.name}"`,
        'success',
      );
      setStatusTarget(null);
      setConfirmNameInput('');
      setDetailOrg(null);
      await load();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Status update failed', 'error');
    } finally {
      setStatusBusy(false);
    }
  }

  async function handleTransferOwnership() {
    if (!detailOrg || !transferUid) return;
    setTransferBusy(true);
    try {
      await apiPatch(`/superadmin/organizations/${detailOrg.id}`, {
        transferOwnerUid: transferUid,
      });
      toast('Organization ownership transferred', 'success');
      setTransferUid('');
      setDetailOrg(null);
      await load();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Ownership transfer failed', 'error');
    } finally {
      setTransferBusy(false);
    }
  }

  const hasFilters = Boolean(search.trim() || planFilter !== 'all' || statusFilter !== 'all');
  const suspending = statusTarget?.status !== 'suspended';

  return (
    <div className="space-y-5">
      <PageHeading
        title="Organizations"
        subtitle="Provision tenant workspaces, monitor quota utilization, manage lifecycle status, and inspect any organization."
        actions={
          <>
            <Button size="sm" variant="outline" onClick={() => void load()} disabled={loading}>
              <RefreshCw className={cn('h-3.5 w-3.5', loading && 'animate-spin')} />
              Refresh
            </Button>
            <Button size="sm" variant="solid" onClick={openCreate}>
              <Plus className="h-3.5 w-3.5" />
              New Organization
            </Button>
          </>
        }
      />

      {error ? <ErrorBanner title="Failed to load organizations" message={error} onRetry={() => void load()} /> : null}

      <div className="flex flex-wrap items-center gap-3">
        <div className="w-full sm:w-72">
          <Input
            aria-label="Search organizations"
            placeholder="Search org name, slug, industry, ID…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Select
          aria-label="Filter by plan"
          className="w-36"
          value={planFilter}
          onChange={(e) => setPlanFilter(e.target.value)}
        >
          <option value="all">All plans</option>
          <option value="free">Free</option>
          <option value="pro">Pro</option>
          <option value="enterprise">Enterprise</option>
        </Select>
        <Select
          aria-label="Filter by status"
          className="w-36"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="all">All statuses</option>
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
        </Select>
        {hasFilters && (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setSearch('');
              setPlanFilter('all');
              setStatusFilter('all');
            }}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Clear filters
          </Button>
        )}
      </div>

      {loading && orgs.length === 0 ? (
        <TableSkeleton rows={6} cols={7} />
      ) : !error && filtered.length === 0 ? (
        <EmptyState
          title={hasFilters ? 'No organizations match your filters' : 'No organizations yet'}
          body={
            hasFilters
              ? 'Try clearing your search or status/plan filters to see all tenants.'
              : 'Provision your first tenant organization to start managing workspaces.'
          }
          action={
            hasFilters ? (
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setSearch('');
                  setPlanFilter('all');
                  setStatusFilter('all');
                }}
              >
                Clear filters
              </Button>
            ) : (
              <Button size="sm" variant="solid" onClick={openCreate}>
                <Plus className="h-3.5 w-3.5" />
                New Organization
              </Button>
            )
          }
        />
      ) : (
        <Panel>
          <PanelTitle
            right={
              <span className="text-xs font-medium text-[var(--text-muted)] tabular-nums">
                {filtered.length} shown{nextCursor ? ' · more available' : ''}
              </span>
            }
          >
            <span className="inline-flex items-center gap-2">
              <Building2 className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
              Tenant Directory
            </span>
          </PanelTitle>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[var(--border-subtle)] text-xs uppercase text-[var(--text-muted)]">
                <tr>
                  <th className="py-2.5 pr-4">
                    <button
                      type="button"
                      onClick={() => toggleSort('name')}
                      className="inline-flex cursor-pointer items-center gap-1 hover:text-[var(--text-primary)]"
                    >
                      Organization <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="py-2.5 pr-4">Plan</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5 pr-4">
                    <button
                      type="button"
                      onClick={() => toggleSort('memberCount')}
                      className="inline-flex cursor-pointer items-center gap-1 hover:text-[var(--text-primary)]"
                    >
                      Members <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="py-2.5 pr-4">
                    <button
                      type="button"
                      onClick={() => toggleSort('leadCount')}
                      className="inline-flex cursor-pointer items-center gap-1 hover:text-[var(--text-primary)]"
                    >
                      Leads <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="py-2.5 pr-4">
                    <button
                      type="button"
                      onClick={() => toggleSort('meetingCount')}
                      className="inline-flex cursor-pointer items-center gap-1 hover:text-[var(--text-primary)]"
                    >
                      Sessions <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {filtered.map((org) => (
                  <tr key={org.id} className="hover:bg-[var(--bg-elevated)]/40">
                    <td className="py-3 pr-4">
                      <button
                        type="button"
                        onClick={() => void openDetail(org)}
                        className="max-w-[260px] cursor-pointer truncate text-left font-semibold text-[var(--text-primary)] hover:text-[var(--accent)] hover:underline"
                      >
                        {org.name}
                      </button>
                      <div className="flex items-center gap-2 text-[11px] text-[var(--text-muted)]">
                        {org.industry ? <span className="truncate">{org.industry}</span> : null}
                        <span className="font-mono">{org.slug}</span>
                      </div>
                    </td>
                    <td className="py-3 pr-4">
                      <Badge tone={org.plan === 'enterprise' ? 'brand' : 'neutral'} className="uppercase">
                        {org.plan}
                      </Badge>
                    </td>
                    <td className="py-3 pr-4">
                      <StatusDot status={org.status === 'suspended' ? 'blocked' : 'active'} />
                    </td>
                    <td className="py-3 pr-4">
                      <QuotaCell used={org.memberCount} max={org.usageLimits?.maxMembers ?? 25} />
                    </td>
                    <td className="py-3 pr-4">
                      <QuotaCell used={org.leadCount} max={org.usageLimits?.maxLeads ?? 5000} />
                    </td>
                    <td className="py-3 pr-4 font-mono text-xs text-[var(--text-muted)] tabular-nums">
                      {org.meetingCount}
                    </td>
                    <td className="py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => router.push(`/admin/access?org=${encodeURIComponent(org.id)}`)}
                        >
                          <Shield className="h-3.5 w-3.5" />
                          Access
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => openEdit(org)}>
                          <Pencil className="h-3.5 w-3.5" />
                          Edit
                        </Button>
                        <Button
                          size="sm"
                          variant="solid"
                          onClick={() => {
                            inspectOrg(org.id, '/admin/organizations');
                            router.push('/');
                          }}
                        >
                          <LogIn className="h-3.5 w-3.5" />
                          Inspect Org
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <PaginationFooter
            count={filtered.length}
            label="organizations"
            hasMore={Boolean(nextCursor)}
            loadingMore={loadingMore}
            onLoadMore={() => void loadMore()}
          />
        </Panel>
      )}

      {/* Create / Edit Profile & Quota Modal (suspension separated into danger dialog) */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit ${editing.name}` : 'Create Organization'}
        subtitle="Configure tenant profile, subscription plan, and hard resource quotas."
      >
        <form onSubmit={handleSave} className="space-y-4">
          {formError ? (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
            >
              {formError}
            </div>
          ) : null}

          <div className="space-y-1">
            <label htmlFor={`${formId}-name`} className="text-xs font-medium text-[var(--text-muted)]">
              Organization Name *
            </label>
            <Input
              id={`${formId}-name`}
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Acme Digital"
            />
          </div>

          {!editing && (
            <div className="space-y-1">
              <label htmlFor={`${formId}-owner`} className="text-xs font-medium text-[var(--text-muted)]">
                Owner Email (leave blank to own yourself)
              </label>
              <Input
                id={`${formId}-owner`}
                type="email"
                value={ownerEmail}
                onChange={(e) => setOwnerEmail(e.target.value)}
                placeholder="founder@client.com"
              />
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label htmlFor={`${formId}-plan`} className="text-xs font-medium text-[var(--text-muted)]">
                Subscription Plan
              </label>
              <Select id={`${formId}-plan`} value={plan} onChange={(e) => setPlan(e.target.value)}>
                <option value="free">Free</option>
                <option value="pro">Pro</option>
                <option value="enterprise">Enterprise</option>
              </Select>
            </div>
            <div className="space-y-1">
              <label htmlFor={`${formId}-industry`} className="text-xs font-medium text-[var(--text-muted)]">
                Industry
              </label>
              <Input
                id={`${formId}-industry`}
                value={industry}
                onChange={(e) => setIndustry(e.target.value)}
                placeholder="Software Agency"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label htmlFor={`${formId}-website`} className="text-xs font-medium text-[var(--text-muted)]">
              Website
            </label>
            <Input
              id={`${formId}-website`}
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              placeholder="https://acme.example"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label htmlFor={`${formId}-max-members`} className="text-xs font-medium text-[var(--text-muted)]">
                Max Members {editing ? `(currently ${editing.memberCount})` : ''}
              </label>
              <Input
                id={`${formId}-max-members`}
                type="number"
                min={1}
                max={5000}
                value={maxMembers}
                onChange={(e) => setMaxMembers(e.target.value)}
              />
              <p className="text-[11px] text-[var(--text-muted)]">Hard limit enforced on new member invites.</p>
              {quotaBelowCurrentMembers ? (
                <p className="text-[11px] font-medium text-amber-600 dark:text-amber-400">
                  Below current usage ({editing.memberCount} members). Existing members stay active, new invites block.
                </p>
              ) : null}
            </div>
            <div className="space-y-1">
              <label htmlFor={`${formId}-max-leads`} className="text-xs font-medium text-[var(--text-muted)]">
                Max Leads {editing ? `(currently ${editing.leadCount})` : ''}
              </label>
              <Input
                id={`${formId}-max-leads`}
                type="number"
                min={1}
                max={500000}
                value={maxLeads}
                onChange={(e) => setMaxLeads(e.target.value)}
              />
              <p className="text-[11px] text-[var(--text-muted)]">Hard limit enforced on new lead creation.</p>
              {quotaBelowCurrentLeads ? (
                <p className="text-[11px] font-medium text-amber-600 dark:text-amber-400">
                  Below current usage ({editing.leadCount} leads). New lead creation will be blocked.
                </p>
              ) : null}
            </div>
          </div>

          {editing ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 px-3.5 py-3">
              <div>
                <p className="text-xs font-semibold text-[var(--text-primary)]">
                  Tenant Status: {editing.status === 'suspended' ? 'Suspended' : 'Active'}
                </p>
                <p className="text-[11px] text-[var(--text-muted)]">
                  Lifecycle status changes require explicit confirmation.
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                variant={editing.status === 'suspended' ? 'outline' : 'destructive'}
                onClick={() => {
                  setModalOpen(false);
                  setConfirmNameInput('');
                  setStatusTarget(editing);
                }}
              >
                {editing.status === 'suspended' ? (
                  <>
                    <PlayCircle className="h-3.5 w-3.5" /> Reactivate Org
                  </>
                ) : (
                  <>
                    <PauseCircle className="h-3.5 w-3.5" /> Suspend Org…
                  </>
                )}
              </Button>
            </div>
          ) : null}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="solid" disabled={saving}>
              {saving ? 'Saving…' : editing ? 'Save Changes' : 'Create Organization'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Typed-Name Suspension / Reactivation Confirmation Modal */}
      <Modal
        open={Boolean(statusTarget)}
        onClose={() => {
          setStatusTarget(null);
          setConfirmNameInput('');
        }}
        title={suspending ? `Suspend ${statusTarget?.name ?? 'organization'}?` : `Reactivate ${statusTarget?.name ?? 'organization'}?`}
        subtitle={
          suspending
            ? 'Suspending blocks workspace access and API writes for all active members until reactivated.'
            : 'Reactivating restores normal workspace and API access for all active members.'
        }
        maxWidth="max-w-md"
      >
        {statusTarget ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-amber-300/60 bg-amber-50/80 p-3 text-xs text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200">
              <div className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <div>
                  <p className="font-semibold">
                    Impact: {statusTarget.memberCount} member{statusTarget.memberCount === 1 ? '' : 's'} ·{' '}
                    {statusTarget.leadCount} leads · {statusTarget.meetingCount} sessions
                  </p>
                  <p className="mt-0.5 opacity-90">
                    This action is recorded in the platform audit log.
                  </p>
                </div>
              </div>
            </div>

            {suspending ? (
              <div className="space-y-1">
                <label htmlFor={`${formId}-confirm-suspend`} className="text-xs font-medium text-[var(--text-muted)]">
                  Type <strong className="font-semibold text-[var(--text-primary)]">{statusTarget.name}</strong> to confirm suspension
                </label>
                <Input
                  id={`${formId}-confirm-suspend`}
                  value={confirmNameInput}
                  onChange={(e) => setConfirmNameInput(e.target.value)}
                  placeholder={statusTarget.name}
                  autoFocus
                />
              </div>
            ) : null}

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setStatusTarget(null);
                  setConfirmNameInput('');
                }}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant={suspending ? 'destructive' : 'solid'}
                disabled={statusBusy || (suspending && confirmNameInput.trim() !== statusTarget.name)}
                onClick={() => void handleConfirmStatusToggle()}
              >
                {statusBusy ? 'Updating…' : suspending ? 'Suspend Organization' : 'Reactivate Organization'}
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>

      {/* Organization Detail & Governance Drawer */}
      <Drawer
        open={Boolean(detailOrg)}
        onClose={() => setDetailOrg(null)}
        title={detailOrg?.name ?? 'Organization'}
        subtitle={detailOrg ? `${detailOrg.slug} · Created ${formatDate(detailOrg.createdAt)}` : undefined}
        widthClass="max-w-lg"
      >
        {detailOrg ? (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={detailOrg.plan === 'enterprise' ? 'brand' : 'neutral'} className="uppercase">
                {detailOrg.plan}
              </Badge>
              <StatusDot status={detailOrg.status === 'suspended' ? 'blocked' : 'active'} />
              {detailOrg.industry ? <Badge tone="neutral">{detailOrg.industry}</Badge> : null}
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant="solid"
                onClick={() => {
                  inspectOrg(detailOrg.id, '/admin/organizations');
                  router.push('/');
                }}
              >
                <LogIn className="h-3.5 w-3.5" />
                Inspect Org
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => router.push(`/admin/access?org=${encodeURIComponent(detailOrg.id)}`)}
              >
                <Shield className="h-3.5 w-3.5" />
                Access Control
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  const target = detailOrg;
                  setDetailOrg(null);
                  openEdit(target);
                }}
              >
                <Pencil className="h-3.5 w-3.5" />
                Edit Profile &amp; Quotas
              </Button>
            </div>

            <div className="grid gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/30 p-4 text-xs sm:grid-cols-2">
              <div>
                <div className="text-[var(--text-muted)]">Organization ID</div>
                <div className="mt-0.5 break-all font-mono text-[11px] text-[var(--text-primary)]">{detailOrg.id}</div>
              </div>
              <div>
                <div className="text-[var(--text-muted)]">Website</div>
                <div className="mt-0.5">
                  {detailOrg.website ? (
                    <a
                      href={detailOrg.website.startsWith('http') ? detailOrg.website : `https://${detailOrg.website}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-[var(--accent)] hover:underline"
                    >
                      {detailOrg.website} <ExternalLink className="h-3 w-3" />
                    </a>
                  ) : (
                    <span className="text-[var(--text-muted)]">—</span>
                  )}
                </div>
              </div>
              <div>
                <div className="mb-1 text-[var(--text-muted)]">Member Quota</div>
                <QuotaCell used={detailOrg.memberCount} max={detailOrg.usageLimits?.maxMembers ?? 25} />
              </div>
              <div>
                <div className="mb-1 text-[var(--text-muted)]">Lead Quota</div>
                <QuotaCell used={detailOrg.leadCount} max={detailOrg.usageLimits?.maxLeads ?? 5000} />
              </div>
            </div>

            {/* Ownership Transfer */}
            <div className="space-y-2.5 rounded-2xl border border-[var(--border-subtle)] p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
                <UserCog className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
                Transfer Ownership
              </div>
              <p className="text-xs text-[var(--text-muted)]">
                Promotes the selected member to Owner with full permissions and demotes the current owner to Admin.
              </p>
              {loadingMembers ? (
                <p className="text-xs text-[var(--text-muted)]">Loading members…</p>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <Select
                    aria-label="Select new owner"
                    className="min-w-[200px] flex-1"
                    value={transferUid}
                    onChange={(e) => setTransferUid(e.target.value)}
                  >
                    <option value="">Choose a member…</option>
                    {detailMembers
                      .filter((m) => m.uid !== detailOrg.ownerId && m.status === 'active')
                      .map((m) => (
                        <option key={m.uid} value={m.uid}>
                          {m.name} ({m.email}) — {m.role}
                        </option>
                      ))}
                  </Select>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={!transferUid || transferBusy}
                    onClick={() => void handleTransferOwnership()}
                  >
                    {transferBusy ? 'Transferring…' : 'Transfer'}
                  </Button>
                </div>
              )}
            </div>

            {/* Lifecycle Danger Zone */}
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-red-200/70 bg-red-50/40 p-4 dark:border-red-900/50 dark:bg-red-950/20">
              <div>
                <p className="text-xs font-semibold text-red-700 dark:text-red-300">
                  {detailOrg.status === 'suspended' ? 'Restore Workspace' : 'Suspend Workspace'}
                </p>
                <p className="text-[11px] text-[var(--text-muted)]">
                  {detailOrg.status === 'suspended'
                    ? 'Re-enable workspace access for all members.'
                    : 'Immediately blocks workspace access until reactivated.'}
                </p>
              </div>
              <Button
                size="sm"
                variant={detailOrg.status === 'suspended' ? 'outline' : 'destructive'}
                onClick={() => {
                  setConfirmNameInput('');
                  setStatusTarget(detailOrg);
                }}
              >
                {detailOrg.status === 'suspended' ? 'Reactivate' : 'Suspend…'}
              </Button>
            </div>
          </div>
        ) : null}
      </Drawer>
    </div>
  );
}
