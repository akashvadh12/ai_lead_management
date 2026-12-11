'use client';

import {
  Activity, ArrowRight, Building2, Check, CreditCard, LockKeyhole, Save, Settings2, Sparkles, Users,
} from 'lucide-react';
import Link from 'next/link';
import { updateProfile } from 'firebase/auth';
import { useEffect, useState, type FormEvent } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Textarea } from '@/components/ui/input';
import { SlidingTabs, type SlidingTabItem } from '@/components/ui/sliding-tabs';
import { useAuth } from '@/features/auth/useAuth';
import { useToast } from '@/components/ui/toast';
import { apiGet, apiPatch } from '@/lib/api/client';
import { notifySql } from '@/lib/sqlSync';
import { cn } from '@/lib/utils';
import { useOrg } from './useOrg';

type SettingsTab = 'general' | 'ai' | 'billing' | 'administration';
type MyProfile = { profile?: { name?: string; email?: string; phone?: string } | null };

const SETTINGS_TABS: SlidingTabItem<SettingsTab>[] = [
  { id: 'general', label: 'General Profile', icon: <Building2 className="h-3.5 w-3.5" /> },
  { id: 'ai', label: 'AI & Lead Rules', icon: <Sparkles className="h-3.5 w-3.5" /> },
  { id: 'billing', label: 'Billing & Quotas', icon: <CreditCard className="h-3.5 w-3.5" /> },
  { id: 'administration', label: 'Administration', icon: <Settings2 className="h-3.5 w-3.5" /> },
];

function SectionLink({ href, icon, title, description }: { href: string; icon: React.ReactNode; title: string; description: string }) {
  return <Link href={href} className="group flex items-center gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md hover:shadow-blue-500/5">
    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300">{icon}</span>
    <span className="min-w-0 flex-1"><span className="block text-sm font-semibold text-[var(--text-primary)]">{title}</span><span className="mt-0.5 block text-xs text-[var(--text-muted)]">{description}</span></span>
    <ArrowRight className="h-4 w-4 shrink-0 text-[var(--text-muted)] transition-transform group-hover:translate-x-0.5 group-hover:text-blue-600" />
  </Link>;
}

function QuotaMeter({ label, used, limit }: { label: string; used: number; limit: number }) {
  const percent = limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0;
  return <div className="space-y-1.5">
    <div className="flex items-center justify-between gap-3 text-xs"><span className="text-[var(--text-secondary)]">{label}</span><span className="font-mono font-semibold text-[var(--text-primary)]">{used.toLocaleString()} / {limit.toLocaleString()}</span></div>
    <div className="h-1.5 overflow-hidden rounded-full bg-[var(--bg-elevated)]"><div className={cn('h-full rounded-full transition-[width] duration-500', percent >= 90 ? 'bg-amber-500' : 'bg-blue-600')} style={{ width: `${percent}%` }} /></div>
  </div>;
}

export function OrganizationSettingsPage() {
  const { user } = useAuth();
  const { activeOrgId, organization, member, can } = useOrg();
  const { toast } = useToast();
  const [tab, setTab] = useState<SettingsTab>('general');

  const [orgDraft, setOrgDraft] = useState<{ orgId: string; values: { name: string; industry: string; website: string; phone: string; address: string; description: string } } | null>(null);
  const [orgSaving, setOrgSaving] = useState(false);

  const [managerDraft, setManagerDraft] = useState<{ uid: string; name: string; email: string; phone: string } | null>(null);
  const [managerSaving, setManagerSaving] = useState(false);

  const orgValues = orgDraft?.orgId === activeOrgId ? orgDraft.values : {
    name: organization?.name ?? '', industry: organization?.industry ?? '', website: organization?.website ?? '',
    phone: organization?.phone ?? '', address: organization?.address ?? '', description: organization?.description ?? '',
  };
  const { name, industry, website, phone, address, description } = orgValues;
  function setOrgField(field: keyof typeof orgValues, value: string) {
    setOrgDraft({ orgId: activeOrgId ?? '', values: { ...orgValues, [field]: value } });
  }

  const managerValues = managerDraft?.uid === user?.uid
    ? managerDraft
    : { uid: user?.uid ?? '', name: user?.displayName ?? '', email: user?.email ?? '', phone: '' };
  const { name: managerName, email: managerEmail, phone: managerPhone } = managerValues;

  useEffect(() => {
    let current = true;
    if (!user) return () => { current = false; };
    void apiGet<MyProfile>('/me').then((profile) => {
      if (!current) return;
      setManagerDraft((current) => current?.uid === user.uid ? current : { uid: user.uid, name: profile.profile?.name ?? user.displayName ?? '', email: profile.profile?.email ?? user.email ?? '', phone: profile.profile?.phone ?? '' });
    }).catch(() => undefined);
    return () => { current = false; };
  }, [user]);

  const canEdit = can('organization.manage');
  const maxMembers = organization?.usageLimits?.maxMembers ?? 25;
  const maxLeads = organization?.usageLimits?.maxLeads ?? 5000;
  const memberCount = organization?.memberCount ?? 0;

  async function handleOrganizationSave(event: FormEvent) {
    event.preventDefault();
    if (!activeOrgId || !canEdit || !name.trim()) return;
    setOrgSaving(true);
    try {
      await apiPatch(`/organizations/${activeOrgId}`, {
        name: orgValues.name.trim(), industry: orgValues.industry.trim(), website: orgValues.website.trim(),
        phone: orgValues.phone.trim(), address: orgValues.address.trim(), description: orgValues.description.trim(),
      });
      notifySql('organizations');
      toast('Organization profile saved', 'success');
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Could not update organization', 'error');
    } finally { setOrgSaving(false); }
  }

  async function handleManagerSave(event: FormEvent) {
    event.preventDefault();
    if (!user || !managerName.trim()) return;
    setManagerSaving(true);
    try {
      await apiPatch('/me/preferences', { name: managerName.trim(), phone: managerPhone.trim() });
      await updateProfile(user, { displayName: managerName.trim() });
      setManagerDraft({ ...managerValues, name: managerName.trim(), phone: managerPhone.trim() });
      notifySql('profile');
      toast('Manager profile updated', 'success');
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Could not update manager profile', 'error');
    } finally { setManagerSaving(false); }
  }

  return <div className="mx-auto w-full max-w-[1500px] space-y-5 pb-12">
    <header>
      <div className="mb-1 flex flex-wrap items-center gap-2.5">
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">Organization Settings</h1>
        {organization && <Badge tone={organization.status === 'suspended' ? 'danger' : 'success'}>{organization.status ?? 'active'}</Badge>}
      </div>
      <p className="max-w-3xl text-sm text-[var(--text-muted)]">Manage {organization?.name ?? 'your workspace'} profile, AI configuration, quotas, and administrator access.</p>
    </header>

    <SlidingTabs items={SETTINGS_TABS} value={tab} onChange={setTab} ariaLabel="Organization settings sections" className="w-full sm:w-fit" />

    {tab === 'general' && <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.65fr)_minmax(280px,0.8fr)]">
      <div className="space-y-4">
        <Card>
          <CardHeader className="pb-3"><CardTitle className="flex items-center gap-2"><Users className="h-4 w-4 text-brand" />Managing account</CardTitle><CardDescription>These details belong to the account you are signed in with and apply across your workspaces. Email changes are managed by your login provider.</CardDescription></CardHeader>
          <CardContent>
            <form onSubmit={handleManagerSave} className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5"><label htmlFor="manager-name" className="text-xs font-medium text-[var(--text-secondary)]">Manager name</label><Input id="manager-name" required maxLength={120} value={managerName} onChange={(event) => setManagerDraft({ ...managerValues, name: event.target.value })} /></div>
              <div className="space-y-1.5"><label htmlFor="manager-email" className="text-xs font-medium text-[var(--text-secondary)]">Manager email</label><Input id="manager-email" value={managerEmail} readOnly className="bg-[var(--bg-elevated)]/50" /></div>
              <div className="space-y-1.5"><label htmlFor="manager-phone" className="text-xs font-medium text-[var(--text-secondary)]">Manager phone</label><Input id="manager-phone" type="tel" maxLength={40} value={managerPhone} onChange={(event) => setManagerDraft({ ...managerValues, phone: event.target.value })} /></div>
              <div className="flex items-end"><Button type="submit" size="sm" disabled={managerSaving || !managerName.trim()}><Save className="h-3.5 w-3.5" />{managerSaving ? 'Saving…' : 'Save manager details'}</Button></div>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3"><CardTitle className="flex items-center gap-2"><Building2 className="h-4 w-4 text-brand" />Organization profile</CardTitle><CardDescription>Workspace contact information and public profile details.</CardDescription></CardHeader>
          <CardContent>
            <form onSubmit={handleOrganizationSave} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5"><label htmlFor="org-name" className="text-xs font-medium text-[var(--text-secondary)]">Organization name *</label><Input id="org-name" required disabled={!canEdit} maxLength={100} value={name} onChange={(event) => setOrgField('name', event.target.value)} /></div>
                <div className="space-y-1.5"><label htmlFor="org-industry" className="text-xs font-medium text-[var(--text-secondary)]">Industry</label><Input id="org-industry" disabled={!canEdit} maxLength={100} value={industry} onChange={(event) => setOrgField('industry', event.target.value)} /></div>
                <div className="space-y-1.5"><label htmlFor="org-website" className="text-xs font-medium text-[var(--text-secondary)]">Website</label><Input id="org-website" type="url" disabled={!canEdit} maxLength={200} value={website} onChange={(event) => setOrgField('website', event.target.value)} /></div>
                <div className="space-y-1.5"><label htmlFor="org-phone" className="text-xs font-medium text-[var(--text-secondary)]">Organization phone</label><Input id="org-phone" type="tel" disabled={!canEdit} maxLength={30} value={phone} onChange={(event) => setOrgField('phone', event.target.value)} /></div>
                <div className="space-y-1.5 sm:col-span-2"><label htmlFor="org-address" className="text-xs font-medium text-[var(--text-secondary)]">Business address</label><Input id="org-address" disabled={!canEdit} maxLength={300} value={address} onChange={(event) => setOrgField('address', event.target.value)} /></div>
              </div>
              <div className="space-y-1.5"><label htmlFor="org-description" className="text-xs font-medium text-[var(--text-secondary)]">Description</label><Textarea id="org-description" disabled={!canEdit} maxLength={1000} value={description} onChange={(event) => setOrgField('description', event.target.value)} /></div>
              {canEdit && <div className="flex justify-end"><Button type="submit" disabled={orgSaving || !name.trim()}><Save className="h-3.5 w-3.5" />{orgSaving ? 'Saving…' : 'Save organization profile'}</Button></div>}
              {!canEdit && <p className="text-xs text-[var(--text-muted)]">You need organization management permission to edit this profile.</p>}
            </form>
          </CardContent>
        </Card>
      </div>

      <div className="space-y-4">
        <Card>
          <CardHeader className="pb-3"><div className="flex items-center justify-between gap-2"><CardTitle className="flex items-center gap-2"><CreditCard className="h-4 w-4 text-brand" />Plan &amp; quotas</CardTitle><Badge tone="brand" className="uppercase">{organization?.plan ?? 'free'}</Badge></div><CardDescription>Usage limits managed by your workspace plan.</CardDescription></CardHeader>
          <CardContent className="space-y-5">
            <div className="flex items-center justify-between text-xs"><span className="text-[var(--text-muted)]">Plan status</span><span className="inline-flex items-center gap-1.5 font-medium text-emerald-700 dark:text-emerald-300"><Check className="h-3.5 w-3.5" />{organization?.status ?? 'active'}</span></div>
            <QuotaMeter label="Team members" used={memberCount} limit={maxMembers} />
            <div className="space-y-1.5"><div className="flex items-center justify-between gap-3 text-xs"><span className="text-[var(--text-secondary)]">Lead limit</span><span className="font-mono font-semibold text-[var(--text-primary)]">{maxLeads.toLocaleString()} leads</span></div><div className="h-1.5 overflow-hidden rounded-full bg-[var(--bg-elevated)]"><div className="h-full w-full rounded-full bg-blue-600/35" /></div><p className="text-[10px] text-[var(--text-muted)]">Lead usage is not included in the organization summary.</p></div>
            <p className="border-t border-[var(--border-subtle)] pt-3 text-[11px] leading-relaxed text-[var(--text-muted)]">For plan changes or quota increases, contact your workspace administrator.</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3"><CardTitle className="flex items-center gap-2"><LockKeyhole className="h-4 w-4 text-brand" />Workspace access</CardTitle><CardDescription>Your current access in this organization.</CardDescription></CardHeader>
          <CardContent className="flex items-center justify-between gap-3 text-sm"><span className="text-[var(--text-muted)]">Signed-in role</span><Badge tone="neutral">{member?.role ?? 'Member'}</Badge></CardContent>
        </Card>
      </div>
    </div>}

    {tab === 'ai' && <div className="grid gap-4 lg:grid-cols-2">
      <Card><CardHeader><CardTitle className="flex items-center gap-2"><Sparkles className="h-4 w-4 text-brand" />AI configuration</CardTitle><CardDescription>Manage Gemini keys, transcription and analysis models, and connection health.</CardDescription></CardHeader><CardContent><SectionLink href="/ai-settings" icon={<Sparkles className="h-4 w-4" />} title="Open AI Settings" description="Configure model behavior and securely manage API keys." /></CardContent></Card>
      <Card><CardHeader><CardTitle>Lead qualification</CardTitle><CardDescription>AI transcription and analysis are configurable. Separate lead scoring rules are not currently exposed in workspace settings.</CardDescription></CardHeader><CardContent><p className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/35 p-4 text-sm leading-relaxed text-[var(--text-secondary)]">Lead records, statuses, and assignments are managed in Leads. The AI Settings page controls the models and keys used by AI features.</p><div className="mt-3 grid gap-2 sm:grid-cols-2"><SectionLink href="/ai-settings" icon={<Sparkles className="h-4 w-4" />} title="AI Settings" description="Models, API keys, and connection status." /><SectionLink href="/leads" icon={<Users className="h-4 w-4" />} title="Manage leads" description="Review lead status and ownership." /></div></CardContent></Card>
    </div>}

    {tab === 'billing' && <div className="grid gap-4 lg:grid-cols-2">
      <Card><CardHeader><CardTitle className="flex items-center gap-2"><CreditCard className="h-4 w-4 text-brand" />Current plan</CardTitle><CardDescription>Plan and quota changes are controlled by the platform administrator.</CardDescription></CardHeader><CardContent className="space-y-5"><div className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] p-4"><span><span className="block text-xs text-[var(--text-muted)]">Workspace plan</span><strong className="mt-1 block text-lg capitalize text-[var(--text-primary)]">{organization?.plan ?? 'Free'}</strong></span><Badge tone={organization?.status === 'suspended' ? 'danger' : 'success'}>{organization?.status ?? 'active'}</Badge></div><QuotaMeter label="Team members" used={memberCount} limit={maxMembers} /><div className="rounded-xl border border-[var(--border-subtle)] p-4"><span className="block text-xs text-[var(--text-muted)]">Lead capacity</span><strong className="mt-1 block text-lg text-[var(--text-primary)]">{maxLeads.toLocaleString()}</strong><span className="text-xs text-[var(--text-muted)]">maximum leads on this plan</span></div></CardContent></Card>
      <Card><CardHeader><CardTitle>Plan administration</CardTitle><CardDescription>Billing history, invoices, and upgrades are not available in this workspace settings flow yet.</CardDescription></CardHeader><CardContent><p className="rounded-xl bg-[var(--bg-elevated)]/45 p-4 text-sm leading-relaxed text-[var(--text-secondary)]">Contact your platform administrator to change a plan or request a higher quota.</p></CardContent></Card>
    </div>}

    {tab === 'administration' && <div className="grid gap-4 lg:grid-cols-2">
      <Card><CardHeader><CardTitle>Manage your workspace</CardTitle><CardDescription>Team, access rules, and audit events for {organization?.name ?? 'this organization'}.</CardDescription></CardHeader><CardContent className="space-y-2.5">
        <SectionLink href="/team" icon={<Users className="h-4 w-4" />} title="Team members" description="Invite members, update roles, and manage access." />
        <SectionLink href="/roles" icon={<LockKeyhole className="h-4 w-4" />} title="Roles & permissions" description="Review capability access for each organization role." />
        <SectionLink href="/activity" icon={<Activity className="h-4 w-4" />} title="Activity history" description="Review recorded changes across the workspace." />
      </CardContent></Card>
      <Card><CardHeader><CardTitle>Administrator details</CardTitle><CardDescription>The signed-in account managing this settings session.</CardDescription></CardHeader><CardContent className="space-y-3 text-sm"><div className="flex justify-between gap-3"><span className="text-[var(--text-muted)]">Name</span><span className="font-medium text-[var(--text-primary)]">{managerName || '—'}</span></div><div className="flex justify-between gap-3"><span className="text-[var(--text-muted)]">Email</span><span className="truncate font-medium text-[var(--text-primary)]">{managerEmail || '—'}</span></div><div className="flex justify-between gap-3"><span className="text-[var(--text-muted)]">Organization ID</span><span className="max-w-[60%] truncate font-mono text-xs text-[var(--text-secondary)]">{organization?.id ?? '—'}</span></div></CardContent></Card>
    </div>}
  </div>;
}
