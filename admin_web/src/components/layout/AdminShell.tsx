'use client';

import {
  Activity,
  AudioLines,
  Bell,
  Bot,
  Building2,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  FolderKanban,
  Globe2,
  LayoutGrid,
  LogOut,
  Mail,
  Menu,
  Mic,
  Moon,
  Search,
  Settings,
  Shield,
  Sun,
  Users,
  UserSquare2,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { AppConfig } from '@/app/config';
import { useTheme } from '@/app/theme';
import { Badge } from '@/components/ui/badge';
import { BrandLogo } from '@/components/ui/brand-logo';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { LiquidNavIndicator } from '@/components/layout/LiquidNavIndicator';
import { Modal } from '@/components/ui/modal';
import { useToast } from '@/components/ui/toast';
import { useAuth } from '@/features/auth/useAuth';
import { NoOrganizationView } from '@/features/organizations/NoOrganizationView';
import { useOrg } from '@/features/organizations/useOrg';
import { apiGet, apiPost, prefetchApiGet } from '@/lib/api/client';
import { getMeCached, invalidateMeCache, type MePayload } from '@/lib/api/meCache';
import { brieflyApi } from '@/lib/briefly/api';
import { formatDate } from '@/lib/formatters';
import { ROLE_LABELS, type AppPermission } from '@/lib/permissions';
import { notifySql, subscribeSql } from '@/lib/sqlSync';
import { cn } from '@/lib/utils';

interface NavItem {
  to: string;
  label: string;
  icon: typeof LayoutGrid;
  permission?: AppPermission;
  end?: boolean;
  group: 'workspace' | 'admin' | 'tenants' | 'governance';
}

const WORKSPACE_NAV: NavItem[] = [
  { to: '/', label: 'Overview', icon: LayoutGrid, end: true, group: 'workspace' },
  { to: '/projects', label: 'Projects', icon: FolderKanban, group: 'workspace' },
  { to: '/meetings', label: 'Sessions', icon: Mic, permission: 'meetings.view', group: 'workspace' },
  { to: '/plans', label: 'Plans & Inbox', icon: ClipboardList, group: 'workspace' },
  { to: '/leads', label: 'Leads', icon: UserSquare2, permission: 'leads.view', group: 'workspace' },
  { to: '/team', label: 'Team', icon: Users, permission: 'members.view', group: 'admin' },
  { to: '/roles', label: 'Roles', icon: Shield, permission: 'roles.manage', group: 'admin' },
  { to: '/activity', label: 'Activity', icon: Activity, permission: 'activity.view', group: 'admin' },
  { to: '/settings', label: 'Organization', icon: Settings, permission: 'organization.manage', group: 'admin' },
  { to: '/ai-settings', label: 'AI Settings', icon: Bot, group: 'admin' },
];

const SUPERADMIN_NAV: NavItem[] = [
  { to: '/admin', label: 'Platform Overview', icon: Globe2, end: true, group: 'tenants' },
  { to: '/admin/organizations', label: 'Organizations', icon: Building2, group: 'tenants' },
  { to: '/admin/users', label: 'People & Admins', icon: Users, group: 'tenants' },
  { to: '/admin/access', label: 'Access & Permissions', icon: Shield, group: 'governance' },
  { to: '/admin/recordings', label: 'Recordings', icon: AudioLines, group: 'governance' },
  { to: '/admin/activity', label: 'Audit Activity', icon: Activity, group: 'governance' },
];

type NotificationItem = Awaited<ReturnType<typeof brieflyApi.notifications>>['items'][number];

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
  const { toast } = useToast();
  const pathname = usePathname() || '/';
  const router = useRouter();

  const [collapsed, setCollapsed] = useState(true);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [openDropdown, setOpenDropdown] = useState<null | 'org' | 'notifications' | 'profile'>(null);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState('');
  const [activeCmdIndex, setActiveCmdIndex] = useState(0);
  const [cmdEntities, setCmdEntities] = useState<
    Array<{ id: string; to: string; label: string; meta: string; kind: 'org' | 'user' }>
  >([]);
  const [cmdSearching, setCmdSearching] = useState(false);

  const [unread, setUnread] = useState(0);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [pendingInvites, setPendingInvites] = useState<NonNullable<MePayload['pendingInvitations']>>([]);
  const [busyInviteId, setBusyInviteId] = useState<string | null>(null);

  const headerControlsRef = useRef<HTMLDivElement | null>(null);
  const desktopNavRef = useRef<HTMLElement | null>(null);
  const desktopNavLinksRef = useRef<Record<string, HTMLAnchorElement | null>>({});
  const [navPill, setNavPill] = useState<{ key: string | null; top: number; height: number; ready: boolean }>({
    key: null,
    top: 0,
    height: 0,
    ready: false,
  });

  useEffect(() => {
    try {
      setCollapsed(window.localStorage.getItem('briefly_sidebar_collapsed') === '1');
    } catch {
      // ignore
    }
  }, []);

  const toggleCollapsed = useCallback(() => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('briefly_sidebar_collapsed', next ? '1' : '0');
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  useEffect(() => {
    if (!authLoading && !user) {
      const target = pathname && pathname !== '/' ? `/login?next=${encodeURIComponent(pathname)}` : '/login';
      router.replace(target);
    }
  }, [authLoading, user, pathname, router]);

  // Close menus & mobile drawer on route change
  useEffect(() => {
    setOpenDropdown(null);
    setMobileNavOpen(false);
  }, [pathname]);

  // Outside click + Escape for dropdowns, plus Cmd+K / Ctrl+K quick jump
  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (headerControlsRef.current && !headerControlsRef.current.contains(e.target as Node)) {
        setOpenDropdown(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenDropdown(null);
        setMobileNavOpen(false);
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpenDropdown(null);
        setCmdQuery('');
        setCmdOpen((o) => !o);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const loadNotifications = useCallback(async () => {
    if (!activeOrgId || !user) {
      setUnread(0);
      setNotifications([]);
      return;
    }
    try {
      const r = await brieflyApi.notifications(activeOrgId);
      setUnread(r.unread ?? 0);
      setNotifications((r.items ?? []).slice(0, 8));
    } catch {
      setUnread(0);
      setNotifications([]);
    }
  }, [activeOrgId, user]);

  useEffect(() => {
    setUnread(0);
    setNotifications([]);
    void loadNotifications();
    return subscribeSql('notifications', () => void loadNotifications());
  }, [loadNotifications]);

  const loadPendingInvites = useCallback(
    async (force = false) => {
      if (!user) {
        setPendingInvites([]);
        return;
      }
      try {
        const me = await getMeCached({ force });
        setPendingInvites(me.pendingInvitations ?? []);
      } catch {
        setPendingInvites([]);
      }
    },
    [user],
  );

  useEffect(() => {
    void loadPendingInvites();
    return subscribeSql('organizations', () => void loadPendingInvites(true));
  }, [loadPendingInvites]);

  async function handleRespondInvite(
    inv: NonNullable<MePayload['pendingInvitations']>[number],
    accept: boolean,
  ) {
    setBusyInviteId(inv.id);
    try {
      await apiPost(`/invitations/${inv.id}/${accept ? 'accept' : 'decline'}`);
      toast(accept ? `Joined ${inv.organizationName}` : 'Invitation declined', 'success');
      invalidateMeCache();
      setPendingInvites((prev) => prev.filter((item) => item.id !== inv.id));
      notifySql('organizations', 'team');
      if (accept) {
        setActiveOrgId(inv.organizationId);
      }
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not update invitation', 'error');
    } finally {
      setBusyInviteId(null);
    }
  }

  const inSuperadminMode =
    isSuperadmin && (pathname === '/admin' || pathname.startsWith('/admin/') || pathname.startsWith('/superadmin'));
  const navItems = useMemo(
    () => (inSuperadminMode ? SUPERADMIN_NAV : WORKSPACE_NAV).filter((item) => !item.permission || can(item.permission)),
    [inSuperadminMode, can],
  );
  const workspaceItems = useMemo(() => navItems.filter((i) => i.group === 'workspace'), [navItems]);
  const adminItems = useMemo(() => navItems.filter((i) => i.group === 'admin'), [navItems]);
  const tenantItems = useMemo(() => navItems.filter((i) => i.group === 'tenants'), [navItems]);
  const governanceItems = useMemo(() => navItems.filter((i) => i.group === 'governance'), [navItems]);

  const activeNavTo = useMemo(() => navItems.find((i) => isActive(pathname, i))?.to ?? null, [navItems, pathname]);

  // 'revealing' = first frames after the pill appears: the label colour must not fade (it would be light-on-light).
  const [pillSettled, setPillSettled] = useState(false);
  useEffect(() => {
    if (!navPill.ready) {
      setPillSettled(false);
      return;
    }
    const t = window.setTimeout(() => setPillSettled(true), 400);
    return () => window.clearTimeout(t);
  }, [navPill.ready]);

  const measureNavPill = useCallback(() => {
    const navEl = desktopNavRef.current;
    const activeEl = activeNavTo ? desktopNavLinksRef.current[activeNavTo] : null;
    if (!navEl || !activeEl) {
      setNavPill((prev) => (prev.ready ? { ...prev, ready: false } : prev));
      return;
    }
    const navRect = navEl.getBoundingClientRect();
    const linkRect = activeEl.getBoundingClientRect();
    setNavPill({
      key: activeNavTo,
      top: linkRect.top - navRect.top + navEl.scrollTop,
      height: linkRect.height,
      ready: true,
    });
  }, [activeNavTo]);

  useLayoutEffect(() => {
    measureNavPill();
    const navEl = desktopNavRef.current;
    if (!navEl || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => measureNavPill());
    ro.observe(navEl);
    // Re-measure when the active item itself resizes (font swap, label/badge changes).
    const activeEl = activeNavTo ? desktopNavLinksRef.current[activeNavTo] : null;
    if (activeEl) ro.observe(activeEl);
    // Web fonts (Fraunces, display: swap) change item heights after first paint.
    let cancelled = false;
    void document.fonts?.ready.then(() => {
      if (!cancelled) measureNavPill();
    });
    return () => {
      cancelled = true;
      ro.disconnect();
    };
    // authLoading / user: the nav only mounts once auth has resolved, so measure again at that point.
  }, [measureNavPill, activeNavTo, collapsed, inSuperadminMode, authLoading, user]);

  const prefetchTab = useCallback(
    (to: string) => {
      if (to === '/admin') {
        prefetchApiGet('/superadmin/overview');
      } else if (to === '/admin/organizations') {
        prefetchApiGet('/superadmin/organizations?limit=200');
      } else if (to === '/admin/users') {
        prefetchApiGet('/superadmin/users?limit=200');
        prefetchApiGet('/superadmin/organizations?limit=200');
      } else if (to === '/admin/access') {
        prefetchApiGet('/superadmin/organizations?limit=200');
        prefetchApiGet('/superadmin/users?limit=200');
      } else if (to === '/admin/recordings') {
        prefetchApiGet('/superadmin/meetings?limit=200');
        prefetchApiGet('/superadmin/organizations?limit=200');
      } else if (to === '/admin/activity') {
        prefetchApiGet('/superadmin/activity?limit=150');
        prefetchApiGet('/superadmin/organizations?limit=200');
      } else if (activeOrgId) {
        if (to === '/') prefetchApiGet(`/organizations/${activeOrgId}/dashboard`);
        else if (to === '/projects') prefetchApiGet(`/organizations/${activeOrgId}/projects?limit=200`);
        else if (to === '/meetings') prefetchApiGet(`/organizations/${activeOrgId}/meetings?limit=200`);
        else if (to === '/plans') {
          prefetchApiGet(`/organizations/${activeOrgId}/plans`);
          prefetchApiGet(`/organizations/${activeOrgId}/notifications`);
        } else if (to === '/leads') prefetchApiGet(`/organizations/${activeOrgId}/leads?limit=200`);
        else if (to === '/team') prefetchApiGet(`/organizations/${activeOrgId}/members`);
        else if (to === '/activity') prefetchApiGet(`/organizations/${activeOrgId}/activity?limit=150`);
      }
    },
    [activeOrgId],
  );

  // Live entity search (Organizations & Users) inside Cmd+K when in Superadmin mode
  useEffect(() => {
    const trimmed = cmdQuery.trim();
    if (!cmdOpen || !inSuperadminMode || trimmed.length < 2) {
      setCmdEntities([]);
      setCmdSearching(false);
      return;
    }
    let cancelled = false;
    setCmdSearching(true);
    const timer = window.setTimeout(async () => {
      try {
        const [orgsRes, usersRes] = await Promise.all([
          apiGet<{ items: Array<{ id: string; name: string; slug: string; plan: string }> }>(
            `/superadmin/organizations?q=${encodeURIComponent(trimmed)}&limit=5`,
          ).catch(() => ({ items: [] })),
          apiGet<{ items: Array<{ uid: string; displayName?: string | null; email?: string | null }> }>(
            `/superadmin/users?q=${encodeURIComponent(trimmed)}&limit=5`,
          ).catch(() => ({ items: [] })),
        ]);
        if (cancelled) return;
        const orgResults = (orgsRes.items ?? []).map((o) => ({
          id: `org:${o.id}`,
          to: `/admin/organizations?q=${encodeURIComponent(o.name)}`,
          label: o.name,
          meta: `Organization · ${o.plan}`,
          kind: 'org' as const,
        }));
        const userResults = (usersRes.items ?? []).map((u) => ({
          id: `user:${u.uid}`,
          to: `/admin/users?q=${encodeURIComponent(u.email || u.displayName || u.uid)}`,
          label: u.displayName || u.email || u.uid,
          meta: u.email ? `User · ${u.email}` : 'User',
          kind: 'user' as const,
        }));
        setCmdEntities([...orgResults, ...userResults]);
      } finally {
        if (!cancelled) setCmdSearching(false);
      }
    }, 200);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [cmdOpen, cmdQuery, inSuperadminMode]);

  const filteredCmdItems = useMemo(() => {
    const q = cmdQuery.trim().toLowerCase();
    const extra = inSuperadminMode
      ? [{ id: 'switch:workspace', to: '/', label: 'Switch to Organization Workspace', icon: Building2, meta: '/' }]
      : isSuperadmin
        ? [{ id: 'switch:admin', to: '/admin', label: 'Switch to Superadmin Console', icon: Globe2, meta: '/admin' }]
        : [];
    const routes = [...navItems.map((n) => ({ id: `nav:${n.to}`, to: n.to, label: n.label, icon: n.icon, meta: n.to })), ...extra];
    const matchedRoutes = !q
      ? routes
      : routes.filter((i) => i.label.toLowerCase().includes(q) || i.to.toLowerCase().includes(q));
    const entityItems = cmdEntities.map((e) => ({
      id: e.id,
      to: e.to,
      label: e.label,
      icon: e.kind === 'org' ? Building2 : Users,
      meta: e.meta,
    }));
    return [...matchedRoutes, ...entityItems];
  }, [cmdQuery, navItems, inSuperadminMode, isSuperadmin, cmdEntities]);

  useEffect(() => {
    setActiveCmdIndex(0);
  }, [cmdQuery, cmdOpen, cmdEntities.length]);

  if (authLoading || (!user && typeof window !== 'undefined')) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg-ground)] text-sm text-[var(--text-muted)]">
        Loading workspace…
      </div>
    );
  }
  if (!user) return null;

  const displayName = member?.name || user.displayName || user.email?.split('@')[0] || 'User';
  const initials = displayName
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
  const needsOrgSetup = !orgLoading && !inSuperadminMode && !activeOrgId && pathname !== '/ai-settings';
  const isDark = resolved === 'dark';
  const activeMembership = memberships.find((m) => m.orgId === activeOrgId);
  const currentOrgName = organization?.name || activeMembership?.organizationName || 'Select organization';

  async function handleNotificationClick(n: NotificationItem) {
    setOpenDropdown(null);
    if (!n.readAt && activeOrgId) {
      await brieflyApi.markRead(activeOrgId, n.id).catch(() => undefined);
      notifySql('notifications');
    }
    if (n.projectId) {
      router.push(
        `/projects/${n.projectId}${
          n.entityType === 'plan'
            ? `?tab=plans&plan=${encodeURIComponent(n.entityId)}`
            : `?session=${encodeURIComponent(n.entityId)}`
        }`,
      );
    } else {
      router.push('/plans?tab=inbox');
    }
  }

  function renderNavGroup(label: string, items: NavItem[], showLabels: boolean, registerDesktopRefs = false) {
    if (!items.length) return null;
    return (
      <div className="space-y-1">
        {showLabels && (
          <div className="px-3 pt-2 pb-1 text-[11px] font-semibold tracking-wider text-[var(--text-muted)] uppercase">
            {label}
          </div>
        )}
        {items.map((item) => {
          const Icon = item.icon;
          const active = isActive(pathname, item);
          const showBadge = item.to === '/plans' && unread > 0;
          return (
            <Link
              key={item.to}
              ref={
                registerDesktopRefs
                  ? (el) => {
                      desktopNavLinksRef.current[item.to] = el;
                    }
                  : undefined
              }
              href={item.to}
              onMouseEnter={() => prefetchTab(item.to)}
              onFocus={() => prefetchTab(item.to)}
              title={!showLabels ? item.label : undefined}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'relative z-10 flex items-center gap-3 rounded-xl px-3 py-2 text-[13px] font-medium transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:outline-none',
                !showLabels && 'justify-center px-0',
                // Collapsed desktop rail: items run to the rail edge, so the icon centres under the pill.
                !showLabels && registerDesktopRefs && 'rounded-r-none',
                active
                  ? registerDesktopRefs
                    ? 'font-semibold text-[var(--text-primary)]'
                    : 'bg-[#2563eb]/10 text-[#2563eb] dark:bg-[#3b82f6]/15 dark:text-[#60a5fa]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]/70 hover:text-[var(--text-primary)]',
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {!showLabels && showBadge && (
                <span className="absolute top-1.5 right-5 h-2 w-2 rounded-full bg-[#2563eb]" aria-label={`${unread} unread`} />
              )}
              {showLabels && <span className="min-w-0 flex-1 truncate">{item.label}</span>}
              {showLabels && showBadge && (
                <span className="rounded-full bg-[#2563eb] px-1.5 py-0.5 text-[10px] font-semibold text-white">
                  {unread}
                </span>
              )}
            </Link>
          );
        })}
      </div>
    );
  }

  return (
    <div className="admin-frame flex min-h-screen w-full bg-[var(--bg-ground)] text-[var(--text-primary)]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-[#2563eb] focus:px-3 focus:py-2 focus:text-xs focus:font-semibold focus:text-white"
      >
        Skip to main content
      </a>

      {/* Desktop Sidebar */}
      <aside
        aria-label="Primary navigation"
        className={cn(
          'admin-rail hidden shrink-0 flex-col bg-[var(--bg-card)] transition-[width] duration-150 md:flex',
          collapsed ? 'w-[88px]' : 'w-[232px]',
        )}
      >
        <div className={cn('flex h-15 items-center border-b border-[var(--border-subtle)] px-3', collapsed ? 'justify-center' : 'justify-between')}>
          <Link
            href={inSuperadminMode ? '/admin' : '/'}
            aria-label={collapsed ? AppConfig.appName : undefined}
            className="flex min-w-0 items-center gap-2.5 overflow-hidden"
          >
            <BrandLogo size="sm" decorative={!collapsed} />
            {!collapsed && (
              <span className="min-w-0 text-[13px] leading-[1.15] font-bold tracking-tight text-[var(--text-primary)]">
                {AppConfig.appName}
              </span>
            )}
          </Link>
          {!collapsed && (
            <button
              type="button"
              onClick={toggleCollapsed}
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* -mr-px lets the nav (and the liquid indicator) cover the sidebar's 1px right border */}
        <nav
          ref={desktopNavRef}
          data-pill={!navPill.ready ? 'pending' : pillSettled ? 'ready' : 'revealing'}
          className={cn('relative -mr-px flex-1 space-y-3 overflow-y-auto py-3', collapsed ? 'pr-0 pl-2.5' : 'px-2.5')}
        >
          {/* Liquid active highlight: merges into the page background, bubbles to the next item */}
          <LiquidNavIndicator target={navPill} />
          {inSuperadminMode ? (
            <>
              {renderNavGroup('Tenants', tenantItems, !collapsed, true)}
              {renderNavGroup('Governance', governanceItems, !collapsed, true)}
            </>
          ) : (
            <>
              {renderNavGroup('Workspace', workspaceItems, !collapsed, true)}
              {renderNavGroup('Administration', adminItems, !collapsed, true)}
            </>
          )}
        </nav>

        <div className="border-t border-[var(--border-subtle)] p-2.5">
          {collapsed ? (
            <button
              type="button"
              onClick={toggleCollapsed}
              aria-label="Expand sidebar"
              title="Expand sidebar"
              className="flex h-9 w-full cursor-pointer items-center justify-center rounded-xl text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          ) : (
            <div className="flex items-center justify-between gap-2 rounded-xl bg-[var(--bg-elevated)]/70 px-2.5 py-1.5">
              <span className="text-[11px] font-medium text-[var(--text-muted)]">Appearance</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-label="Light mode"
                  title="Light mode"
                  onClick={() => setPreference('light')}
                  className={cn(
                    'flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg transition-colors',
                    !isDark
                      ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-xs'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]',
                  )}
                >
                  <Sun className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  aria-label="Dark mode"
                  title="Dark mode"
                  onClick={() => setPreference('dark')}
                  className={cn(
                    'flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg transition-colors',
                    isDark
                      ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-xs'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]',
                  )}
                >
                  <Moon className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-50 flex md:hidden"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setMobileNavOpen(false);
          }}
        >
          <div className="fixed inset-0 bg-black/50 backdrop-blur-xs" aria-hidden="true" onClick={() => setMobileNavOpen(false)} />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Mobile navigation"
            className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-card)] shadow-2xl"
          >
            <div className="flex h-15 items-center justify-between border-b border-[var(--border-subtle)] px-4">
              <Link
                href={inSuperadminMode ? '/admin' : '/'}
                className="flex min-w-0 items-center gap-2.5"
                onClick={() => setMobileNavOpen(false)}
              >
                <BrandLogo size="sm" decorative />
                <span className="text-[13.5px] leading-[1.15] font-bold tracking-tight">{AppConfig.appName}</span>
              </Link>
              <Button variant="ghost" size="icon" aria-label="Close navigation menu" onClick={() => setMobileNavOpen(false)}>
                <X className="h-4 w-4" />
              </Button>
            </div>
            <nav className="flex-1 space-y-3 overflow-y-auto px-3 py-4">
              {inSuperadminMode ? (
                <>
                  {renderNavGroup('Tenants', tenantItems, true)}
                  {renderNavGroup('Governance', governanceItems, true)}
                </>
              ) : (
                <>
                  {renderNavGroup('Workspace', workspaceItems, true)}
                  {renderNavGroup('Administration', adminItems, true)}
                </>
              )}
            </nav>
            <div className="flex items-center justify-between border-t border-[var(--border-subtle)] p-3">
              <Button
                size="sm"
                variant="outline"
                onClick={() => setPreference(isDark ? 'light' : 'dark')}
              >
                {isDark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
                {isDark ? 'Light mode' : 'Dark mode'}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                className="text-red-600 dark:text-red-400"
                onClick={() => void signOut().then(() => router.replace('/login'))}
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign out
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Main Column */}
      <div className="admin-workspace flex min-w-0 flex-1 flex-col">
        {/* Top Header */}
        <header
          ref={headerControlsRef}
          className="sticky top-0 z-30 flex h-15 items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-card)]/90 px-4 backdrop-blur-md sm:px-6"
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <Button
              variant="ghost"
              size="icon"
              className="md:hidden"
              aria-label="Open navigation menu"
              onClick={() => setMobileNavOpen(true)}
            >
              <Menu className="h-5 w-5" />
            </Button>

            <Link
              href={inSuperadminMode ? '/admin' : '/'}
              aria-label={AppConfig.appName}
              className="shrink-0 md:hidden"
            >
              <BrandLogo size="sm" decorative />
            </Link>

            {/* Visible Organization Switcher */}
            {!inSuperadminMode && (activeOrgId || memberships.length > 0) ? (
              <div className="relative">
                <button
                  type="button"
                  aria-expanded={openDropdown === 'org'}
                  aria-haspopup="menu"
                  onClick={() => setOpenDropdown((cur) => (cur === 'org' ? null : 'org'))}
                  className="flex max-w-[220px] cursor-pointer items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 px-3 py-1.5 text-left text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] sm:max-w-[280px]"
                >
                  <Building2 className="h-3.5 w-3.5 shrink-0 text-[#2563eb]" />
                  <span className="truncate font-semibold">{currentOrgName}</span>
                  {member?.role && (
                    <span className="hidden rounded-md bg-[var(--bg-card)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--text-muted)] sm:inline">
                      {ROLE_LABELS[member.role] ?? member.role}
                    </span>
                  )}
                  <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
                </button>
                {openDropdown === 'org' && (
                  <div
                    role="menu"
                    className="absolute left-0 z-40 mt-2 w-72 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-2 shadow-xl"
                  >
                    <div className="px-2.5 py-1.5 text-[11px] font-semibold tracking-wider text-[var(--text-muted)] uppercase">
                      Organizations
                    </div>
                    <div className="max-h-64 space-y-0.5 overflow-y-auto">
                      {memberships.map((m) => (
                        <button
                          key={m.orgId}
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setActiveOrgId(m.orgId);
                            setOpenDropdown(null);
                          }}
                          className={cn(
                            'flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-[13px] transition-colors hover:bg-[var(--bg-elevated)]',
                            m.orgId === activeOrgId && 'bg-[var(--bg-elevated)] font-semibold',
                          )}
                        >
                          <span className="min-w-0 flex-1 truncate">{m.organizationName}</span>
                          <span className="flex shrink-0 items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
                            {ROLE_LABELS[m.role] ?? m.role}
                            {m.orgId === activeOrgId && <Check className="h-3.5 w-3.5 text-[#2563eb]" />}
                          </span>
                        </button>
                      ))}
                      {memberships.length === 0 && (
                        <div className="px-2.5 py-2 text-xs text-[var(--text-muted)]">No organizations yet.</div>
                      )}
                    </div>
                    {isSuperadmin && (
                      <div className="mt-1 border-t border-[var(--border-subtle)] pt-1">
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setOpenDropdown(null);
                            router.push('/admin');
                          }}
                          className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-2.5 py-2 text-[13px] font-medium text-[#2563eb] hover:bg-[var(--bg-elevated)]"
                        >
                          <Globe2 className="h-4 w-4" />
                          Open Superadmin Console
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : inSuperadminMode ? (
              <div className="flex items-center gap-2">
                <Badge tone="brand">Superadmin Console</Badge>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => router.push('/')}
                >
                  <span className="sm:hidden">Workspace</span>
                  <span className="hidden sm:inline">Back to Workspace</span>
                </Button>
              </div>
            ) : null}
          </div>

          <div className="flex items-center gap-2">
            {/* Quick Jump (Cmd+K) */}
            <button
              type="button"
              onClick={() => {
                setOpenDropdown(null);
                setCmdQuery('');
                setCmdOpen(true);
              }}
              aria-label="Quick jump"
              className="flex h-9 cursor-pointer items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 px-3 text-xs text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
            >
              <Search className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Quick jump…</span>
              <kbd className="hidden rounded border border-[var(--border-strong)] bg-[var(--bg-card)] px-1.5 py-0.5 font-mono text-[10px] sm:inline">
                ⌘K
              </kbd>
            </button>

            {/* Notifications Popover */}
            {!inSuperadminMode && activeOrgId && (
              <div className="relative">
                <button
                  type="button"
                  aria-label={unread > 0 ? `Notifications (${unread} unread)` : 'Notifications'}
                  aria-expanded={openDropdown === 'notifications'}
                  aria-haspopup="menu"
                  onClick={() => setOpenDropdown((cur) => (cur === 'notifications' ? null : 'notifications'))}
                  className="relative flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                >
                  <Bell className="h-4 w-4" />
                  {unread > 0 && (
                    <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#dc2626] px-1 text-[10px] font-bold text-white">
                      {unread > 9 ? '9+' : unread}
                    </span>
                  )}
                </button>
                {openDropdown === 'notifications' && (
                  <div
                    role="menu"
                    className="absolute right-0 z-40 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-2 shadow-xl"
                  >
                    <div className="flex items-center justify-between px-2.5 py-1.5">
                      <span className="text-xs font-semibold text-[var(--text-primary)]">
                        Inbox {unread > 0 ? `(${unread} unread)` : ''}
                      </span>
                      <Link
                        href="/plans?tab=inbox"
                        onClick={() => setOpenDropdown(null)}
                        className="text-xs font-medium text-[#2563eb] hover:underline"
                      >
                        View all
                      </Link>
                    </div>
                    <div className="max-h-72 divide-y divide-[var(--border-subtle)] overflow-y-auto">
                      {notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          role="menuitem"
                          onClick={() => void handleNotificationClick(n)}
                          className="flex w-full cursor-pointer items-start gap-2.5 rounded-xl px-2.5 py-2 text-left hover:bg-[var(--bg-elevated)]"
                        >
                          <span
                            className={cn(
                              'mt-1.5 h-2 w-2 shrink-0 rounded-full',
                              n.readAt ? 'bg-transparent' : 'bg-[#2563eb]',
                            )}
                          />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-xs font-medium text-[var(--text-primary)]">
                              {n.subject}
                            </span>
                            <span className="block text-[11px] text-[var(--text-muted)]">
                              {n.senderName || 'Teammate'} · {formatDate(n.createdAt)}
                            </span>
                          </span>
                        </button>
                      ))}
                      {notifications.length === 0 && (
                        <div className="px-3 py-6 text-center text-xs text-[var(--text-muted)]">
                          You&apos;re all caught up. Plans and analyses shared with you appear here.
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* User Profile Dropdown */}
            <div className="relative">
              <button
                type="button"
                aria-expanded={openDropdown === 'profile'}
                aria-haspopup="menu"
                onClick={() => setOpenDropdown((cur) => (cur === 'profile' ? null : 'profile'))}
                className="flex cursor-pointer items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] py-1 pr-2.5 pl-1 hover:bg-[var(--bg-elevated)]"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#18181b] text-[11px] font-semibold text-white dark:bg-white dark:text-[#18181b]">
                  {initials}
                </span>
                <span className="hidden max-w-[140px] truncate text-xs font-semibold sm:block">
                  {displayName}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-[var(--text-muted)]" />
              </button>
              {openDropdown === 'profile' && (
                <div
                  role="menu"
                  className="absolute right-0 z-40 mt-2 w-64 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-2 shadow-xl"
                >
                  <div className="border-b border-[var(--border-subtle)] px-2.5 py-2">
                    <div className="truncate text-xs font-semibold text-[var(--text-primary)]">{displayName}</div>
                    <div className="truncate text-[11px] text-[var(--text-muted)]">{user.email}</div>
                  </div>
                  <div className="mt-1 space-y-0.5">
                    {isSuperadmin && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setOpenDropdown(null);
                          router.push(inSuperadminMode ? '/' : '/admin');
                        }}
                        className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-2.5 py-2 text-[13px] hover:bg-[var(--bg-elevated)]"
                      >
                        <Globe2 className="h-4 w-4 text-[var(--text-muted)]" />
                        {inSuperadminMode ? 'Organization workspace' : 'Superadmin console'}
                      </button>
                    )}
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setOpenDropdown(null);
                        router.push('/ai-settings');
                      }}
                      className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-2.5 py-2 text-[13px] hover:bg-[var(--bg-elevated)]"
                    >
                      <Bot className="h-4 w-4 text-[var(--text-muted)]" />
                      Personal AI Settings
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => setPreference(isDark ? 'light' : 'dark')}
                      className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-2.5 py-2 text-[13px] hover:bg-[var(--bg-elevated)]"
                    >
                      {isDark ? <Sun className="h-4 w-4 text-[var(--text-muted)]" /> : <Moon className="h-4 w-4 text-[var(--text-muted)]" />}
                      Switch to {isDark ? 'light' : 'dark'} mode
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => void signOut().then(() => router.replace('/login'))}
                      className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-2.5 py-2 text-[13px] text-red-600 hover:bg-[var(--bg-elevated)] dark:text-red-400"
                    >
                      <LogOut className="h-4 w-4" />
                      Sign out
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main id="main-content" className="mx-auto w-full max-w-[1600px] flex-1 px-4 py-5 sm:px-6 sm:py-6">
          {!needsOrgSetup && pendingInvites.length > 0 && (
            <div className="mb-5 space-y-2.5">
              {pendingInvites.map((inv) => (
                <div
                  key={inv.id}
                  role="status"
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#2563eb]/30 bg-[#eff6ff] px-4 py-3 text-xs text-[#1e3a8a] dark:border-[#3b82f6]/35 dark:bg-[#172554]/55 dark:text-[#dbeafe]"
                >
                  <div className="flex flex-wrap items-center gap-2 font-medium">
                    <Mail className="h-4 w-4 shrink-0 text-[#2563eb] dark:text-[#60a5fa]" />
                    <span>
                      You have an invitation to join <strong>{inv.organizationName}</strong> as{' '}
                      <strong>{ROLE_LABELS[inv.role] ?? inv.role}</strong>
                      {inv.invitedByName ? ` (invited by ${inv.invitedByName})` : ''}.
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busyInviteId === inv.id}
                      onClick={() => void handleRespondInvite(inv, false)}
                    >
                      <X className="h-3.5 w-3.5" />
                      Decline
                    </Button>
                    <Button
                      size="sm"
                      disabled={busyInviteId === inv.id}
                      onClick={() => void handleRespondInvite(inv, true)}
                    >
                      <Check className="h-3.5 w-3.5" />
                      {busyInviteId === inv.id ? 'Joining…' : 'Accept & Join'}
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
          {isInspectingAsSuperadmin && !inSuperadminMode && organization && (
            <div
              role="status"
              className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/40 bg-amber-50 px-4 py-3 text-xs text-amber-950 dark:border-amber-400/35 dark:bg-amber-950/40 dark:text-amber-100"
            >
              <div className="flex flex-wrap items-center gap-2 font-medium">
                <Badge tone="warning">Superadmin inspection</Badge>
                <span>
                  Viewing organization <strong>{organization.name}</strong> — actions taken here modify live tenant data.
                </span>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  const returnTo = exitInspectOrg();
                  router.push(returnTo);
                }}
              >
                Exit inspection
              </Button>
            </div>
          )}
          {needsOrgSetup ? <NoOrganizationView /> : children}
        </main>
      </div>

      {/* Quick Jump Modal (Cmd+K) */}
      <Modal
        open={cmdOpen}
        onClose={() => setCmdOpen(false)}
        title="Quick jump"
        subtitle={
          inSuperadminMode
            ? 'Jump to any superadmin route, organization, or user.'
            : 'Navigate directly to any workspace view.'
        }
        maxWidth="max-w-md"
      >
        <div className="space-y-3">
          <Input
            autoFocus
            aria-label="Quick jump search"
            placeholder={
              inSuperadminMode
                ? 'Search routes, organizations, or users…'
                : 'Type a destination (e.g. Projects, Leads, Team)…'
            }
            value={cmdQuery}
            onChange={(e) => setCmdQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActiveCmdIndex((idx) => (filteredCmdItems.length ? (idx + 1) % filteredCmdItems.length : 0));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActiveCmdIndex((idx) =>
                  filteredCmdItems.length ? (idx - 1 + filteredCmdItems.length) % filteredCmdItems.length : 0,
                );
              } else if (e.key === 'Enter' && filteredCmdItems[activeCmdIndex]) {
                e.preventDefault();
                router.push(filteredCmdItems[activeCmdIndex].to);
                setCmdOpen(false);
              }
            }}
          />
          <div role="listbox" aria-label="Quick jump destinations" className="max-h-72 space-y-1 overflow-y-auto">
            {filteredCmdItems.map((item, idx) => {
              const Icon = item.icon;
              const isSelected = idx === activeCmdIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onMouseEnter={() => setActiveCmdIndex(idx)}
                  onClick={() => {
                    router.push(item.to);
                    setCmdOpen(false);
                  }}
                  className={cn(
                    'flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2 text-left text-sm transition-colors',
                    isSelected ? 'bg-[var(--bg-elevated)]' : 'hover:bg-[var(--bg-elevated)]',
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
                  <span className="min-w-0 flex-1 truncate font-medium text-[var(--text-primary)]">{item.label}</span>
                  <span className="shrink-0 font-mono text-[11px] text-[var(--text-muted)]">{item.meta}</span>
                </button>
              );
            })}
            {cmdSearching && (
              <div className="py-2 text-center text-xs text-[var(--text-muted)]">Searching organizations &amp; users…</div>
            )}
            {filteredCmdItems.length === 0 && !cmdSearching && (
              <div className="py-6 text-center text-xs text-[var(--text-muted)]">No matching destinations.</div>
            )}
          </div>
        </div>
      </Modal>
    </div>
  );
}
