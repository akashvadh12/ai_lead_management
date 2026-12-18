/// Central place for app-wide identity and environment settings.
///
/// RENAMING THE APP: change [appName] / [appTagline] here. Platform labels
/// (Android label, iOS display name, web title) are listed in README.md.
class AppConfig {
  const AppConfig._();

  /// User-facing product name. Never hard-code the product name elsewhere.
  static const String appName = 'Resiliencesoft Briefly AI';

  /// Short tagline used on the splash and auth screens.
  static const String appTagline = 'Leads, projects and meeting intelligence';

  /// Region where the Cloud Functions are deployed. Must match
  /// `REGION` in `functions/src/lib/config.ts`.
  static const String functionsRegion = 'us-central1';

  /// Run against the local Firebase Emulator Suite instead of a real project:
  /// `flutter run --dart-define=USE_FIREBASE_EMULATOR=true`.
  static const bool useEmulator = bool.fromEnvironment('USE_FIREBASE_EMULATOR');

  /// Host of the emulator suite. Defaults to 10.0.2.2 on the Android emulator
  /// and localhost elsewhere; override with `--dart-define=FIREBASE_EMULATOR_HOST=...`.
  static const String emulatorHostOverride = String.fromEnvironment('FIREBASE_EMULATOR_HOST');

  /// Demo project id used with the emulator (no cloud project needed).
  /// Must match `.firebaserc` / scripts.
  static const String emulatorProjectId = 'demo-lead-intel';

  /// Emulator ports, mirrored from firebase.json.
  static const int authEmulatorPort = 9095;
  static const int firestoreEmulatorPort = 8095;
  static const int functionsEmulatorPort = 5095;
  static const int storageEmulatorPort = 9195;
  static const int dataConnectEmulatorPort = 9399;

  /// Whether the Cloud Functions in `functions/` are deployed. They need the
  /// Firebase Blaze plan; on the free Spark plan they are not, so features
  /// that depend on them (team invites, role changes, activity log) are hidden
  /// and deletes run as client-side cascades allowed by the Security Rules.
  /// Enable with `--dart-define=CLOUD_FUNCTIONS_ENABLED=true` after deploying.
  static const bool cloudFunctionsEnabled = bool.fromEnvironment('CLOUD_FUNCTIONS_ENABLED');

  /// Page size used for list screens (leads, projects).
  static const int pageSize = 50;

  /// Store URLs used when prompting users to update the mobile app.
  static const String androidPlayStoreUrl =
      'https://play.google.com/store/apps/details?id=com.resiliencesoft.briefly_ai';
  static const String iosAppStoreUrl = String.fromEnvironment('IOS_APP_STORE_URL');

  /// Base URL for the unified Next.js `/api/v1` backend.
  /// Override with `--dart-define=API_BASE_URL=https://...` when building.
  static const String apiBaseUrlOverride = String.fromEnvironment('API_BASE_URL');
  static const String defaultApiBaseUrl = 'https://resiliencesoft-briefly-ai.vercel.app';

  static String resolvedApiBaseUrl({bool isAndroid = false}) {
    if (apiBaseUrlOverride.isNotEmpty) {
      return apiBaseUrlOverride.replaceFirst(RegExp(r'/$'), '');
    }
    if (!useEmulator) return defaultApiBaseUrl;
    final host = emulatorHostOverride.isNotEmpty
        ? emulatorHostOverride
        : (isAndroid ? '10.0.2.2' : 'localhost');
    return 'http://$host:3000';
  }
}
