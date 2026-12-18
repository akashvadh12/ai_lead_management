import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../app/app_config.dart';
import '../../features/activity/data/activity_repository.dart';
import '../../features/ai_analysis/data/ai_analysis_repository.dart';
import '../../features/ai_analysis/data/ai_service.dart';
import '../../features/ai_analysis/data/ai_settings_repository.dart';
import '../../features/app_version/data/app_version_service.dart';
import '../../features/authentication/data/auth_repository.dart';
import '../../features/dashboard/data/dashboard_repository.dart';
import '../../features/leads/data/lead_repository.dart';
import '../../features/meetings/data/meeting_audio_store.dart';
import '../../features/meetings/data/meeting_processor.dart';
import '../../features/meetings/data/meeting_repository.dart';
import '../../features/meetings/data/meeting_storage_service.dart';
import '../../features/organizations/data/organization_repository.dart';
import '../../features/plans/data/plan_repository.dart';
import '../../features/projects/data/project_repository.dart';
import '../../features/team/data/team_repository.dart';
import '../network/api_client.dart';
import '../realtime/realtime_sync_service.dart';

class AppDependencies {
  AppDependencies({
    required this.auth,
    required this.organizations,
    required this.team,
    required this.leads,
    required this.projects,
    required this.activity,
    required this.dashboard,
    required this.aiSettings,
    required this.ai,
    required this.aiAnalyses,
    required this.meetings,
    required this.meetingAudio,
    required this.meetingStorage,
    required this.plans,
    required this.appVersion,
    required this.api,
    this.realtimeSync,
  });

  static Future<AppDependencies> firebase() async {
    final auth = FirebaseAuth.instance;
    final api = ApiClient(
      baseUrl: AppConfig.resolvedApiBaseUrl(isAndroid: defaultTargetPlatform == TargetPlatform.android),
      tokenProvider: ({bool forceRefresh = false}) async {
        final user = auth.currentUser;
        if (user == null) return null;
        return user.getIdToken(forceRefresh);
      },
    );
    final aiSettings = AiSettingsRepository(api: api);
    final ai = AiService(settings: aiSettings, api: api);
    return AppDependencies(
      api: api,
      auth: AuthRepository(auth, api),
      organizations: OrganizationRepository(api),
      team: TeamRepository(api),
      leads: LeadRepository(api),
      projects: ProjectRepository(api),
      activity: ActivityRepository(api),
      dashboard: DashboardRepository(api),
      aiSettings: aiSettings,
      ai: ai,
      aiAnalyses: AiAnalysisRepository(api),
      meetings: MeetingRepository(api),
      meetingAudio: MeetingAudioStore(),
      meetingStorage: MeetingStorageService(api),
      plans: PlanRepository(api),
      appVersion: AppVersionService(api: api),
      realtimeSync: RealtimeSyncService(),
    );
  }

  final ApiClient api;
  final AuthRepository auth;
  final OrganizationRepository organizations;
  final TeamRepository team;
  final LeadRepository leads;
  final ProjectRepository projects;
  final ActivityRepository activity;
  final DashboardRepository dashboard;
  final AiSettingsRepository aiSettings;
  final AiService ai;
  final AiAnalysisRepository aiAnalyses;
  final MeetingRepository meetings;
  final MeetingAudioStore meetingAudio;
  final MeetingStorageService meetingStorage;
  final PlanRepository plans;
  final AppVersionService appVersion;
  final RealtimeSyncService? realtimeSync;

  MeetingProcessor get meetingProcessor =>
      MeetingProcessor(ai: ai, meetings: meetings, storage: meetingStorage);

  Widget provide({required Widget child}) => MultiRepositoryProvider(
    providers: [
      RepositoryProvider.value(value: api),
      RepositoryProvider.value(value: auth),
      RepositoryProvider.value(value: organizations),
      RepositoryProvider.value(value: team),
      RepositoryProvider.value(value: leads),
      RepositoryProvider.value(value: projects),
      RepositoryProvider.value(value: activity),
      RepositoryProvider.value(value: dashboard),
      RepositoryProvider.value(value: aiSettings),
      RepositoryProvider.value(value: ai),
      RepositoryProvider.value(value: aiAnalyses),
      RepositoryProvider.value(value: meetings),
      RepositoryProvider.value(value: meetingAudio),
      RepositoryProvider.value(value: meetingStorage),
      RepositoryProvider.value(value: plans),
      RepositoryProvider.value(value: appVersion),
      RepositoryProvider(create: (_) => meetingProcessor),
    ],
    child: child,
  );
}
