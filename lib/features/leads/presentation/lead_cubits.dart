import 'dart:async';

import 'package:equatable/equatable.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../../app/app_config.dart';
import '../../../core/state/view_state.dart';
import '../data/lead_repository.dart';
import '../domain/lead.dart';
import '../domain/lead_note.dart';

class LeadListState extends Equatable {
  const LeadListState({this.filter = const LeadFilter(), this.limit = AppConfig.pageSize, this.page = const ViewLoading()});

  final LeadFilter filter;
  final int limit;

  /// Raw page from Firestore (server-side filters applied).
  final ViewState<List<Lead>> page;

  /// Page after the client-side text search.
  ViewState<List<Lead>> get visible => page.map((leads) => leads.where((l) => l.matches(filter.query)).toList());

  /// Whether another page might exist.
  bool get mayHaveMore => (page.dataOrNull?.length ?? 0) >= limit;

  LeadListState copyWith({LeadFilter? filter, int? limit, ViewState<List<Lead>>? page}) =>
      LeadListState(filter: filter ?? this.filter, limit: limit ?? this.limit, page: page ?? this.page);

  @override
  List<Object?> get props => [filter, limit, page];
}

/// Lead list with server-side filters (status, priority, assignee, archived),
/// client-side search, and "load more" pagination.
class LeadListCubit extends Cubit<LeadListState> {
  LeadListCubit(this._repository, this._orgId) : super(const LeadListState()) {
    _subscribe();
  }

  final LeadRepository _repository;
  final String _orgId;
  StreamSubscription<List<Lead>>? _sub;

  void _subscribe() {
    _sub?.cancel();
    _sub = _repository.watchLeads(_orgId, state.filter, limit: state.limit).listen(
          (leads) => emit(state.copyWith(page: ViewData(leads))),
          onError: (Object e) => emit(state.copyWith(page: ViewFailure(e))),
        );
  }

  void setQuery(String query) => emit(state.copyWith(filter: state.filter.copyWith(query: query)));

  void setFilter(LeadFilter filter) {
    final serverChanged = filter.status != state.filter.status ||
        filter.priority != state.filter.priority ||
        filter.assignedTo != state.filter.assignedTo ||
        filter.archived != state.filter.archived;
    if (!serverChanged) {
      emit(state.copyWith(filter: filter));
      return;
    }
    emit(LeadListState(filter: filter));
    _subscribe();
  }

  void clearFilters() => setFilter(LeadFilter(query: state.filter.query));

  void loadMore() {
    emit(state.copyWith(limit: state.limit + AppConfig.pageSize));
    _subscribe();
  }

  void retry() {
    emit(state.copyWith(page: const ViewLoading()));
    _subscribe();
  }

  @override
  Future<void> close() async {
    await _sub?.cancel();
    return super.close();
  }
}

class LeadCubit extends StreamCubit<Lead?> {
  LeadCubit(LeadRepository repository, String orgId, String leadId)
      : super(() => repository.watchLead(orgId, leadId));
}

class LeadNotesCubit extends StreamCubit<List<LeadNote>> {
  LeadNotesCubit(LeadRepository repository, String orgId, String leadId)
      : super(() => repository.watchNotes(orgId, leadId));
}
