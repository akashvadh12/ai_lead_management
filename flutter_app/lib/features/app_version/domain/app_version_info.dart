import 'package:equatable/equatable.dart';

class AppVersionInfo extends Equatable {
  const AppVersionInfo({
    required this.currentVersion,
    required this.latestVersion,
    required this.updateAvailable,
    required this.forceUpdate,
    required this.releaseNotes,
    required this.storeUrl,
  });

  final String currentVersion;
  final String latestVersion;
  final bool updateAvailable;
  final bool forceUpdate;
  final String releaseNotes;
  final String storeUrl;

  factory AppVersionInfo.fromJson(Map<String, dynamic> json) {
    return AppVersionInfo(
      currentVersion: (json['currentVersion'] as String? ?? '').trim(),
      latestVersion: (json['latestVersion'] as String? ?? '').trim(),
      updateAvailable: json['updateAvailable'] == true,
      forceUpdate: json['forceUpdate'] == true,
      releaseNotes: (json['releaseNotes'] as String? ?? '').trim(),
      storeUrl: (json['storeUrl'] as String? ?? '').trim(),
    );
  }

  @override
  List<Object?> get props => [
        currentVersion,
        latestVersion,
        updateAvailable,
        forceUpdate,
        releaseNotes,
        storeUrl,
      ];
}
