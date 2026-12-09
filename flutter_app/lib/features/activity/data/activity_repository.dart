import 'package:cloud_firestore/cloud_firestore.dart';

import '../domain/activity_log.dart';

class ActivityRepository {
  ActivityRepository(this._db);
  final FirebaseFirestore _db;

  CollectionReference<Map<String, dynamic>> _logs(String orgId) =>
      _db.collection('organizations').doc(orgId).collection('activityLogs');

  Stream<List<ActivityLog>> watchOrgActivity(String orgId, {int limit = 50}) => _logs(orgId)
      .orderBy('createdAt', descending: true)
      .limit(limit)
      .snapshots()
      .map((s) => s.docs.map((d) => ActivityLog.fromMap(d.id, d.data())).toList());

  Stream<List<ActivityLog>> watchLeadActivity(String orgId, String leadId, {int limit = 20}) => _logs(orgId)
      .where('leadId', isEqualTo: leadId)
      .orderBy('createdAt', descending: true)
      .limit(limit)
      .snapshots()
      .map((s) => s.docs.map((d) => ActivityLog.fromMap(d.id, d.data())).toList());
}
