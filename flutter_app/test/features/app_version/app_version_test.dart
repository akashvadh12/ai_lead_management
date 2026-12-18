import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:resiliencesoft_briefly_ai/core/network/api_client.dart';
import 'package:resiliencesoft_briefly_ai/features/app_version/data/app_version_service.dart';
import 'package:resiliencesoft_briefly_ai/features/app_version/domain/app_version_info.dart';
import 'package:resiliencesoft_briefly_ai/features/app_version/presentation/update_available_dialog.dart';

AppVersionService _fakeService({List<Uri>? launched}) {
  final api = ApiClient(
    baseUrl: 'https://example.test',
    tokenProvider: ({bool forceRefresh = false}) async => null,
  );
  return AppVersionService(
    api: api,
    installedVersionReader: () async => '1.0.0+1',
    platformOverride: 'android',
    storeLauncher: (uri) async {
      launched?.add(uri);
      return true;
    },
  );
}

void main() {
  test('AppVersionInfo.fromJson parses response fields', () {
    final info = AppVersionInfo.fromJson({
      'currentVersion': '1.0.0+1',
      'latestVersion': '1.0.1+24',
      'updateAvailable': true,
      'forceUpdate': false,
      'releaseNotes': 'Added tutorials',
      'storeUrl': 'https://play.google.com/store/apps/details?id=com.resiliencesoft.briefly_ai',
    });

    expect(info.currentVersion, '1.0.0+1');
    expect(info.latestVersion, '1.0.1+24');
    expect(info.updateAvailable, isTrue);
    expect(info.forceUpdate, isFalse);
    expect(info.releaseNotes, 'Added tutorials');
    expect(info.storeUrl, contains('com.resiliencesoft.briefly_ai'));
  });

  testWidgets('Normal update dialog shows Later and Update; Later closes and suppresses repeat', (tester) async {
    final launched = <Uri>[];
    final service = _fakeService(launched: launched);
    const info = AppVersionInfo(
      currentVersion: '1.0.0+1',
      latestVersion: '1.0.1+24',
      updateAvailable: true,
      forceUpdate: false,
      releaseNotes: 'Added tutorials',
      storeUrl: 'https://play.google.com/store/apps/details?id=com.resiliencesoft.briefly_ai',
    );

    await tester.pumpWidget(
      MaterialApp(
        home: Builder(
          builder: (context) => Scaffold(
            body: ElevatedButton(
              onPressed: () => showUpdateAvailableDialog(context, info: info, service: service),
              child: const Text('Open'),
            ),
          ),
        ),
      ),
    );

    await tester.tap(find.text('Open'));
    await tester.pumpAndSettle();

    expect(find.text('New Version Available'), findsOneWidget);
    expect(find.text('Added tutorials'), findsOneWidget);
    expect(find.text('Later'), findsOneWidget);
    expect(find.text('Update'), findsOneWidget);

    await tester.tap(find.text('Later'));
    await tester.pumpAndSettle();

    expect(find.text('New Version Available'), findsNothing);
    expect(service.isLaterDismissed, isTrue);

    // Second call during same session does not re-open dialog.
    await tester.tap(find.text('Open'));
    await tester.pumpAndSettle();
    expect(find.text('New Version Available'), findsNothing);
  });

  testWidgets('Force update dialog has no Later button, cannot be barrier-dismissed, and stays open on Update Now', (tester) async {
    final launched = <Uri>[];
    final service = _fakeService(launched: launched);
    const info = AppVersionInfo(
      currentVersion: '1.0.0+1',
      latestVersion: '1.0.2+30',
      updateAvailable: true,
      forceUpdate: true,
      releaseNotes: 'Critical fix',
      storeUrl: 'https://play.google.com/store/apps/details?id=com.resiliencesoft.briefly_ai',
    );

    await tester.pumpWidget(
      MaterialApp(
        home: Builder(
          builder: (context) => Scaffold(
            body: ElevatedButton(
              onPressed: () => showUpdateAvailableDialog(context, info: info, service: service),
              child: const Text('Open'),
            ),
          ),
        ),
      ),
    );

    await tester.tap(find.text('Open'));
    await tester.pumpAndSettle();

    expect(find.text('Update Required'), findsOneWidget);
    expect(find.text('Later'), findsNothing);
    expect(find.text('Update Now'), findsOneWidget);

    // Barrier tap must NOT dismiss force update dialog.
    await tester.tapAt(const Offset(5, 5));
    await tester.pumpAndSettle();
    expect(find.text('Update Required'), findsOneWidget);

    // Tapping Update Now launches store URL and keeps dialog open.
    await tester.tap(find.text('Update Now'));
    await tester.pumpAndSettle();
    expect(launched.length, 1);
    expect(launched.first.toString(), contains('com.resiliencesoft.briefly_ai'));
    expect(find.text('Update Required'), findsOneWidget);
  });
}
