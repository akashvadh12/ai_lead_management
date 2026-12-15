import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:resiliencesoft_briefly_ai/features/documents/presentation/include_transcripts_dialog.dart';

void main() {
  Future<void> open(WidgetTester tester, void Function(bool?) onResult) async {
    await tester.pumpWidget(MaterialApp(
      home: Builder(
        builder: (context) => TextButton(onPressed: () async => onResult(await askIncludeTranscripts(context)), child: const Text('go')),
      ),
    ));
    await tester.tap(find.text('go'));
    await tester.pumpAndSettle();
  }

  testWidgets('the export asks "Include transcripts" with the switch off, and exports without one by default', (tester) async {
    bool? result = true;
    await open(tester, (v) => result = v);
    final tile = tester.widget<SwitchListTile>(find.byKey(const ValueKey('include-transcripts')));
    expect(tile.value, isFalse);
    expect(find.text('Include transcripts'), findsOneWidget);
    await tester.tap(find.byKey(const ValueKey('export-confirm')));
    await tester.pumpAndSettle();
    expect(result, isFalse);
  });

  testWidgets('turning the switch on exports with the transcript', (tester) async {
    bool? result;
    await open(tester, (v) => result = v);
    await tester.tap(find.byKey(const ValueKey('include-transcripts')));
    await tester.pumpAndSettle();
    expect(tester.widget<SwitchListTile>(find.byKey(const ValueKey('include-transcripts'))).value, isTrue);
    await tester.tap(find.byKey(const ValueKey('export-confirm')));
    await tester.pumpAndSettle();
    expect(result, isTrue);
  });

  testWidgets('cancelling exports nothing, and the switch starts off again next time', (tester) async {
    bool? result = true;
    await open(tester, (v) => result = v);
    await tester.tap(find.byKey(const ValueKey('include-transcripts')));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Cancel'));
    await tester.pumpAndSettle();
    expect(result, isNull);
    await tester.tap(find.text('go'));
    await tester.pumpAndSettle();
    expect(tester.widget<SwitchListTile>(find.byKey(const ValueKey('include-transcripts'))).value, isFalse);
  });
}
