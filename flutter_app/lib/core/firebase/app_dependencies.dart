import 'package:cloud_functions/cloud_functions.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:firebase_storage/firebase_storage.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../app/app_config.dart';
import '../../features/activity/data/activity_repository.dart';
import '../../features/ai_analysis/data/ai_analysis_repository.dart';
import '../../features/ai_analysis/data/ai_service.dart';
import '../../features/ai_analysis/data/ai_settings_repository.dart';
import '../../features/authentication/data/auth_repository.dart';
import '../../features/dashboard/data/dashboard_repository.dart';
import '../../features/leads/data/lead_repository.dart';
import '../../features/meetings/data/meeting_audio_store.dart';
import '../../features/meetings/data/meeting_processor.dart';
import '../../features/meetings/data/meeting_repository.dart';
import '../../features/meetings/data/meeting_storage_service.dart';
import '../../features/organizations/data/organization_repository.dart';
import '../../features/projects/data/project_repository.dart';
import '../../features/team/data/team_repository.dart';
import '../../generated/dataconnect/default.dart';
import 'callable_client.dart';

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
  });

  static Future<AppDependencies> firebase() async {
    final auth = FirebaseAuth.instance;
    final connector = DefaultConnector.instance;
    final callable = FirebaseCallableClient(
      FirebaseFunctions.instanceFor(region: AppConfig.functionsRegion),
    );
    final aiSettings = AiSettingsRepository(callable: callable, connector: connector);
    if (auth.currentUser != null) {
      await aiSettings.syncFromSql();
    }
    final ai = AiService(settings: aiSettings);
    return AppDependencies(
      auth: AuthRepository(auth, connector),
      organizations: OrganizationRepository(callable, connector),
      team: TeamRepository(callable, connector),
      leads: LeadRepository(callable, connector),
      projects: ProjectRepository(callable, connector),
      activity: ActivityRepository(connector),
      dashboard: DashboardRepository(connector),
      aiSettings: aiSettings,
      ai: ai,
      aiAnalyses: AiAnalysisRepository(connector),
      meetings: MeetingRepository(connector),
      meetingAudio: MeetingAudioStore(),
      meetingStorage: MeetingStorageService(FirebaseStorage.instance),
    );
  }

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

  MeetingProcessor get meetingProcessor =>
      MeetingProcessor(ai: ai, meetings: meetings, analyses: aiAnalyses);

  Widget provide({required Widget child}) => MultiRepositoryProvider(
    providers: [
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
      RepositoryProvider(create: (_) => meetingProcessor),
    ],
    child: child,
  );
}
