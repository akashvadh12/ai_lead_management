import 'package:flutter_test/flutter_test.dart';
import 'package:resiliencesoft_briefly_ai/core/realtime/realtime_sync_service.dart';
import 'package:resiliencesoft_briefly_ai/core/utils/firestore_utils.dart';

void main() {
  tearDown(() {
    SqlSyncBus.instance.setRealtimeConnected(false);
  });

  test('diffFirestoreSignalDoc skips baseline snapshot and detects org + global changes', () {
    final doc1 = <String, dynamic>{
      'updatedAt': 100,
      'global': <String, dynamic>{'organizations': 100},
      'orgs': <String, dynamic>{
        'org-1': <String, dynamic>{'meetings': 100, 'leads': 90},
        'org-2': <String, dynamic>{'leads': 120},
      },
      'latest': <String, dynamic>{
        'rev': 'r1',
        'ts': 100,
        'orgId': 'org-1',
        'channels': <String>['meetings'],
        'entityId': 'm1',
      },
    };

    expect(diffFirestoreSignalDoc(null, doc1, 'org-1').channels, isEmpty);

    final doc2 = <String, dynamic>{
      'updatedAt': 200,
      'global': <String, dynamic>{'organizations': 100, 'profile': 200},
      'orgs': <String, dynamic>{
        'org-1': <String, dynamic>{'meetings': 200, 'leads': 90},
        'org-2': <String, dynamic>{'leads': 250},
      },
      'latest': <String, dynamic>{
        'rev': 'r2',
        'ts': 200,
        'orgId': 'org-1',
        'channels': <String>['meetings'],
        'entityType': 'meeting',
        'entityId': 'm1',
      },
    };

    final diff1 = diffFirestoreSignalDoc(doc1, doc2, 'org-1');
    expect(diff1.channels.toSet(), {'meetings', 'profile'});
    expect(diff1.entityType, 'meeting');
    expect(diff1.entityId, 'm1');

    final diff2 = diffFirestoreSignalDoc(doc1, doc2, 'org-2');
    expect(diff2.channels.toSet(), {'leads', 'profile'});
  });

  test('diffFirestoreSignalDoc treats latest.rev change within same millisecond as changed', () {
    final prev = <String, dynamic>{
      'updatedAt': 500,
      'orgs': <String, dynamic>{
        'org-1': <String, dynamic>{'meetings': 500},
      },
      'latest': <String, dynamic>{
        'rev': 'rev-a',
        'ts': 500,
        'orgId': 'org-1',
        'channels': <String>['meetings'],
        'entityType': 'meeting',
        'entityId': 'm2',
      },
    };
    final next = <String, dynamic>{
      'updatedAt': 500,
      'orgs': <String, dynamic>{
        'org-1': <String, dynamic>{'meetings': 500},
      },
      'latest': <String, dynamic>{
        'rev': 'rev-b',
        'ts': 500,
        'orgId': 'org-1',
        'channels': <String>['meetings', 'analyses'],
        'entityType': 'meeting',
        'entityId': 'm2',
      },
    };

    final diff = diffFirestoreSignalDoc(prev, next, 'org-1');
    expect(diff.channels.toSet(), {'meetings', 'analyses'});
  });

  test('watchSql skips periodic polling when realtime stream is connected', () async {
    SqlSyncBus.instance.setRealtimeConnected(true);
    var calls = 0;
    final sub = watchSql<int>(
      () async => ++calls,
      const ['meetings'],
      pollInterval: const Duration(milliseconds: 25),
    ).listen((_) {});

    await Future<void>.delayed(const Duration(milliseconds: 80));
    expect(calls, 1); // Initial load only; periodic poll suppressed while connected.

    SqlSyncBus.instance.notify('meetings');
    await Future<void>.delayed(const Duration(milliseconds: 20));
    expect(calls, 2); // Remote/local push triggers immediate reload.

    await sub.cancel();
  });
}
