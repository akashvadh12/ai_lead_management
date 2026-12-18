import 'package:flutter/foundation.dart';
import 'package:package_info_plus/package_info_plus.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../../app/app_config.dart';
import '../../../core/network/api_client.dart';
import '../domain/app_version_info.dart';

typedef InstalledVersionReader = Future<String> Function();
typedef StoreUrlLauncher = Future<bool> Function(Uri uri);

class AppVersionService {
  AppVersionService({
    required this.api,
    this.installedVersionReader,
    this.storeLauncher,
    this.platformOverride,
  });

  final ApiClient api;
  final InstalledVersionReader? installedVersionReader;
  final StoreUrlLauncher? storeLauncher;
  final String? platformOverride;

  String? _cachedInstalledVersion;
  AppVersionInfo? _cachedInfo;
  bool _laterDismissed = false;
  bool _dialogShowing = false;

  AppVersionInfo? get cachedInfo => _cachedInfo;
  bool get isLaterDismissed => _laterDismissed;
  bool get isDialogShowing => _dialogShowing;

  void markLaterDismissed() {
    _laterDismissed = true;
  }

  void setDialogShowing(bool showing) {
    _dialogShowing = showing;
  }

  String? get currentPlatform {
    if (platformOverride != null) return platformOverride;
    if (kIsWeb) return null;
    return switch (defaultTargetPlatform) {
      TargetPlatform.android => 'android',
      TargetPlatform.iOS => 'ios',
      _ => null,
    };
  }

  String defaultStoreUrlForPlatform(String? platform) {
    return switch (platform) {
      'android' => AppConfig.androidPlayStoreUrl,
      'ios' => AppConfig.iosAppStoreUrl,
      _ => AppConfig.androidPlayStoreUrl,
    };
  }

  Future<String> getInstalledVersion() async {
    if (_cachedInstalledVersion != null) return _cachedInstalledVersion!;
    if (installedVersionReader != null) {
      _cachedInstalledVersion = await installedVersionReader!();
      return _cachedInstalledVersion!;
    }
    final info = await PackageInfo.fromPlatform();
    final build = info.buildNumber.trim();
    final formatted = build.isNotEmpty ? '${info.version}+$build' : info.version;
    _cachedInstalledVersion = formatted;
    return formatted;
  }

  /// Checks `/api/v1/app-version/check` for updates. Returns `null` on unsupported
  /// platforms or network errors so app startup is never blocked offline.
  Future<AppVersionInfo?> checkForUpdate() async {
    final platform = currentPlatform;
    if (platform == null) return null;
    try {
      final installed = await getInstalledVersion();
      final data = await api.get(
        '/app-version/check',
        query: {
          'platform': platform,
          'currentVersion': installed,
        },
      );
      final info = AppVersionInfo.fromJson(data);
      _cachedInfo = info;
      return info;
    } catch (_) {
      return null;
    }
  }

  Future<bool> openStore([String? overrideUrl]) async {
    final raw = (overrideUrl != null && overrideUrl.trim().isNotEmpty)
        ? overrideUrl.trim()
        : defaultStoreUrlForPlatform(currentPlatform);
    if (raw.isEmpty) return false;
    final uri = Uri.tryParse(raw);
    if (uri == null) return false;
    if (storeLauncher != null) {
      return storeLauncher!(uri);
    }
    return launchUrl(uri, mode: LaunchMode.externalApplication);
  }
}
