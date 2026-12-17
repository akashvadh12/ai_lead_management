import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:resiliencesoft_briefly_ai/app/theme/system_bars.dart';

const _page = Color(0xFF123456);

void main() {
  testWidgets('page content does not show behind the Android system buttons', (tester) async {
    tester.view.physicalSize = const Size(720, 1600);
    tester.view.devicePixelRatio = 2;
    tester.view.padding = const FakeViewPadding(bottom: 96);
    tester.view.viewPadding = const FakeViewPadding(bottom: 96);
    addTearDown(tester.view.reset);

    await tester.pumpWidget(
      MaterialApp(
        theme: ThemeData(scaffoldBackgroundColor: _page),
        builder: (_, child) => AppSystemBars(child: child!),
        home: const Scaffold(),
      ),
    );

    final strip = find.byWidgetPredicate((w) => w is ColoredBox && w.color == _page);
    expect(tester.getRect(strip), const Rect.fromLTRB(0, 752, 360, 800));
  });
}
