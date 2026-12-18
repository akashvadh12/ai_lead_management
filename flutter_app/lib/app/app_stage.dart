import '../features/authentication/presentation/session_cubit.dart';
import '../features/organizations/presentation/organization_cubit.dart';

/// Where the signed-in user currently is in the onboarding funnel.
enum AppStage { loading, signedOut, unverified, needsOrganization, ready }

class AppRoutes {
  const AppRoutes._();
  static const splash = '/splash';
  static const login = '/login';
  static const register = '/register';
  static const forgotPassword = '/forgot-password';
  static const verifyEmail = '/verify-email';
  static const organizations = '/organizations';
  static const createOrganization = '/organizations/new';
  static const home = '/home';
  static const leads = '/leads';
  static const projects = '/projects';
  static const profile = '/profile';
  static const meetings = '/meetings';

  static String lead(String leadId) => '/leads/$leadId';
  static String editLead(String leadId) => '/leads/$leadId/edit';
  static String newProject(String leadId) => '/leads/$leadId/projects/new';
  static const newProjectStandalone = '/projects/new';
  static String newProjectInProjects(String leadId) => '/projects/new/$leadId';
  static String project(String leadId, String projectId) => '/projects/$leadId/$projectId';
  static String editProject(String leadId, String projectId) => '/projects/$leadId/$projectId/edit';
  static const organizationSettings = '/profile/organization';
  static const team = '/profile/team';
  static String member(String userId) => '/profile/team/$userId';
  static const roles = '/profile/roles';
  static const activity = '/profile/activity';
  static const aiSettings = '/profile/ai';
  static const appVersion = '/profile/version';
  static String newAiAnalysis(String leadId, String projectId) => startMeeting(leadId: leadId, projectId: projectId);

  /// Full-screen "start a meeting" flow (outside the tab shell).
  static String startMeeting({String? title, String? leadId, String? projectId, bool autostart = false}) =>
      Uri(path: '/meeting/new', queryParameters: {
        if (title != null && title.trim().isNotEmpty) 'title': title.trim(),
        'leadId': ?leadId,
        'projectId': ?projectId,
        if (autostart) 'autostart': '1',
      }).toString();
  static String meeting(String meetingId) => '/meeting/$meetingId';
  static String projectPlans(String leadId, String projectId) => '/projects/$leadId/$projectId/plans';
  static String projectPlan(String leadId, String projectId, String planId) =>
      '/projects/$leadId/$projectId/plans/$planId';
  static String aiAnalysis(String leadId, String projectId, String analysisId) =>
      '/projects/$leadId/$projectId/ai/$analysisId';

  static const authRoutes = {login, register, forgotPassword};
}

/// Pure redirect logic (unit-tested in test/app/redirect_test.dart).
String? resolveRedirect({required AppStage stage, required String location}) {
  switch (stage) {
    case AppStage.loading:
      return location == AppRoutes.splash ? null : AppRoutes.splash;
    case AppStage.signedOut:
      return AppRoutes.authRoutes.contains(location) ? null : AppRoutes.login;
    case AppStage.unverified:
      return location == AppRoutes.verifyEmail ? null : AppRoutes.verifyEmail;
    case AppStage.needsOrganization:
      return (location == AppRoutes.organizations || location == AppRoutes.createOrganization)
          ? null
          : AppRoutes.organizations;
    case AppStage.ready:
      if (location == AppRoutes.splash ||
          location == AppRoutes.verifyEmail ||
          AppRoutes.authRoutes.contains(location)) {
        return AppRoutes.home;
      }
      return null;
  }
}

/// Derives the onboarding stage from the global Cubit states.
AppStage computeStage(SessionState session, OrganizationState organization) {
  switch (session.status) {
    case SessionStatus.unknown:
      return AppStage.loading;
    case SessionStatus.signedOut:
      return AppStage.signedOut;
    case SessionStatus.signedIn:
      if (!session.emailVerified) return AppStage.unverified;
      if (organization.uid != session.uid || organization.isResolving) return AppStage.loading;
      if (organization.activeOrganizationId == null) return AppStage.needsOrganization;
      return AppStage.ready;
  }
}
