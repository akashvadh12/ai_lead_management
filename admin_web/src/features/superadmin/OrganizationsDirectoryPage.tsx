'use client';

import { Building2, LogIn, Pencil, Plus, RefreshCw, RotateCcw, Shield } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Select } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { PageLoader } from '@/components/ui/page-loader';
import { useToast } from '@/components/ui/toast';
import { useOrg } from '@/features/organizations/useOrg';
import { apiGet, apiPatch, apiPost } from '@/lib/api/client';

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

export function OrganizationsDirectoryPage() {
  const { inspectOrg } = useOrg();
  const { toast } = useToast();
  const router = useRouter();

  const [orgs, setOrgs] = useState<SuperOrgItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [planFilter, setPlanFilter] = useState('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<SuperOrgItem | null>(null);
  const [name, setName] = useState('');
  const [ownerEmail, setOwnerEmail] = useState('');
  const [plan, setPlan] = useState('free');
  const [status, setStatus] = useState('active');
  const [industry, setIndustry] = useState('');
  const [maxMembers, setMaxMembers] = useState('25');
  const [maxLeads, setMaxLeads] = useState('5000');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiGet<{ items: SuperOrgItem[] }>('/superadmin/organizations?limit=200');
      setOrgs(res.items ?? []);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to load organizations', 'error');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orgs.filter((o) => {
      if (planFilter !== 'all' && o.plan !== planFilter) return false;
      if (!q) return true;
      return (
        o.name.toLowerCase().includes(q) ||
        o.industry.toLowerCase().includes(q) ||
        o.id.toLowerCase().includes(q)
      );
    });
  }, [orgs, search, planFilter]);

  function openCreate() {
    setEditing(null);
    setName('');
    setOwnerEmail('');
    setPlan('free');
    setStatus('active');
    setIndustry('');
    setMaxMembers('25');
    setMaxLeads('5000');
    setModalOpen(true);
  }

  function openEdit(org: SuperOrgItem) {
    setEditing(org);
    setName(org.name);
    setOwnerEmail('');
    setPlan(org.plan || 'free');
    setStatus(org.status || 'active');
    setIndustry(org.industry || '');
    setMaxMembers(String(org.usageLimits?.maxMembers ?? 25));
    setMaxLeads(String(org.usageLimits?.maxLeads ?? 5000));
    setModalOpen(true);
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await apiPatch(`/superadmin/organizations/${editing.id}`, {
          name: name.trim(),
          plan,
          status,
          industry: industry.trim(),
          maxMembers: Number(maxMembers) || 25,
          maxLeads: Number(maxLeads) || 5000,
        });
        toast('Organization updated', 'success');
      } else {
        await apiPost('/superadmin/organizations', {
          name: name.trim(),
          ownerEmail: ownerEmail.trim() || undefined,
          plan,
          status,
          industry: industry.trim(),
          maxMembers: Number(maxMembers) || 25,
          maxLeads: Number(maxLeads) || 5000,
        });
        toast('Organization created', 'success');
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Save failed', 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">Organizations</h1>
          <p className="text-sm text-[var(--text-muted)]">
            Create tenant organizations, tune subscription plans &amp; quotas, or enter any workspace.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" onClick={() => void load()} disabled={loading}>
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Button size="sm" onClick={openCreate}>
            <Plus className="h-3.5 w-3.5" />
            New Organization
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="w-full sm:w-72">
          <Input
            placeholder="Search org name, industry, ID…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Select className="w-40" value={planFilter} onChange={(e) => setPlanFilter(e.target.value)}>
          <option value="all">All plans</option>
          <option value="free">Free</option>
          <option value="pro">Pro</option>
          <option value="enterprise">Enterprise</option>
        </Select>
        {(search || planFilter !== 'all') && (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setSearch('');
              setPlanFilter('all');
            }}
          >
            <RotateCcw className="h-3.5 w-3.5" /> Clear filters
          </Button>
        )}
      </div>

      {loading && orgs.length === 0 ? (
        <PageLoader sublabel="Loading organizations directory" />
      ) : (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Building2 className="h-4 w-4 text-brand" />
            All Organizations ({filtered.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[var(--border-subtle)] text-xs uppercase text-[var(--text-muted)]">
              <tr>
                <th className="py-2 pr-4">Organization</th>
                <th className="py-2 pr-4">Plan</th>
                <th className="py-2 pr-4">Status</th>
                <th className="py-2 pr-4">Members</th>
                <th className="py-2 pr-4">Leads</th>
                <th className="py-2 pr-4">Meetings</th>
                <th className="py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {filtered.map((org) => (
                <tr key={org.id} className="hover:bg-[var(--bg-elevated)]/40">
                  <td className="py-3 pr-4">
                    <div className="font-semibold text-[var(--text-primary)]">{org.name}</div>
                    <div className="font-mono text-[11px] text-[var(--text-muted)]">{org.id}</div>
                  </td>
                  <td className="py-3 pr-4">
                    <Badge tone="brand" className="uppercase">
                      {org.plan}
                    </Badge>
                  </td>
                  <td className="py-3 pr-4">
                    <Badge tone={org.status === 'suspended' ? 'danger' : 'success'}>{org.status}</Badge>
                  </td>
                  <td className="py-3 pr-4 font-mono text-xs text-[var(--text-muted)]">
                    {org.memberCount} / {org.usageLimits?.maxMembers ?? 25}
                  </td>
                  <td className="py-3 pr-4 font-mono text-xs text-[var(--text-muted)]">
                    {org.leadCount} / {org.usageLimits?.maxLeads ?? 5000}
                  </td>
                  <td className="py-3 pr-4 font-mono text-xs text-[var(--text-muted)]">{org.meetingCount}</td>
                  <td className="py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => router.push(`/admin/access?org=${encodeURIComponent(org.id)}`)}
                      >
                        <Shield className="h-3.5 w-3.5" /> Access
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => openEdit(org)}>
                        <Pencil className="h-3.5 w-3.5" /> Plan &amp; Limits
                      </Button>
                      <Button
                        size="sm"
                        onClick={() => {
                          inspectOrg(org.id);
                          router.push('/');
                        }}
                      >
                        <LogIn className="h-3.5 w-3.5" /> Enter Org
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
              {!loading && filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-[var(--text-muted)]">
                    No organizations match your filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit ${editing.name}` : 'Create Organization'}
        subtitle="Configure organization profile, tier, status, and resource quotas."
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--text-muted)]">Organization Name *</label>
            <Input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Acme Digital" />
          </div>
          {!editing && (
            <div className="space-y-1">
              <label className="text-xs font-medium text-[var(--text-muted)]">
                Owner Email (leave blank to own yourself)
              </label>
              <Input
                type="email"
                value={ownerEmail}
                onChange={(e) => setOwnerEmail(e.target.value)}
                placeholder="founder@client.com"
              />
            </div>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label className="text-xs font-medium text-[var(--text-muted)]">Plan</label>
              <Select value={plan} onChange={(e) => setPlan(e.target.value)}>
                <option value="free">Free</option>
                <option value="pro">Pro</option>
                <option value="enterprise">Enterprise</option>
              </Select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-[var(--text-muted)]">Status</label>
              <Select value={status} onChange={(e) => setStatus(e.target.value)}>
                <option value="active">Active</option>
                <option value="suspended">Suspended</option>
              </Select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-[var(--text-muted)]">Max Members</label>
              <Input
                type="number"
                min="1"
                value={maxMembers}
                onChange={(e) => setMaxMembers(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-[var(--text-muted)]">Max Leads</label>
              <Input type="number" min="1" value={maxLeads} onChange={(e) => setMaxLeads(e.target.value)} />
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--text-muted)]">Industry</label>
            <Input value={industry} onChange={(e) => setIndustry(e.target.value)} placeholder="Software Agency" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving…' : editing ? 'Save Changes' : 'Create Organization'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
