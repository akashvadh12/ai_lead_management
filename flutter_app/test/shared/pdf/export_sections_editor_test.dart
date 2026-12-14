import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:resiliencesoft_briefly_ai/shared/pdf/export_sections_editor.dart';
import 'package:resiliencesoft_briefly_ai/shared/pdf/pdf_document.dart';

List<ExportSection> _sections(List<String> ids) => [for (final id in ids) ExportSection(id: id, title: id.toUpperCase(), text: 'Text of $id')];
List<String> _ids(List<ExportSection> s) => [for (final x in s) x.id];

void main() {
  test('moveSection moves up, down and clamps', () {
    final s = _sections(['a', 'b', 'c', 'd']);
    moveSection(s, 0, 2);
    expect(_ids(s), ['b', 'c', 'a', 'd']);
    moveSection(s, 3, 0);
    expect(_ids(s), ['d', 'b', 'c', 'a']);
    moveSection(s, 1, 99);
    expect(_ids(s), ['d', 'c', 'a', 'b']);
    moveSection(s, 9, 0);
    expect(_ids(s), ['d', 'c', 'a', 'b']);
  });

  test('keepSectionOrder keeps the arranged order across rebuilds', () {
    final previous = _sections(['c', 'a', 'b']);
    final rebuilt = _sections(['a', 'b', 'c', 'new']);
    expect(_ids(keepSectionOrder(previous, rebuilt)), ['c', 'a', 'b', 'new']);
    expect(_ids(keepSectionOrder(const [], rebuilt)), ['a', 'b', 'c', 'new']);
    // Sections that disappear are dropped; new ones keep their place.
    expect(_ids(keepSectionOrder(_sections(['b', 'a']), _sections(['x', 'a', 'b']))), ['x', 'b', 'a']);
    // The result can be rearranged even when the builder returned a fixed list.
    final fixed = List<ExportSection>.unmodifiable(_sections(['a', 'b']));
    final kept = keepSectionOrder(const [], fixed);
    moveSection(kept, 0, 1);
    expect(_ids(kept), ['b', 'a']);
  });

  testWidgets('menu moves a section and the switch leaves it out', (tester) async {
    final sections = _sections(['summary', 'scope', 'timeline']);
    final controllers = {for (final s in sections) s.id: TextEditingController(text: s.text)};
    await tester.pumpWidget(MaterialApp(
      home: Scaffold(
        body: StatefulBuilder(
          builder: (context, setState) => ListView(children: [
            ExportSectionsEditor(sections: sections, controllers: controllers, keyPrefix: 'en', onChanged: () => setState(() {})),
          ]),
        ),
      ),
    ));
    expect(find.text('1 of 3 · Included'), findsOneWidget);
    await tester.tap(find.byTooltip('Move TIMELINE'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Move to top'));
    await tester.pumpAndSettle();
    expect(_ids(sections), ['timeline', 'summary', 'scope']);
    await tester.tap(find.byType(Switch).first);
    await tester.pump();
    expect(sections.first.enabled, isFalse);
    expect(find.text('1 of 3 · Left out'), findsOneWidget);
    for (final c in controllers.values) {
      c.dispose();
    }
  });
}
