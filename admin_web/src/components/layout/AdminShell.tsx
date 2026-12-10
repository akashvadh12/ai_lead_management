'use client';

import {
  Activity,
  AudioLines,
  Bell,
  Bot,
  Building2,
  ChevronDown,
  ClipboardList,
  FolderKanban,
  Globe2,
  HelpCircle,
  Info,
  LayoutGrid,
  LogOut,
  Mic,
  Moon,
  Search,
  Settings,
  Shield,
  Sun,
  Users,
  UserSquare2,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';

import { useTheme } from '@/app/theme';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/features/auth/useAuth';
import { NoOrganizationView } from '@/features/organizations/NoOrganizationView';
import { useOrg } from '@/features/organizations/useOrg';
import { apiGet } from '@/lib/api/client';
import { ROLE_LABELS, type AppPermission } from '@/lib/permissions';
import { cn } from '@/lib/utils';

interface NavItem {
  to: string;
  label: string;
  icon: typeof LayoutGrid;
  permission?: AppPermission;
  end?: boolean;
}

/** Top pill tabs (Phinova: Overview / Transactions / Manage / Program / Account / Reports). */
const TOP_TABS: NavItem[] = [
  { to: '/', label: 'Overview', icon: LayoutGrid, end: true },
  { to: '/projects', label: 'Projects', icon: FolderKanban },
  { to: '/meetings', label: 'Sessions', icon: Mic, permission: 'meetings.view' },
  { to: '/plans', label: 'Plans', icon: ClipboardList },
  { to: '/team', label: 'Team', icon: Users, permission: 'members.view' },
  { to: '/ai-settings', label: 'Settings', icon: Settings },
];

/** Left icon rail: every workspace destination. */
const RAIL: NavItem[] = [
  { to: '/', label: 'Overview', icon: LayoutGrid, end: true },
  { to: '/projects', label: 'Projects', icon: FolderKanban },
  { to: '/meetings', label: 'Sessions', icon: Mic, permission: 'meetings.view' },
  { to: '/plans', label: 'Plans', icon: ClipboardList },
  { to: '/leads', label: 'Leads', icon: UserSquare2, permission: 'leads.view' },
  { to: '/team', label: 'Team', icon: Users, permission: 'members.view' },
  { to: '/roles', label: 'Roles', icon: Shield, permission: 'roles.manage' },
  { to: '/activity', label: 'Activity', icon: Activity, permission: 'activity.view' },
  { to: '/settings', label: 'Organization', icon: Building2, permission: 'organization.manage' },
  { to: '/ai-settings', label: 'AI settings', icon: Bot },
];

const SUPERADMIN_TABS: NavItem[] = [
  { to: '/superadmin', label: 'Platform', icon: Globe2, end: true },
  { to: '/superadmin/organizations', label: 'Organizations', icon: Building2 },
  { to: '/superadmin/users', label: 'People', icon: Users },
  { to: '/superadmin/recordings', label: 'Recordings', icon: AudioLines },
  { to: '/ai-settings', label: 'Settings', icon: Settings },
];

function isActive(pathname: string, item: NavItem) {
  return item.end ? pathname === item.to : pathname === item.to || pathname.startsWith(`${item.to}/`);
}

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
  const { resolved, setPreference } = useTheme();
  const pathname = usePathname() || '/';
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    if (!authLoading && !user) router.replace('/login');
  }, [authLoading, user, router]);

  useEffect(() => {
    if (!activeOrgId || !user) return;
    let cancelled = false;
    apiGet<{ unread: number }>(`/organizations/${activeOrgId}/notifications`)
      .then((r) => !cancelled && setUnread(r.unread ?? 0))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [activeOrgId, user, pathname]);

  if (authLoading || (!user && typeof window !== 'undefined')) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg-ground)] text-sm text-[var(--text-muted)]">
        Loading workspace…
      </div>
    );
  }
  if (!user) return null;

  const inSuperadminMode = isSuperadmin && pathname.startsWith('/superadmin');
  const tabs = (inSuperadminMode ? SUPERADMIN_TABS : TOP_TABS).filter((t) => !t.permission || can(t.permission));
  const rail = (inSuperadminMode ? SUPERADMIN_TABS : RAIL).filter((t) => !t.permission || can(t.permission));
  const displayName = member?.name || user.displayName || user.email?.split('@')[0] || 'User';
  const initials = displayName
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
  const needsOrgSetup = !orgLoading && !inSuperadminMode && !activeOrgId && pathname !== '/ai-settings';
  const isDark = resolved === 'dark';

  return (
    <div className="min-h-screen bg-[var(--bg-ground)] p-3 sm:p-5">
      <div className="app-frame mx-auto flex min-h-[calc(100vh-2.5rem)] max-w-[1480px] flex-col p-4 sm:p-6">
        {/* Top bar */}
        <header className="flex flex-wrap items-center justify-between gap-3">
          <Link href="/" className="pill flex items-center gap-2.5 py-2 pr-5 pl-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#3b82f6] text-white">
              <AudioLines className="h-4.5 w-4.5" />
            </span>
            <span className="text-[17px] font-bold tracking-tight text-[var(--text-primary)]">Briefly AI</span>
          </Link>

          <nav className="pill order-3 flex w-full items-center gap-1 overflow-x-auto p-1.5 lg:order-none lg:w-auto">
            {tabs.map((t) => (
              <Link
                key={t.to}
                href={t.to}
                className={cn(
                  'rounded-full px-4 py-2 text-[13px] font-medium whitespace-nowrap transition-colors',
                  isActive(pathname, t)
                    ? 'bg-[#111111] text-white dark:bg-white dark:text-[#111111]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]',
                )}
              >
                {t.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <div className="pill flex items-center gap-1 p-1.5">
              {[
                { icon: Search, label: 'Search', onClick: () => router.push('/projects') },
                { icon: Bell, label: 'Notifications', onClick: () => router.push('/plans?tab=inbox'), dot: unread > 0 },
                { icon: Info, label: 'About', onClick: () => router.push('/ai-settings') },
              ].map(({ icon: Icon, label, onClick, dot }) => (
                <button
                  key={label}
                  type="button"
                  aria-label={label}
                  title={label}
                  onClick={onClick}
                  className="relative flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                >
                  <Icon className="h-4 w-4" />
                  {dot ? <span className="absolute top-2 right-2 h-2 w-2 rounded-full bg-red-500" /> : null}
                </button>
              ))}
            </div>
            <div className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((o) => !o)}
                className="pill flex cursor-pointer items-center gap-2.5 py-1.5 pr-3 pl-1.5"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#111111] text-xs font-semibold text-white dark:bg-white dark:text-[#111111]">
                  {initials}
                </span>
                <span className="hidden text-left sm:block">
                  <span className="block text-[13px] leading-tight font-semibold text-[var(--text-primary)]">{displayName}</span>
                  <span className="block max-w-[180px] truncate text-[11px] text-[var(--text-muted)]">{user.email}</span>
                </span>
                <ChevronDown className="h-4 w-4 text-[var(--text-muted)]" />
              </button>
              {menuOpen && (
                <div className="absolute right-0 z-40 mt-2 w-72 rounded-[20px] bg-[var(--bg-card)] p-3 shadow-xl ring-1 ring-black/5">
                  {memberships.length > 0 && !inSuperadminMode && (
                    <div className="mb-2">
                      <div className="px-2 pb-1 text-[11px] text-[var(--text-muted)]">Organization</div>
                      {memberships.map((m) => (
                        <button
                          key={m.orgId}
                          type="button"
                          onClick={() => {
                            setActiveOrgId(m.orgId);
                            setMenuOpen(false);
                          }}
                          className={cn(
                            'flex w-full cursor-pointer items-center justify-between rounded-xl px-2 py-2 text-left text-[13px] hover:bg-[var(--bg-elevated)]',
                            m.orgId === activeOrgId && 'bg-[var(--bg-elevated)] font-semibold',
                          )}
                        >
                          <span className="truncate">{m.organizationName}</span>
                          <span className="text-[11px] text-[var(--text-muted)]">{ROLE_LABELS[m.role] ?? m.role}</span>
                        </button>
                      ))}
                    </div>
                  )}
                  {isSuperadmin && (
                    <button
                      type="button"
                      onClick={() => {
                        router.push(inSuperadminMode ? '/' : '/superadmin');
                        setMenuOpen(false);
                      }}
                      className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-2 py-2 text-[13px] hover:bg-[var(--bg-elevated)]"
                    >
                      <Globe2 className="h-4 w-4" /> {inSuperadminMode ? 'Org workspace' : 'Superadmin platform'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void signOut().then(() => router.replace('/login'))}
                    className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-2 py-2 text-[13px] text-red-600 hover:bg-[var(--bg-elevated)]"
                  >
                    <LogOut className="h-4 w-4" /> Sign out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <div className="mt-6 flex flex-1 gap-5">
          {/* Left icon rail */}
          <aside className="hidden w-[60px] shrink-0 flex-col items-center gap-3 md:flex">
            <div className="pill flex flex-col gap-1 p-1.5">
              <button
                type="button"
                aria-label="Light mode"
                onClick={() => setPreference('light')}
                className={cn(
                  'flex h-10 w-10 cursor-pointer items-center justify-center rounded-full',
                  !isDark ? 'bg-[#111111] text-white' : 'text-[var(--text-muted)]',
                )}
              >
                <Sun className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Dark mode"
                onClick={() => setPreference('dark')}
                className={cn(
                  'flex h-10 w-10 cursor-pointer items-center justify-center rounded-full',
                  isDark ? 'bg-white text-[#111111]' : 'text-[var(--text-muted)]',
                )}
              >
                <Moon className="h-4 w-4" />
              </button>
            </div>
            <nav className="pill flex flex-col gap-1 p-1.5">
              {rail.map((item) => {
                const Icon = item.icon;
                const active = isActive(pathname, item);
                return (
                  <Link
                    key={item.to}
                    href={item.to}
                    title={item.label}
                    aria-label={item.label}
                    className={cn(
                      'flex h-10 w-10 items-center justify-center rounded-full transition-colors',
                      active
                        ? 'bg-[#111111] text-white dark:bg-white dark:text-[#111111]'
                        : 'text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]',
                    )}
                  >
                    <Icon className="h-4 w-4" />
                  </Link>
                );
              })}
            </nav>
            <div className="mt-auto pill flex flex-col gap-1 p-1.5">
              <a
                href="https://github.com/akashvadh12/ai_lead_management#readme"
                target="_blank"
                rel="noreferrer"
                title="Help"
                className="flex h-10 w-10 items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--bg-elevated)]"
              >
                <HelpCircle className="h-4 w-4" />
              </a>
              <button
                type="button"
                title="Sign out"
                onClick={() => void signOut().then(() => router.replace('/login'))}
                className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--bg-elevated)]"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </aside>

          <main className="min-w-0 flex-1">
            {isInspectingAsSuperadmin && !inSuperadminMode && organization && (
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-[20px] bg-[#eff6ff] px-5 py-3 text-xs dark:bg-[#172554]">
                <div className="flex items-center gap-2 font-medium">
                  <Badge tone="brand">Superadmin inspection</Badge>
                  <span>
                    Managing <strong>{organization.name}</strong>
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
                  Exit inspection
                </Button>
              </div>
            )}
            {needsOrgSetup ? <NoOrganizationView /> : children}
          </main>
        </div>
      </div>
    </div>
  );
}
