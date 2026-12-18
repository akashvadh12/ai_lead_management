import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../features/activity/presentation/activity_screen.dart';
import '../features/ai_analysis/presentation/ai_settings_screen.dart';
import '../features/ai_analysis/presentation/analysis_details_screen.dart';
import '../features/app_version/presentation/app_version_screen.dart';
import '../features/authentication/presentation/session_cubit.dart';
import '../features/authentication/presentation/forgot_password_screen.dart';
import '../features/authentication/presentation/login_screen.dart';
import '../features/authentication/presentation/register_screen.dart';
import '../features/authentication/presentation/splash_screen.dart';
import '../features/authentication/presentation/verify_email_screen.dart';
import '../features/dashboard/presentation/dashboard_screen.dart';
import '../features/leads/presentation/lead_details_screen.dart';
import '../features/leads/presentation/lead_form_screen.dart';
import '../features/leads/presentation/leads_screen.dart';
import '../features/meetings/presentation/meeting_details_screen.dart';
import '../features/meetings/presentation/meetings_screen.dart';
import '../features/meetings/presentation/start_meeting_screen.dart';
import '../features/organizations/presentation/create_organization_screen.dart';
import '../features/organizations/presentation/organization_cubit.dart';
import '../features/organizations/presentation/organization_select_screen.dart';
import '../features/organizations/presentation/organization_settings_screen.dart';
import '../features/plans/presentation/plan_detail_screen.dart';
import '../features/plans/presentation/project_plans_screen.dart';
import '../features/profile/presentation/profile_screen.dart';
import '../features/projects/presentation/project_details_screen.dart';
import '../features/projects/presentation/project_form_screen.dart';
import '../features/projects/presentation/projects_screen.dart';
import '../features/team/presentation/member_details_screen.dart';
import '../features/team/presentation/members_screen.dart';
import '../features/team/presentation/role_permissions_screen.dart';
import '../shared/widgets/home_shell.dart';
import 'app_stage.dart';

/// Re-evaluates redirects whenever the onboarding stage changes.
class _StageNotifier extends ValueNotifier<AppStage> {
  _StageNotifier(this.session, this.organization) : super(computeStage(session.state, organization.state)) {
    _subs = [
      session.stream.listen((_) => _update()),
      organization.stream.listen((_) => _update()),
    ];
  }

  final SessionCubit session;
  final OrganizationCubit organization;
  late final List<StreamSubscription<Object?>> _subs;

  void _update() => value = computeStage(session.state, organization.state);

  @override
  void dispose() {
    for (final s in _subs) {
      s.cancel();
    }
    super.dispose();
  }
}

GoRouter createRouter({required SessionCubit session, required OrganizationCubit organization}) {
  final rootKey = GlobalKey<NavigatorState>(debugLabel: 'root');
  final refresh = _StageNotifier(session, organization);
  final router = GoRouter(
    navigatorKey: rootKey,
    initialLocation: AppRoutes.splash,
    refreshListenable: refresh,
    debugLogDiagnostics: kDebugMode,
    redirect: (context, state) => resolveRedirect(stage: refresh.value, location: state.matchedLocation),
    routes: [
      GoRoute(path: AppRoutes.splash, builder: (_, _) => const SplashScreen()),
      GoRoute(path: AppRoutes.login, builder: (_, _) => const LoginScreen()),
      GoRoute(path: AppRoutes.register, builder: (_, _) => const RegisterScreen()),
      GoRoute(path: AppRoutes.forgotPassword, builder: (_, _) => const ForgotPasswordScreen()),
      GoRoute(path: AppRoutes.verifyEmail, builder: (_, _) => const VerifyEmailScreen()),
      GoRoute(
        path: AppRoutes.organizations,
        builder: (_, _) => const OrganizationSelectScreen(),
        routes: [GoRoute(path: 'new', builder: (_, _) => const CreateOrganizationScreen())],
      ),
      // Full-screen meeting flow (no bottom bar). Must precede '/meeting/:id'.
      GoRoute(
        path: '/meeting/new',
        parentNavigatorKey: rootKey,
        builder: (_, state) {
          final q = state.uri.queryParameters;
          return StartMeetingScreen(
            initialTitle: q['title'] ?? '',
            leadId: q['leadId'],
            projectId: q['projectId'],
            autostart: q['autostart'] == '1',
          );
        },
      ),
      GoRoute(
        path: '/meeting/:meetingId',
        parentNavigatorKey: rootKey,
        builder: (_, state) => MeetingDetailsScreen(meetingId: state.pathParameters['meetingId']!),
      ),
      GoRoute(
        path: AppRoutes.meetings,
        parentNavigatorKey: rootKey,
        builder: (_, _) => const MeetingsScreen(),
      ),
      StatefulShellRoute.indexedStack(
        // No page transition: the shell (and its bottom bar) must appear exactly as built.
        pageBuilder: (context, state, shell) => NoTransitionPage<void>(child: HomeShell(shell: shell)),
        branches: [
          StatefulShellBranch(routes: [
            GoRoute(path: AppRoutes.home, builder: (_, _) => const DashboardScreen()),
          ]),
          StatefulShellBranch(routes: [
            GoRoute(
              path: AppRoutes.leads,
              builder: (_, _) => const LeadsScreen(),
              routes: [
                GoRoute(
                  path: 'new',
                  parentNavigatorKey: rootKey,
                  builder: (_, _) => const LeadFormScreen(),
                ),
                GoRoute(
                  path: ':leadId',
                  parentNavigatorKey: rootKey,
                  builder: (_, state) => LeadDetailsScreen(leadId: state.pathParameters['leadId']!),
                  routes: [
                    GoRoute(
                      path: 'edit',
                      parentNavigatorKey: rootKey,
                      builder: (_, state) => LeadFormScreen(leadId: state.pathParameters['leadId']),
                    ),
                    GoRoute(
                      path: 'projects/new',
                      parentNavigatorKey: rootKey,
                      builder: (_, state) => ProjectFormScreen(leadId: state.pathParameters['leadId']!),
                    ),
                  ],
                ),
              ],
            ),
          ]),
          StatefulShellBranch(routes: [
            GoRoute(
              path: AppRoutes.projects,
              builder: (_, _) => const ProjectsScreen(),
              routes: [
                GoRoute(
                  path: 'new',
                  parentNavigatorKey: rootKey,
                  builder: (_, _) => const ProjectFormScreen(),
                ),
                GoRoute(
                  path: 'new/:leadId',
                  parentNavigatorKey: rootKey,
                  builder: (_, state) => ProjectFormScreen(leadId: state.pathParameters['leadId']!),
                ),
                GoRoute(
                  path: ':leadId/:projectId',
                  parentNavigatorKey: rootKey,
                  builder: (_, state) => ProjectDetailsScreen(
                    leadId: state.pathParameters['leadId']!,
                    projectId: state.pathParameters['projectId']!,
                  ),
                  routes: [
                    GoRoute(
                      path: 'edit',
                      parentNavigatorKey: rootKey,
                      builder: (_, state) => ProjectFormScreen(
                        leadId: state.pathParameters['leadId']!,
                        projectId: state.pathParameters['projectId'],
                      ),
                    ),
                    GoRoute(
                      path: 'plans',
                      parentNavigatorKey: rootKey,
                      builder: (_, state) => ProjectPlansScreen(
                        leadId: state.pathParameters['leadId']!,
                        projectId: state.pathParameters['projectId']!,
                      ),
                      routes: [
                        GoRoute(
                          path: ':planId',
                          parentNavigatorKey: rootKey,
                          builder: (_, state) => PlanDetailScreen(
                            projectId: state.pathParameters['projectId']!,
                            planId: state.pathParameters['planId']!,
                          ),
                        ),
                      ],
                    ),
                    GoRoute(
                      path: 'ai/:analysisId',
                      parentNavigatorKey: rootKey,
                      builder: (_, state) => AnalysisDetailsScreen(
                        leadId: state.pathParameters['leadId']!,
                        projectId: state.pathParameters['projectId']!,
                        analysisId: state.pathParameters['analysisId']!,
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ]),
          StatefulShellBranch(routes: [
            GoRoute(
              path: AppRoutes.profile,
              builder: (_, _) => const ProfileScreen(),
              routes: [
                GoRoute(
                  path: 'organization',
                  parentNavigatorKey: rootKey,
                  builder: (_, _) => const OrganizationSettingsScreen(),
                ),
                GoRoute(
                  path: 'team',
                  parentNavigatorKey: rootKey,
                  builder: (_, _) => const MembersScreen(),
                  routes: [
                    GoRoute(
                      path: ':userId',
                      parentNavigatorKey: rootKey,
                      builder: (_, state) => MemberDetailsScreen(userId: state.pathParameters['userId']!),
                    ),
                  ],
                ),
                GoRoute(
                  path: 'roles',
                  parentNavigatorKey: rootKey,
                  builder: (_, _) => const RolePermissionsScreen(),
                ),
                GoRoute(
                  path: 'activity',
                  parentNavigatorKey: rootKey,
                  builder: (_, _) => const ActivityScreen(),
                ),
                GoRoute(
                  path: 'ai',
                  parentNavigatorKey: rootKey,
                  builder: (_, _) => const AiSettingsScreen(),
                ),
                GoRoute(
                  path: 'version',
                  parentNavigatorKey: rootKey,
                  builder: (_, _) => const AppVersionScreen(),
                ),
              ],
            ),
          ]),
        ],
      ),
    ],
    errorBuilder: (context, state) => Scaffold(
      appBar: AppBar(),
      body: Center(child: Text('Page not found: ${state.uri.path}')),
    ),
  );
  _disposers[router] = refresh.dispose;
  return router;
}

final _disposers = Expando<VoidCallback>('router-disposers');

/// Disposes the router together with its refresh notifier.
extension RouterDisposal on GoRouter {
  void disposeAll() {
    _disposers[this]?.call();
    dispose();
  }
}
