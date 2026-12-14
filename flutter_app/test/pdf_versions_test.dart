import 'package:flutter_test/flutter_test.dart';
import 'package:resiliencesoft_briefly_ai/features/documents/domain/pdf_versions.dart';
import 'package:resiliencesoft_briefly_ai/features/documents/domain/saved_document.dart';

void main() {
  test('offers Full PDF first, then client and team with consistent labels', () {
    final o = pdfVersionOptions(hasFull: true, canView: true, canEdit: true, existing: {DocAudience.client: 'c1', DocAudience.team: null});
    expect(o.map((e) => e.label), ['Full PDF', 'Client version', 'Team version']);
    expect(o[0].action, PdfVersionAction.print);
    expect(o[1].action, PdfVersionAction.open);
    expect(o[1].docId, 'c1');
    expect(o[2].action, PdfVersionAction.create);
    expect(o.every((e) => !e.disabled), isTrue);
  });

  test('projects have no Full PDF', () {
    final o = pdfVersionOptions(hasFull: false, canView: true, canEdit: true, existing: const {});
    expect(o.map((e) => e.key), [PdfVersionKey.client, PdfVersionKey.team]);
  });

  test('viewers cannot create a missing version but can open a saved one', () {
    final o = pdfVersionOptions(hasFull: true, canView: true, canEdit: false, existing: {DocAudience.client: 'c1', DocAudience.team: null});
    expect(o[1].disabled, isFalse);
    expect(o[2].disabled, isTrue);
    expect(o[2].reason, contains('Not created yet'));
  });

  test('a missing source disables creating', () {
    final o = pdfVersionOptions(hasFull: false, canView: true, canEdit: true, existing: {DocAudience.client: null}, sourceUnavailableReason: 'No notes');
    expect(o[0].disabled, isTrue);
    expect(o[0].reason, 'No notes');
  });

  test('maps the PDF language to the export screens', () {
    expect(DocLanguage.hi.meetingLanguage.key, 'hi');
    expect(DocLanguage.en.meetingLanguage.key, 'en');
  });
}
