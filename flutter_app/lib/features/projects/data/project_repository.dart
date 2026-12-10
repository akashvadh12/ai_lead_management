import '../../../core/network/api_client.dart';
import '../../../core/utils/firestore_utils.dart';
import '../domain/project.dart';

/// Project persistence via `/api/v1/organizations/{orgId}/projects`.
class ProjectRepository {
  ProjectRepository(this._api);

  final ApiClient _api;

  Project _fromMap(Map<String, dynamic> r) => Project.fromMap(asString(r['id']), r);

  Stream<List<Project>> watchOrgProjects({
    required String orgId,
    required String uid,
    required bool canViewAll,
    ProjectStatus? status,
    required int limit,
  }) =>
      watchSql<List<Project>>(() async {
        final data = await _api.get('/organizations/$orgId/projects', query: {'limit': '$limit'});
        return (data['items'] as List? ?? const [])
            .whereType<Map>()
            .map((m) => _fromMap(Map<String, dynamic>.from(m)))
            .where((p) => canViewAll || p.assignedTeam.contains(uid))
            .where((p) => status == null || p.status == status)
            .toList();
      }, const ['projects']);

  Stream<List<Project>> watchLeadProjects({
    required String orgId,
    required String leadId,
    required String uid,
    required bool canViewAll,
  }) =>
      watchSql<List<Project>>(() async {
        final data = await _api.get('/organizations/$orgId/projects', query: {'leadId': leadId});
        return (data['items'] as List? ?? const [])
            .whereType<Map>()
            .map((m) => _fromMap(Map<String, dynamic>.from(m)))
            .where((p) => p.organizationId == orgId)
            .where((p) => canViewAll || p.assignedTeam.contains(uid))
            .toList();
      }, const ['projects']);

  Stream<Project?> watchProject(String orgId, String leadId, String projectId) =>
      watchSql<Project?>(() async {
        final data = await _api.get('/organizations/$orgId/projects/$projectId');
        if (asString(data['id']).isEmpty) return null;
        return _fromMap(data);
      }, const ['projects']);

  Future<String> createProject({
    required String orgId,
    required String leadId,
    required String leadName,
    required String uid,
    required ProjectInput input,
  }) async {
    final ids = input.leadIds.isNotEmpty ? input.leadIds.toSet().toList() : [leadId];
    final res = await _api.post('/organizations/$orgId/projects', {
      'leadId': ids.first,
      'leadIds': ids,
      'name': input.name.trim(),
      'description': input.description.trim(),
      'category': input.category.key,
      'status': input.status.key,
      'objectives': input.objectives.trim(),
      'scope': input.scope.trim(),
      'deliverables': input.deliverables.trim(),
      'budget': input.budget,
      'currency': input.currency,
      'timeline': input.timeline.trim(),
      'technologies': input.technologies,
    });
    SqlSyncBus.instance.notify('projects');
    return asString(res['id']);
  }

  Future<void> updateProject({
    required String orgId,
    required String leadId,
    required String projectId,
    required String uid,
    required ProjectInput input,
  }) async {
    await _api.patch('/organizations/$orgId/projects/$projectId', {
      if (input.leadIds.isNotEmpty) 'leadIds': input.leadIds.toSet().toList(),
      'name': input.name.trim(),
      'description': input.description.trim(),
      'category': input.category.key,
      'status': input.status.key,
      'objectives': input.objectives.trim(),
      'scope': input.scope.trim(),
      'deliverables': input.deliverables.trim(),
      'budget': input.budget,
      'currency': input.currency,
      'timeline': input.timeline.trim(),
      'technologies': input.technologies,
    });
    SqlSyncBus.instance.notify('projects');
  }

  Future<void> setTeam({
    required String orgId,
    required String leadId,
    required String projectId,
    required String uid,
    required List<String> memberIds,
  }) async {
    await _api.patch('/organizations/$orgId/projects/$projectId', {
      'assignedTeam': memberIds.toSet().toList(),
    });
    SqlSyncBus.instance.notify('projects');
  }

  Future<void> deleteProject({required String orgId, required String leadId, required String projectId}) async {
    await _api.delete('/organizations/$orgId/projects/$projectId');
    SqlSyncBus.instance.notify('projects');
    SqlSyncBus.instance.notify('analyses');
    SqlSyncBus.instance.notify('activity');
  }
}
