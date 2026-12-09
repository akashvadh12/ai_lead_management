import '../../../core/utils/firestore_utils.dart';
import '../../../generated/dataconnect/default.dart';
import '../domain/activity_log.dart';

class ActivityRepository {
  ActivityRepository([DefaultConnector? connector]) : _connector = connector;

  final DefaultConnector? _connector;
  DefaultConnector get _dc => _connector ?? DefaultConnector.instance;

  Stream<List<ActivityLog>> watchOrgActivity(String orgId, {int limit = 50}) => watchSql<List<ActivityLog>>(() async {
        final res = await _dc.listActivityLogs(organizationId: orgId).execute();
        return res.data.activityLogs
            .take(limit)
            .map(
              (a) => ActivityLog(
                id: a.id,
                action: a.action,
                entityType: a.entityType,
                summary: a.summary,
                entityId: a.entityId,
                leadId: a.leadId,
                projectId: a.projectId,
                actorId: a.actorId,
                actorName: a.actorName,
                createdAt: a.createdAt.toDateTime(),
              ),
            )
            .toList();
      }, const ['activity', 'organizations', 'team', 'leads', 'projects']);

  Stream<List<ActivityLog>> watchLeadActivity(String orgId, String leadId, {int limit = 20}) =>
      watchOrgActivity(orgId, limit: 100).map(
        (list) => list.where((a) => a.leadId == leadId).take(limit).toList(),
      );
}
