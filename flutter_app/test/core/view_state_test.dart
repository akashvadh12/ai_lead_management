import 'dart:async';

import 'package:bloc_test/bloc_test.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:resiliencesoft_briefly_ai/core/state/view_state.dart';

void main() {
  group('StreamCubit', () {
    blocTest<StreamCubit<int>, ViewState<int>>(
      'emits data for each stream event',
      build: () => StreamCubit<int>(() => Stream.fromIterable([1, 2])),
      expect: () => const [ViewData(1), ViewData(2)],
    );

    final error = Exception('boom');
    blocTest<StreamCubit<int>, ViewState<int>>(
      'emits failure on stream error',
      build: () => StreamCubit<int>(() => Stream.error(error)),
      expect: () => [ViewFailure<int>(error)],
    );

    test('retry resubscribes', () async {
      var calls = 0;
      final cubit = StreamCubit<int>(() {
        calls++;
        return calls == 1 ? Stream<int>.error(Exception('x')) : Stream.value(7);
      });
      await Future<void>.delayed(Duration.zero);
      expect(cubit.state, isA<ViewFailure<int>>());
      cubit.retry();
      await Future<void>.delayed(Duration.zero);
      expect(cubit.state, const ViewData(7));
      await cubit.close();
    });
  });

  group('FutureCubit', () {
    blocTest<FutureCubit<String>, ViewState<String>>(
      'loads value',
      build: () => FutureCubit<String>(() async => 'ok'),
      expect: () => const [ViewData('ok')],
    );
  });

  test('ViewState.map transforms data only', () {
    expect(const ViewData(2).map((v) => v * 2), const ViewData(4));
    expect(const ViewLoading<int>().map((v) => v * 2), isA<ViewLoading<int>>());
  });
}
