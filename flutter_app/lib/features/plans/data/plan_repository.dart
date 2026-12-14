import '../../../core/network/api_client.dart';
import '../../../core/utils/firestore_utils.dart';
import '../domain/project_plan.dart';

/// Project plans and the member inbox, served by `/api/v1` (same routes as the web admin).
class PlanRepository {
  PlanRepository(this._api);

  final ApiClient _api;

  String _base(String orgId, String projectId) => '/organizations/$orgId/projects/$projectId/plans';

  static List<ProjectPlan> _items(Map<String, dynamic> data) {
    final items = data['items'];
    return items is List
        ? items.whereType<Map>().map((m) => ProjectPlan.fromMap(Map<String, dynamic>.from(m))).toList()
        : const [];
  }

  Stream<List<ProjectPlan>> watchProjectPlans(String orgId, String projectId) =>
      watchSql(() => listProjectPlans(orgId, projectId), const ['plans', 'projects']);

  Stream<List<ProjectPlan>> watchOrgPlans(String orgId) =>
      watchSql(() => listOrgPlans(orgId), const ['plans', 'projects']);

  Stream<ProjectPlan> watchPlan(String orgId, String projectId, String planId) =>
      watchSql(() => getPlan(orgId, projectId, planId), const ['plans']);

  Future<List<ProjectPlan>> listProjectPlans(String orgId, String projectId) async =>
      _items(await _api.get(_base(orgId, projectId)));

  Future<List<ProjectPlan>> listOrgPlans(String orgId) async => _items(await _api.get('/organizations/$orgId/plans'));

  Future<ProjectPlan> getPlan(String orgId, String projectId, String planId) async =>
      ProjectPlan.fromMap(await _api.get('${_base(orgId, projectId)}/$planId'));

  /// Generates a new plan version from the project's analysed sessions.
  Future<ProjectPlan> generate(
    String orgId,
    String projectId, {
    String? instructions,
    String? startDate,
    String? reviseFromPlanId,
    String language = 'en',
  }) async {
    final data = await _api.post(_base(orgId, projectId), {
      if (instructions != null && instructions.trim().isNotEmpty) 'instructions': instructions.trim(),
      if (startDate != null && startDate.isNotEmpty) 'startDate': startDate,
      'reviseFromPlanId': ?reviseFromPlanId,
      if (language != 'en') 'language': language,
    });
    SqlSyncBus.instance.notify('plans');
    return ProjectPlan.fromMap(data);
  }

  /// Section-by-section progress of a plan being generated; `job` is null for finished or older plans.
  Future<Map<String, dynamic>> getProgress(String orgId, String projectId, String planId) =>
      _api.get('${_base(orgId, projectId)}/$planId/progress');

  /// Redoes only the failed sections of a plan being generated.
  Future<Map<String, dynamic>> retryProgress(String orgId, String projectId, String planId) =>
      _api.post('${_base(orgId, projectId)}/$planId/progress/retry', {});

  Future<ProjectPlan> setStatus(String orgId, String projectId, String planId, String status) async {
    final data = await _api.patch('${_base(orgId, projectId)}/$planId', {'status': status});
    SqlSyncBus.instance.notify('plans');
    return ProjectPlan.fromMap(data);
  }

  /// Sends the plan to members (in-app inbox, plus email when configured). Returns recipient count.
  Future<int> send(String orgId, String projectId, String planId, {List<String>? recipientUids, String message = ''}) async {
    final data = await _api.post('${_base(orgId, projectId)}/$planId/send', {
      'recipientUids': ?recipientUids,
      'message': message,
    });
    SqlSyncBus.instance.notify('plans');
    final r = data['recipients'];
    return r is List ? r.length : 0;
  }
}
