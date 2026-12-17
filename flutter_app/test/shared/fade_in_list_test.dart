import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:resiliencesoft_briefly_ai/shared/widgets/fade_in_list.dart';

void main() {
  testWidgets('FadeInListView builds only visible items and wraps each in FadeInListItem', (tester) async {
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: SizedBox(
            height: 200,
            child: FadeInListView(
              itemCount: 40,
              itemExtent: 48,
              itemBuilder: (_, i) => Text('row-$i', key: ValueKey('row-$i')),
            ),
          ),
        ),
      ),
    );

    expect(find.byType(FadeInListItem), findsWidgets);
    expect(find.text('row-0'), findsOneWidget);
    expect(find.text('row-39'), findsNothing);

    await tester.scrollUntilVisible(find.byKey(const ValueKey('row-20')), 200);
    await tester.pumpAndSettle();
    expect(find.text('row-20'), findsOneWidget);
  });

  testWidgets('FadeInListItem fades opacity from 0 to 1', (tester) async {
    await tester.pumpWidget(
      const MaterialApp(
        home: Scaffold(
          body: FadeInListItem(index: 0, child: Text('hello')),
        ),
      ),
    );

    final before = tester.widget<Opacity>(find.descendant(
      of: find.byType(FadeInListItem),
      matching: find.byType(Opacity),
    ));
    expect(before.opacity, lessThan(1));

    await tester.pumpAndSettle();
    final after = tester.widget<Opacity>(find.descendant(
      of: find.byType(FadeInListItem),
      matching: find.byType(Opacity),
    ));
    expect(after.opacity, 1);
  });
}
