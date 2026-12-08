import '../../../core/utils/firestore_utils.dart';

/// `organizations/{orgId}/activityLogs/{logId}` — written only by Cloud Functions.
class ActivityLog {
  const ActivityLog({
    required this.id,
    required this.action,
    required this.entityType,
    required this.summary,
    this.entityId,
    this.leadId,
    this.projectId,
    this.actorId,
    this.actorName = '',
    this.createdAt,
  });

  final String id;
  final String action;
  final String entityType;
  final String summary;
  final String? entityId;
  final String? leadId;
  final String? projectId;
  final String? actorId;
  final String actorName;
  final DateTime? createdAt;

  factory ActivityLog.fromMap(String id, Map<String, dynamic> data) => ActivityLog(
        id: id,
        action: asString(data['action']),
        entityType: asString(data['entityType']),
        summary: asString(data['summary']),
        entityId: asNullableString(data['entityId']),
        leadId: asNullableString(data['leadId']),
        projectId: asNullableString(data['projectId']),
        actorId: asNullableString(data['actorId']),
        actorName: asString(data['actorName']),
        createdAt: asDateTime(data['createdAt']),
      );
}
