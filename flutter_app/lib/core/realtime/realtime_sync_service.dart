import 'dart:async';

import 'package:cloud_firestore/cloud_firestore.dart';

import '../utils/firestore_utils.dart';

const List<String> _kKnownChannels = <String>[
  'meetings',
  'analyses',
  'projects',
  'plans',
  'leads',
  'lead_notes',
  'team',
  'activity',
  'notifications',
  'dashboard',
  'organizations',
  'profile',
];

class SyncSignalDiffResult {
  const SyncSignalDiffResult({
    required this.channels,
    this.rev,
    this.orgId,
    this.entityType,
    this.entityId,
    this.projectId,
    this.actorUid,
  });

  final List<String> channels;
  final String? rev;
  final String? orgId;
  final String? entityType;
  final String? entityId;
  final String? projectId;
  final String? actorUid;
}

Map<String, dynamic> _asMap(Object? raw) =>
    raw is Map ? Map<String, dynamic>.from(raw) : const <String, dynamic>{};

int _asInt(Object? raw) => raw is num ? raw.toInt() : 0;

/// Pure diff helper matching `admin_web`'s `diffSyncSignalDoc`.
SyncSignalDiffResult diffFirestoreSignalDoc(
  Map<String, dynamic>? prev,
  Map<String, dynamic>? next,
  String? activeOrgId,
) {
  final nextLatest = _asMap(next?['latest']);
  final prevLatest = _asMap(prev?['latest']);
  final rev = asNullableString(nextLatest['rev']);
  final orgId = asNullableString(nextLatest['orgId']);
  final entityType = asNullableString(nextLatest['entityType']);
  final entityId = asNullableString(nextLatest['entityId']);
  final projectId = asNullableString(nextLatest['projectId']);
  final actorUid = asNullableString(nextLatest['actorUid']);

  if (prev == null || next == null) {
    return SyncSignalDiffResult(
      channels: const <String>[],
      rev: rev,
      orgId: orgId,
      entityType: entityType,
      entityId: entityId,
      projectId: projectId,
      actorUid: actorUid,
    );
  }

  final changed = <String>{};
  final nextGlobal = _asMap(next['global']);
  final prevGlobal = _asMap(prev['global']);
  for (final ch in _kKnownChannels) {
    if (_asInt(nextGlobal[ch]) > _asInt(prevGlobal[ch])) {
      changed.add(ch);
    }
  }

  if (activeOrgId != null && activeOrgId.isNotEmpty) {
    final nextOrg = _asMap(_asMap(next['orgs'])[activeOrgId]);
    final prevOrg = _asMap(_asMap(prev['orgs'])[activeOrgId]);
    for (final ch in _kKnownChannels) {
      if (_asInt(nextOrg[ch]) > _asInt(prevOrg[ch])) {
        changed.add(ch);
      }
    }
  }

  final prevRev = asNullableString(prevLatest['rev']);
  if (rev != null &&
      rev != prevRev &&
      (orgId == null || activeOrgId == null || activeOrgId.isEmpty || orgId == activeOrgId)) {
    for (final ch in asStringList(nextLatest['channels'])) {
      changed.add(ch);
    }
  }

  return SyncSignalDiffResult(
    channels: changed.toList(),
    rev: rev,
    orgId: orgId,
    entityType: entityType,
    entityId: entityId,
    projectId: projectId,
    actorUid: actorUid,
  );
}

/// Watches `sync_users/{uid}` in Cloud Firestore and bridges remote change
/// signals into [SqlSyncBus] so all Flutter `StreamBuilder`s and cubits update
/// immediately without periodic API polling.
class RealtimeSyncService {
  RealtimeSyncService({this.firestore});

  final FirebaseFirestore? firestore;
  StreamSubscription<DocumentSnapshot<Map<String, dynamic>>>? _sub;
  Timer? _debounce;
  String? _uid;
  String? _activeOrgId;
  Map<String, dynamic>? _prevDoc;
  final Set<String> _pendingChannels = <String>{};
  SyncSignalDiffResult? _pendingMeta;

  void syncTarget({required String? uid, required String? activeOrgId}) {
    _activeOrgId = activeOrgId;
    if (uid == _uid) return;

    _sub?.cancel();
    _sub = null;
    _debounce?.cancel();
    _debounce = null;
    _pendingChannels.clear();
    _pendingMeta = null;
    _prevDoc = null;
    _uid = uid;

    if (uid == null || uid.isEmpty) {
      SqlSyncBus.instance.setRealtimeConnected(false);
      return;
    }

    try {
      final db = firestore ?? FirebaseFirestore.instance;
      _sub = db.collection('sync_users').doc(uid).snapshots().listen(
        (snap) {
          SqlSyncBus.instance.setRealtimeConnected(true);
          final data = snap.data() ?? const <String, dynamic>{};
          final prev = _prevDoc;
          _prevDoc = data;
          if (prev == null) return; // Initial baseline; active streams load on listen.

          final diff = diffFirestoreSignalDoc(prev, data, _activeOrgId);
          if (diff.channels.isEmpty) return;

          _pendingChannels.addAll(diff.channels);
          _pendingMeta = diff;
          _debounce?.cancel();
          _debounce = Timer(const Duration(milliseconds: 120), () {
            if (_pendingChannels.isEmpty) return;
            final batch = _pendingChannels.toList();
            final meta = _pendingMeta;
            _pendingChannels.clear();
            _pendingMeta = null;
            SqlSyncBus.instance.notifyChannels(
              batch,
              event: meta == null
                  ? null
                  : RealtimeEntityEvent(
                      channel: batch.first,
                      orgId: meta.orgId,
                      entityType: meta.entityType,
                      entityId: meta.entityId,
                      projectId: meta.projectId,
                      actorUid: meta.actorUid,
                    ),
            );
          });
        },
        onError: (_) {
          SqlSyncBus.instance.setRealtimeConnected(false);
        },
      );
    } catch (_) {
      SqlSyncBus.instance.setRealtimeConnected(false);
    }
  }

  Future<void> dispose() async {
    _debounce?.cancel();
    _debounce = null;
    await _sub?.cancel();
    _sub = null;
    SqlSyncBus.instance.setRealtimeConnected(false);
  }
}
