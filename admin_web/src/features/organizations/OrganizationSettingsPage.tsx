'use client';

import { Building2, Save } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Textarea } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { apiPatch } from '@/lib/api/client';
import { notifySql } from '@/lib/sqlSync';
import { useOrg } from './useOrg';

export function OrganizationSettingsPage() {
  const { activeOrgId, organization, can } = useOrg();
  const { toast } = useToast();

  const [name, setName] = useState('');
  const [industry, setIndustry] = useState('');
  const [website, setWebsite] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!organization) return;
    setName(organization.name ?? '');
    setIndustry(organization.industry ?? '');
    setWebsite(organization.website ?? '');
    setPhone(organization.phone ?? '');
    setAddress(organization.address ?? '');
    setDescription(organization.description ?? '');
  }, [organization]);

  const canEdit = can('organization.manage');

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (!activeOrgId || !canEdit || !name.trim()) return;
    setSaving(true);
    try {
      await apiPatch(`/organizations/${activeOrgId}`, {
        name: name.trim(),
        industry: industry.trim(),
        website: website.trim(),
        phone: phone.trim(),
        address: address.trim(),
        description: description.trim(),
      });
      notifySql('organizations');
      toast('Organization profile saved', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not update organization', 'error');
    } finally {
      setSaving(false);
    }
  }

  const maxMembers = organization?.usageLimits?.maxMembers ?? 25;
  const maxLeads = organization?.usageLimits?.maxLeads ?? 5000;
  const memberCount = organization?.memberCount ?? 1;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-[var(--text-primary)]">Organization Settings</h1>
        <p className="text-sm text-[var(--text-muted)]">
          Workspace profile, subscription plan, and usage limits.
        </p>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Building2 className="h-4 w-4 text-brand" />
              Organization Profile
            </CardTitle>
            <CardDescription>ID: {organization?.id || '—'}</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1 sm:col-span-2">
                  <label htmlFor="org-name" className="text-xs font-medium text-[var(--text-muted)]">Organization Name *</label>
                  <Input
                    required
                    disabled={!canEdit}
                    id="org-name" value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="org-industry" className="text-xs font-medium text-[var(--text-muted)]">Industry</label>
                  <Input id="org-industry" disabled={!canEdit} value={industry} onChange={(e) => setIndustry(e.target.value)} />
                </div>
                <div className="space-y-1">
                  <label htmlFor="org-website" className="text-xs font-medium text-[var(--text-muted)]">Website</label>
                  <Input id="org-website" disabled={!canEdit} value={website} onChange={(e) => setWebsite(e.target.value)} />
                </div>
                <div className="space-y-1">
                  <label htmlFor="org-phone" className="text-xs font-medium text-[var(--text-muted)]">Phone</label>
                  <Input id="org-phone" disabled={!canEdit} value={phone} onChange={(e) => setPhone(e.target.value)} />
                </div>
                <div className="space-y-1">
                  <label htmlFor="org-address" className="text-xs font-medium text-[var(--text-muted)]">Address</label>
                  <Input id="org-address" disabled={!canEdit} value={address} onChange={(e) => setAddress(e.target.value)} />
                </div>
              </div>
              <div className="space-y-1">
                <label htmlFor="org-description" className="text-xs font-medium text-[var(--text-muted)]">Description</label>
                <Textarea
                  id="org-description"
                  disabled={!canEdit}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>
              {canEdit && (
                <Button type="submit" disabled={saving}>
                  <Save className="h-3.5 w-3.5" />
                  {saving ? 'Saving…' : 'Save Changes'}
                </Button>
              )}
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Plan &amp; Quotas</CardTitle>
            <CardDescription>Managed at platform level by Superadmin</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-[var(--text-muted)]">Current Plan</span>
              <Badge tone="brand" className="uppercase">
                {organization?.plan || 'free'}
              </Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[var(--text-muted)]">Status</span>
              <Badge tone={organization?.status === 'suspended' ? 'danger' : 'success'}>
                {organization?.status || 'active'}
              </Badge>
            </div>
            <div className="space-y-1.5 border-t border-[var(--border-subtle)] pt-3">
              <div className="flex justify-between text-xs">
                <span className="text-[var(--text-muted)]">Members</span>
                <span className="font-mono font-semibold text-[var(--text-primary)]">
                  {memberCount} / {maxMembers}
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-[var(--bg-elevated)]">
                <div
                  className="brand-gradient h-full rounded-full"
                  style={{ width: `${Math.min(100, Math.round((memberCount / maxMembers) * 100))}%` }}
                />
              </div>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-[var(--text-muted)]">Lead Limit</span>
              <span className="font-mono font-semibold text-[var(--text-primary)]">{maxLeads.toLocaleString()}</span>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
