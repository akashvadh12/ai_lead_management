import 'dart:async';

import 'package:equatable/equatable.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../../app/app_config.dart';
import '../../../core/state/view_state.dart';
import '../data/project_repository.dart';
import '../domain/project.dart';

class ProjectListState extends Equatable {
  const ProjectListState({this.status, this.limit = AppConfig.pageSize, this.page = const ViewLoading()});

  final ProjectStatus? status;
  final int limit;
  final ViewState<List<Project>> page;

  bool get mayHaveMore => (page.dataOrNull?.length ?? 0) >= limit;

  @override
  List<Object?> get props => [status, limit, page];
}

/// Organisation-wide project list (collection-group query). Members without
/// `projects.view` only see projects they are assigned to.
class ProjectListCubit extends Cubit<ProjectListState> {
  ProjectListCubit(this._repository, {required this.orgId, required this.uid, required this.canViewAll})
      : super(const ProjectListState()) {
    _subscribe();
  }

  final ProjectRepository _repository;
  final String orgId;
  final String uid;
  final bool canViewAll;
  StreamSubscription<List<Project>>? _sub;

  void _subscribe() {
    _sub?.cancel();
    _sub = _repository
        .watchOrgProjects(orgId: orgId, uid: uid, canViewAll: canViewAll, status: state.status, limit: state.limit)
        .listen(
          (list) => emit(ProjectListState(status: state.status, limit: state.limit, page: ViewData(list))),
          onError: (Object e) => emit(ProjectListState(status: state.status, limit: state.limit, page: ViewFailure(e))),
        );
  }

  void setStatus(ProjectStatus? status) {
    emit(ProjectListState(status: status));
    _subscribe();
  }

  void loadMore() {
    emit(ProjectListState(status: state.status, limit: state.limit + AppConfig.pageSize, page: state.page));
    _subscribe();
  }

  void retry() {
    emit(ProjectListState(status: state.status, limit: state.limit));
    _subscribe();
  }

  @override
  Future<void> close() async {
    await _sub?.cancel();
    return super.close();
  }
}

class LeadProjectsCubit extends StreamCubit<List<Project>> {
  LeadProjectsCubit(
    ProjectRepository repository, {
    required String orgId,
    required String leadId,
    required String uid,
    required bool canViewAll,
  }) : super(() => repository.watchLeadProjects(orgId: orgId, leadId: leadId, uid: uid, canViewAll: canViewAll));
}

class ProjectCubit extends StreamCubit<Project?> {
  ProjectCubit(ProjectRepository repository, String orgId, String leadId, String projectId)
      : super(() => repository.watchProject(orgId, leadId, projectId));
}
