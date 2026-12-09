import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:cloud_functions/cloud_functions.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:hive/hive.dart';
import 'package:shared_preferences/shared_preferences.dart';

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
import '../../features/organizations/data/organization_repository.dart';
import '../../features/projects/data/project_repository.dart';
import '../../features/team/data/team_repository.dart';
import 'callable_client.dart';

/// Repositories shared by the whole app, created once Firebase is ready and
/// exposed to widgets / Cubits through [RepositoryProvider]s.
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
  });

  static Future<AppDependencies> firebase(SharedPreferences preferences, Box aiBox, Box audioBox) async {
    final auth = FirebaseAuth.instance;
    final db = FirebaseFirestore.instance;
    final callable = FirebaseCallableClient(
      FirebaseFunctions.instanceFor(region: AppConfig.functionsRegion),
    );
    final aiSettings = AiSettingsRepository(box: aiBox);
    await aiSettings.migrateFromSharedPreferences(preferences);
    final ai = AiService(settings: aiSettings);
    final aiAnalyses = AiAnalysisRepository(db);
    final meetings = MeetingRepository(db);
    return AppDependencies(
      auth: AuthRepository(auth, db),
      organizations: OrganizationRepository(db, callable, auth),
      team: TeamRepository(db, callable),
      leads: LeadRepository(db, callable),
      projects: ProjectRepository(db, callable),
      activity: ActivityRepository(db),
      dashboard: DashboardRepository(db),
      aiSettings: aiSettings,
      ai: ai,
      aiAnalyses: aiAnalyses,
      meetings: meetings,
      meetingAudio: MeetingAudioStore(audioBox),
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
      RepositoryProvider(create: (_) => meetingProcessor),
    ],
    child: child,
  );
}
