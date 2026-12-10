import 'dart:async';

import 'package:equatable/equatable.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

/// Loading / data / failure state used by every data-driven Cubit.
sealed class ViewState<T> extends Equatable {
  const ViewState();

  T? get dataOrNull => switch (this) {
        ViewData<T>(:final data) => data,
        _ => null,
      };

  bool get isLoading => this is ViewLoading<T>;

  ViewState<R> map<R>(R Function(T data) transform) => switch (this) {
        ViewLoading<T>() => ViewLoading<R>(),
        ViewData<T>(:final data) => ViewData<R>(transform(data)),
        ViewFailure<T>(:final error) => ViewFailure<R>(error),
      };
}

class ViewLoading<T> extends ViewState<T> {
  const ViewLoading();
  @override
  List<Object?> get props => const [];
}

class ViewData<T> extends ViewState<T> {
  const ViewData(this.data);
  final T data;
  @override
  List<Object?> get props => [data];
}

class ViewFailure<T> extends ViewState<T> {
  const ViewFailure(this.error);
  final Object error;
  @override
  List<Object?> get props => [error];
}

/// Cubit that mirrors a (Firestore) stream as a [ViewState]. Call [retry] to
/// resubscribe after a failure.
class StreamCubit<T> extends Cubit<ViewState<T>> {
  StreamCubit(this._create) : super(ViewLoading<T>()) {
    _subscribe();
  }

  final Stream<T> Function() _create;
  StreamSubscription<T>? _subscription;

  void _subscribe() {
    _subscription?.cancel();
    _subscription = _create().listen(
      (data) => emit(ViewData<T>(data)),
      onError: (Object error) => emit(ViewFailure<T>(error)),
    );
  }

  void retry() {
    emit(ViewLoading<T>());
    _subscribe();
  }

  @override
  Future<void> close() async {
    await _subscription?.cancel();
    return super.close();
  }
}

/// Cubit that loads a value once (e.g. aggregate counts) with manual refresh.
class FutureCubit<T> extends Cubit<ViewState<T>> {
  FutureCubit(this._load) : super(ViewLoading<T>()) {
    refresh();
  }

  final Future<T> Function() _load;

  Future<void> refresh() async {
    if (state is! ViewData<T>) emit(ViewLoading<T>());
    try {
      final value = await _load();
      if (!isClosed) emit(ViewData<T>(value));
    } catch (error) {
      if (!isClosed) emit(ViewFailure<T>(error));
    }
  }
}
