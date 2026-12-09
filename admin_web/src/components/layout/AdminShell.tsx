import {
  Activity,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Mic,
  Settings,
  Shield,
  Users,
  UserSquare2,
} from 'lucide-react';
import { NavLink, Outlet } from 'react-router-dom';

import { AppConfig } from '@/app/config';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/features/auth/useAuth';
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

const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/leads', label: 'Leads', icon: UserSquare2, permission: 'leads.view' },
  { to: '/projects', label: 'Projects', icon: FolderKanban },
  { to: '/meetings', label: 'Meetings', icon: Mic, permission: 'meetings.view' },
  { to: '/team', label: 'Team', icon: Users, permission: 'members.view' },
  { to: '/roles', label: 'Roles & Permissions', icon: Shield, permission: 'roles.manage' },
  { to: '/activity', label: 'Activity Log', icon: Activity, permission: 'activity.view' },
  { to: '/settings', label: 'Organization', icon: Settings, permission: 'organization.manage' },
];

export function AdminShell() {
  const { user, signOut } = useAuth();
  const { memberships, activeOrgId, setActiveOrgId, organization, member, can } = useOrg();

  return (
    <div className="flex min-h-screen bg-slate-50">
      <aside className="flex w-64 shrink-0 flex-col border-r border-slate-200 bg-white">
        <div className="border-b border-slate-100 p-4">
          <div className="text-sm font-bold text-slate-900">{AppConfig.appName}</div>
          <div className="text-xs font-medium text-brand">{AppConfig.adminSubtitle}</div>
          {memberships.length > 0 && (
            <select
              aria-label="Active organization"
              className="mt-3 h-8 w-full rounded-lg border border-slate-200 bg-slate-50 px-2 text-xs font-medium text-slate-800"
              value={activeOrgId ?? ''}
              onChange={(e) => setActiveOrgId(e.target.value)}
            >
              {memberships.map((m) => (
                <option key={m.orgId} value={m.orgId}>
                  {m.organizationName} ({ROLE_LABELS[m.role] ?? m.role})
                </option>
              ))}
            </select>
          )}
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {NAV_ITEMS.filter((item) => !item.permission || can(item.permission)).map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-violet-50 text-brand'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
                  )
                }
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </NavLink>
            );
          })}
        </nav>

        <div className="border-t border-slate-100 p-3">
          <div className="mb-2 truncate text-xs font-medium text-slate-900">
            {member?.displayName || user?.email}
          </div>
          <div className="mb-3 truncate text-[11px] text-slate-500">
            {organization?.name || 'No organization'} · {member ? ROLE_LABELS[member.role] : '—'}
          </div>
          <Button variant="outline" size="sm" className="w-full" onClick={() => void signOut()}>
            <LogOut className="h-3.5 w-3.5" />
            Sign out
          </Button>
        </div>
      </aside>

      <main className="flex-1 overflow-y-auto p-6">
        <div className="mx-auto max-w-6xl">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
