'use client';

import {
  Activity,
  AudioLines,
  Bot,
  Building2,
  Crown,
  FolderKanban,
  Globe2,
  LayoutDashboard,
  LogOut,
  Menu,
  Mic,
  Monitor,
  Moon,
  Settings,
  Shield,
  Sun,
  Users,
  UserSquare2,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';

import { AppConfig } from '@/app/config';
import { useTheme } from '@/app/theme';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/input';
import { useAuth } from '@/features/auth/useAuth';
import { NoOrganizationView } from '@/features/organizations/NoOrganizationView';
import { useOrg } from '@/features/organizations/useOrg';
import { ROLE_LABELS, type AppPermission } from '@/lib/permissions';
import { cn } from '@/lib/utils';

interface NavItem {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  permission?: AppPermission;
  end?: boolean;
}

const ORG_NAV: NavItem[] = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/leads', label: 'Leads', icon: UserSquare2, permission: 'leads.view' },
  { to: '/projects', label: 'Projects', icon: FolderKanban },
  { to: '/meetings', label: 'Meetings & AI', icon: Mic, permission: 'meetings.view' },
  { to: '/team', label: 'Team', icon: Users, permission: 'members.view' },
  { to: '/roles', label: 'Roles & Permissions', icon: Shield, permission: 'roles.manage' },
  { to: '/activity', label: 'Activity Log', icon: Activity, permission: 'activity.view' },
  { to: '/settings', label: 'Organization', icon: Settings, permission: 'organization.manage' },
  { to: '/ai-settings', label: 'AI Providers (BYOK)', icon: Bot },
];

const SUPERADMIN_NAV: NavItem[] = [
  { to: '/superadmin', label: 'Platform Overview', icon: Globe2, end: true },
  { to: '/superadmin/organizations', label: 'Organizations', icon: Building2 },
  { to: '/superadmin/users', label: 'People & Access', icon: Users },
  { to: '/superadmin/recordings', label: 'All Recordings & AI', icon: AudioLines },
  { to: '/ai-settings', label: 'AI Providers (BYOK)', icon: Bot },
];

export function AdminShell({ children }: { children: ReactNode }) {
  const { user, isSuperadmin, loading: authLoading, signOut } = useAuth();
  const {
    memberships,
    activeOrgId,
    setActiveOrgId,
    isInspectingAsSuperadmin,
    exitInspectOrg,
    organization,
    member,
    can,
    loading: orgLoading,
  } = useOrg();
  const { preference, setPreference } = useTheme();
  const pathname = usePathname() || '/';
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace('/login');
    }
  }, [authLoading, user, router]);

  if (authLoading || (!user && typeof window !== 'undefined')) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg-ground)] text-sm text-[var(--text-muted)]">
        Loading workspace…
      </div>
    );
  }

  if (!user) return null;

  const inSuperadminMode = isSuperadmin && pathname.startsWith('/superadmin');
  const navItems = inSuperadminMode
    ? SUPERADMIN_NAV
    : ORG_NAV.filter((item) => !item.permission || can(item.permission));

  function cycleTheme() {
    const order = ['light', 'dark', 'system'] as const;
    const next = order[(order.indexOf(preference) + 1) % order.length];
    setPreference(next);
  }

  const ThemeIcon = preference === 'dark' ? Moon : preference === 'light' ? Sun : Monitor;

  const sidebarContent = (
    <div className="flex h-full flex-col">
      <div className="border-b border-[var(--border-subtle)] p-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[#0e0a18] p-1">
            <img src="/logo.png" alt={AppConfig.appName} className="h-full w-full object-contain" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-bold text-[var(--text-primary)]">{AppConfig.appName}</div>
            <div className="flex items-center gap-1.5 text-[11px] font-semibold">
              {isSuperadmin ? (
                <span className="inline-flex items-center gap-1 text-accent">
                  <Crown className="h-3 w-3" /> Superadmin
                </span>
              ) : (
                <span className="text-brand">{AppConfig.adminSubtitle}</span>
              )}
            </div>
          </div>
        </div>

        {isSuperadmin && (
          <div className="mt-3 grid grid-cols-2 gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-1">
            <button
              type="button"
              onClick={() => {
                router.push('/superadmin');
                setMobileOpen(false);
              }}
              className={cn(
                'rounded-lg px-2 py-1.5 text-xs font-semibold transition-all cursor-pointer',
                inSuperadminMode
                  ? 'brand-gradient text-white shadow-xs'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]',
              )}
            >
              Platform
            </button>
            <button
              type="button"
              onClick={() => {
                router.push('/');
                setMobileOpen(false);
              }}
              className={cn(
                'rounded-lg px-2 py-1.5 text-xs font-semibold transition-all cursor-pointer',
                !inSuperadminMode
                  ? 'brand-gradient text-white shadow-xs'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]',
              )}
            >
              Org Workspace
            </button>
          </div>
        )}

        {!inSuperadminMode && memberships.length > 0 && (
          <div className="mt-3">
            <Select
              aria-label="Active organization"
              className="h-8 text-xs font-medium"
              value={activeOrgId ?? ''}
              onChange={(e) => setActiveOrgId(e.target.value)}
            >
              {memberships.map((m) => (
                <option key={m.orgId} value={m.orgId}>
                  {m.organizationName} ({ROLE_LABELS[m.role] ?? m.role})
                </option>
              ))}
            </Select>
          </div>
        )}
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto p-3">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = item.end ? pathname === item.to : pathname === item.to || pathname.startsWith(`${item.to}/`);
          return (
            <Link
              key={item.to}
              href={item.to}
              onClick={() => setMobileOpen(false)}
              className={cn(
                'flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition-all duration-150',
                isActive
                  ? 'bg-[#6a2de0]/12 text-brand font-semibold dark:bg-[#8a5cf0]/20 dark:text-[#d9c7fa]'
                  : 'text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]',
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-[var(--border-subtle)] p-3">
        <div className="mb-2 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="truncate text-xs font-semibold text-[var(--text-primary)]">
              {member?.name || user?.displayName || user?.email}
            </div>
            <div className="truncate text-[11px] text-[var(--text-muted)]">
              {inSuperadminMode
                ? 'SaaS Platform Control'
                : `${organization?.name || 'No organization'} · ${
                    isInspectingAsSuperadmin ? 'Superadmin' : member ? ROLE_LABELS[member.role] : '—'
                  }`}
            </div>
          </div>
          <button
            type="button"
            onClick={cycleTheme}
            title={`Theme: ${preference}`}
            aria-label={`Theme: ${preference}`}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <ThemeIcon className="h-3.5 w-3.5" />
          </button>
        </div>

        <Button
          variant="outline"
          size="sm"
          className="w-full"
          onClick={() => {
            void signOut().then(() => router.replace('/login'));
          }}
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign out
        </Button>
      </div>
    </div>
  );

  const needsOrgSetup =
    !orgLoading && !inSuperadminMode && !activeOrgId && pathname !== '/ai-settings';

  return (
    <div className="flex min-h-screen bg-[var(--bg-ground)]">
      <aside className="hidden w-68 shrink-0 border-r border-[var(--border-subtle)] bg-[var(--bg-card)] lg:block">
        {sidebarContent}
      </aside>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex bg-black/55 backdrop-blur-xs lg:hidden"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setMobileOpen(false);
          }}
        >
          <aside className="relative h-full w-72 border-r border-[var(--border-subtle)] bg-[var(--bg-card)]">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute top-3 right-3 rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-elevated)]"
              aria-label="Close navigation"
            >
              <X className="h-4 w-4" />
            </button>
            {sidebarContent}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-card)] px-4 py-3 lg:hidden">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-elevated)]"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <img src="/logo.png" alt={AppConfig.appName} className="h-7 w-7 rounded-lg bg-[#0e0a18] p-0.5 object-contain" />
            <span className="text-sm font-bold text-[var(--text-primary)]">{AppConfig.appName}</span>
          </div>
          <button
            type="button"
            onClick={cycleTheme}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-subtle)] text-[var(--text-muted)]"
            aria-label="Toggle theme"
          >
            <ThemeIcon className="h-4 w-4" />
          </button>
        </header>

        {isInspectingAsSuperadmin && !inSuperadminMode && organization && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#bd2da6]/30 bg-[#bd2da6]/10 px-6 py-2.5 text-xs">
            <div className="flex items-center gap-2 font-medium text-[var(--text-primary)]">
              <Badge tone="magenta">Superadmin Inspection</Badge>
              <span>
                Managing <strong>{organization.name}</strong> ({organization.plan ?? 'free'} ·{' '}
                {organization.status ?? 'active'})
              </span>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                exitInspectOrg();
                router.push('/superadmin/organizations');
              }}
            >
              Exit Inspection
            </Button>
          </div>
        )}

        <main className="flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="mx-auto max-w-6xl">
            {needsOrgSetup ? <NoOrganizationView /> : children}
          </div>
        </main>
      </div>
    </div>
  );
}
