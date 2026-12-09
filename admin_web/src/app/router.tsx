import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';

import { AdminShell } from '@/components/layout/AdminShell';
import { LoginPage } from '@/features/auth/LoginPage';
import { useAuth } from '@/features/auth/useAuth';

const DashboardPage = lazy(() =>
  import('@/features/dashboard/DashboardPage').then((m) => ({ default: m.DashboardPage })),
);
const LeadsPage = lazy(() =>
  import('@/features/leads/LeadsPage').then((m) => ({ default: m.LeadsPage })),
);
const ProjectsPage = lazy(() =>
  import('@/features/projects/ProjectsPage').then((m) => ({ default: m.ProjectsPage })),
);
const MeetingsPage = lazy(() =>
  import('@/features/meetings/MeetingsPage').then((m) => ({ default: m.MeetingsPage })),
);
const TeamPage = lazy(() =>
  import('@/features/team/TeamPage').then((m) => ({ default: m.TeamPage })),
);
const RolePermissionsPage = lazy(() =>
  import('@/features/team/RolePermissionsPage').then((m) => ({ default: m.RolePermissionsPage })),
);
const ActivityPage = lazy(() =>
  import('@/features/activity/ActivityPage').then((m) => ({ default: m.ActivityPage })),
);
const OrganizationSettingsPage = lazy(() =>
  import('@/features/organizations/OrganizationSettingsPage').then((m) => ({
    default: m.OrganizationSettingsPage,
  })),
);
const AiSettingsPage = lazy(() =>
  import('@/features/ai/AiSettingsPage').then((m) => ({ default: m.AiSettingsPage })),
);
const SuperadminDashboardPage = lazy(() =>
  import('@/features/superadmin/SuperadminDashboardPage').then((m) => ({
    default: m.SuperadminDashboardPage,
  })),
);
const OrganizationsDirectoryPage = lazy(() =>
  import('@/features/superadmin/OrganizationsDirectoryPage').then((m) => ({
    default: m.OrganizationsDirectoryPage,
  })),
);
const PlatformUsersPage = lazy(() =>
  import('@/features/superadmin/PlatformUsersPage').then((m) => ({
    default: m.PlatformUsersPage,
  })),
);
const PlatformRecordingsPage = lazy(() =>
  import('@/features/superadmin/PlatformRecordingsPage').then((m) => ({
    default: m.PlatformRecordingsPage,
  })),
);

function PageFallback() {
  return <div className="p-6 text-sm text-[var(--text-muted)]">Loading…</div>;
}

export function AppRouter() {
  const { user, isSuperadmin, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg-ground)] text-sm text-[var(--text-muted)]">
        Checking session…
      </div>
    );
  }

  return (
    <BrowserRouter>
      {!user ? (
        <Routes>
          <Route path="*" element={<LoginPage />} />
        </Routes>
      ) : (
        <Suspense fallback={<PageFallback />}>
          <Routes>
            <Route element={<AdminShell />}>
              <Route path="/" element={<DashboardPage />} />
              <Route path="/leads" element={<LeadsPage />} />
              <Route path="/projects" element={<ProjectsPage />} />
              <Route path="/meetings" element={<MeetingsPage />} />
              <Route path="/team" element={<TeamPage />} />
              <Route path="/roles" element={<RolePermissionsPage />} />
              <Route path="/activity" element={<ActivityPage />} />
              <Route path="/settings" element={<OrganizationSettingsPage />} />
              <Route path="/ai-settings" element={<AiSettingsPage />} />

              {isSuperadmin && (
                <>
                  <Route path="/superadmin" element={<SuperadminDashboardPage />} />
                  <Route path="/superadmin/organizations" element={<OrganizationsDirectoryPage />} />
                  <Route path="/superadmin/users" element={<PlatformUsersPage />} />
                  <Route path="/superadmin/recordings" element={<PlatformRecordingsPage />} />
                </>
              )}

              <Route path="*" element={<Navigate to={isSuperadmin ? '/superadmin' : '/'} replace />} />
            </Route>
          </Routes>
        </Suspense>
      )}
    </BrowserRouter>
  );
}
