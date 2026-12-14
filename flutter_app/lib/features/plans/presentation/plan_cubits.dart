import '../../../core/state/view_state.dart';
import '../../../core/utils/firestore_utils.dart';
import '../data/plan_repository.dart';
import '../domain/project_plan.dart';

/// Streams versions of one project's plan in real time, newest first.
class ProjectPlansCubit extends StreamCubit<List<ProjectPlan>> {
  ProjectPlansCubit(this._repo, {required this.orgId, required this.projectId})
      : super(() => _repo.watchProjectPlans(orgId, projectId));

  final PlanRepository _repo;
  final String orgId;
  final String projectId;

  Future<void> load() async {
    SqlSyncBus.instance.notify('plans');
  }

  /// Generates a new version; repository notifies `'plans'` so active streams update.
  Future<ProjectPlan> generate({String? instructions, String? startDate, String? reviseFromPlanId}) =>
      _repo.generate(
        orgId,
        projectId,
        instructions: instructions,
        startDate: startDate,
        reviseFromPlanId: reviseFromPlanId,
      );
}

/// Streams a single plan version in real time: view, mark final, send.
class PlanDetailCubit extends StreamCubit<ProjectPlan> {
  PlanDetailCubit(this._repo, {required this.orgId, required this.projectId, required this.planId})
      : super(() => _repo.watchPlan(orgId, projectId, planId));

  final PlanRepository _repo;
  final String orgId;
  final String projectId;
  final String planId;

  Future<void> load() async {
    SqlSyncBus.instance.notify('plans');
  }

  Future<ProjectPlan> markFinal() => _repo.setStatus(orgId, projectId, planId, 'final');

  Future<int> send({List<String>? recipientUids, String message = ''}) =>
      _repo.send(orgId, projectId, planId, recipientUids: recipientUids, message: message);
}
