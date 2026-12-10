import 'package:flutter_bloc/flutter_bloc.dart';

import '../../../core/state/view_state.dart';
import '../data/plan_repository.dart';
import '../domain/project_plan.dart';

/// Versions of one project's plan, newest first.
class ProjectPlansCubit extends Cubit<ViewState<List<ProjectPlan>>> {
  ProjectPlansCubit(this._repo, {required this.orgId, required this.projectId}) : super(const ViewLoading()) {
    load();
  }

  final PlanRepository _repo;
  final String orgId;
  final String projectId;

  Future<void> load() async {
    try {
      final items = await _repo.listProjectPlans(orgId, projectId);
      if (!isClosed) emit(ViewData(items));
    } catch (e) {
      if (!isClosed) emit(ViewFailure(e));
    }
  }

  /// Generates a new version and puts it on top of the list.
  Future<ProjectPlan> generate({String? instructions, String? startDate, String? reviseFromPlanId}) async {
    final created = await _repo.generate(
      orgId,
      projectId,
      instructions: instructions,
      startDate: startDate,
      reviseFromPlanId: reviseFromPlanId,
    );
    final current = state.dataOrNull ?? const <ProjectPlan>[];
    if (!isClosed) emit(ViewData([created, ...current]));
    return created;
  }
}

/// A single plan version: view, mark final, send.
class PlanDetailCubit extends Cubit<ViewState<ProjectPlan>> {
  PlanDetailCubit(this._repo, {required this.orgId, required this.projectId, required this.planId})
      : super(const ViewLoading()) {
    load();
  }

  final PlanRepository _repo;
  final String orgId;
  final String projectId;
  final String planId;

  Future<void> load() async {
    try {
      final plan = await _repo.getPlan(orgId, projectId, planId);
      if (!isClosed) emit(ViewData(plan));
    } catch (e) {
      if (!isClosed) emit(ViewFailure(e));
    }
  }

  Future<void> markFinal() async {
    final plan = await _repo.setStatus(orgId, projectId, planId, 'final');
    if (!isClosed) emit(ViewData(plan));
  }

  Future<int> send({List<String>? recipientUids, String message = ''}) async {
    final n = await _repo.send(orgId, projectId, planId, recipientUids: recipientUids, message: message);
    await load();
    return n;
  }
}
