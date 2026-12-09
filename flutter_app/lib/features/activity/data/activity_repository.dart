import '../../../core/network/api_client.dart';
import '../../../core/utils/firestore_utils.dart';
import '../domain/activity_log.dart';

class ActivityRepository {
  ActivityRepository(this._api);

  final ApiClient _api;

  ActivityLog _fromMap(Map<String, dynamic> a) => ActivityLog(
        id: asString(a['id']),
        action: asString(a['action']),
        entityType: asString(a['entityType']),
        summary: asString(a['summary']),
        entityId: asNullableString(a['entityId']),
        leadId: asNullableString(a['leadId']),
        projectId: asNullableString(a['projectId']),
        actorId: asNullableString(a['actorId']),
        actorName: asString(a['actorName']),
        createdAt: asDateTime(a['createdAt']),
      );

  Stream<List<ActivityLog>> watchOrgActivity(String orgId, {int limit = 50}) =>
      watchSql<List<ActivityLog>>(() async {
        final data = await _api.get('/organizations/$orgId/activity', query: {'limit': '$limit'});
        return (data['items'] as List? ?? const [])
            .whereType<Map>()
            .map((a) => _fromMap(Map<String, dynamic>.from(a)))
            .toList();
      }, const ['activity', 'organizations', 'team', 'leads', 'projects']);

  Stream<List<ActivityLog>> watchLeadActivity(String orgId, String leadId, {int limit = 20}) =>
      watchOrgActivity(orgId, limit: 100).map(
        (list) => list.where((a) => a.leadId == leadId).take(limit).toList(),
      );
}
