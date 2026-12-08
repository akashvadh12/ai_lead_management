import 'package:cloud_firestore/cloud_firestore.dart';

import '../../../core/firebase/callable_client.dart';
import '../domain/project.dart';

/// Project persistence. Projects live under their lead; organisation-wide
/// lists use a collection-group query filtered by `organizationId` (rules
/// verify membership from that field).
class ProjectRepository {
  ProjectRepository(this._db, this._callable);

  final FirebaseFirestore _db;
  final CallableClient _callable;

  CollectionReference<Map<String, dynamic>> _projects(String orgId, String leadId) =>
      _db.collection('organizations').doc(orgId).collection('leads').doc(leadId).collection('projects');

  /// Organisation-wide project query. Members without `projects.view` can only
  /// list projects they are assigned to, so the query must be constrained the
  /// same way the Security Rules are.
  Query<Map<String, dynamic>> buildOrgQuery({
    required String orgId,
    required String uid,
    required bool canViewAll,
    ProjectStatus? status,
    required int limit,
  }) {
    Query<Map<String, dynamic>> query =
        _db.collectionGroup('projects').where('organizationId', isEqualTo: orgId);
    if (!canViewAll) query = query.where('assignedTeam', arrayContains: uid);
    if (status != null) query = query.where('status', isEqualTo: status.key);
    return query.orderBy('updatedAt', descending: true).limit(limit);
  }

  Stream<List<Project>> watchOrgProjects({
    required String orgId,
    required String uid,
    required bool canViewAll,
    ProjectStatus? status,
    required int limit,
  }) =>
      buildOrgQuery(orgId: orgId, uid: uid, canViewAll: canViewAll, status: status, limit: limit)
          .snapshots()
          .map((s) => s.docs.map((d) => Project.fromMap(d.id, d.data())).toList());

  Stream<List<Project>> watchLeadProjects({
    required String orgId,
    required String leadId,
    required String uid,
    required bool canViewAll,
  }) {
    Query<Map<String, dynamic>> query = _projects(orgId, leadId);
    if (!canViewAll) query = query.where('assignedTeam', arrayContains: uid);
    return query
        .orderBy('createdAt', descending: true)
        .snapshots()
        .map((s) => s.docs.map((d) => Project.fromMap(d.id, d.data())).toList());
  }

  Stream<Project?> watchProject(String orgId, String leadId, String projectId) => _projects(orgId, leadId)
      .doc(projectId)
      .snapshots()
      .map((s) => s.exists ? Project.fromMap(s.id, s.data()!) : null);

  Future<String> createProject({
    required String orgId,
    required String leadId,
    required String leadName,
    required String uid,
    required ProjectInput input,
  }) async {
    final ref = _projects(orgId, leadId).doc();
    await ref.set({
      ...input.toMap(),
      'organizationId': orgId,
      'leadId': leadId,
      'leadName': leadName,
      'assignedTeam': <String>[],
      'overview': '',
      'overviewVersion': 0,
      'createdBy': uid,
      'createdAt': FieldValue.serverTimestamp(),
      'updatedBy': uid,
      'updatedAt': FieldValue.serverTimestamp(),
    });
    return ref.id;
  }

  Future<void> updateProject({
    required String orgId,
    required String leadId,
    required String projectId,
    required String uid,
    required ProjectInput input,
  }) =>
      _projects(orgId, leadId).doc(projectId).update({
        ...input.toMap(),
        'updatedBy': uid,
        'updatedAt': FieldValue.serverTimestamp(),
      });

  Future<void> setTeam({
    required String orgId,
    required String leadId,
    required String projectId,
    required String uid,
    required List<String> memberIds,
  }) =>
      _projects(orgId, leadId).doc(projectId).update({
        'assignedTeam': memberIds.toSet().toList(),
        'updatedBy': uid,
        'updatedAt': FieldValue.serverTimestamp(),
      });

  Future<void> deleteProject({required String orgId, required String leadId, required String projectId}) =>
      _callable.call('deleteProject', {'organizationId': orgId, 'leadId': leadId, 'projectId': projectId});
}
