import 'dart:io';
import 'dart:typed_data';

import 'package:flutter_test/flutter_test.dart';
import 'package:resiliencesoft_briefly_ai/features/ai_analysis/domain/ai_analysis_record.dart';
import 'package:resiliencesoft_briefly_ai/features/ai_analysis/domain/meeting_analysis.dart';
import 'package:resiliencesoft_briefly_ai/features/ai_analysis/domain/transcript.dart';
import 'package:resiliencesoft_briefly_ai/features/meetings/data/meeting_audio_store.dart';
import 'package:resiliencesoft_briefly_ai/features/meetings/domain/meeting.dart';
import 'package:resiliencesoft_briefly_ai/features/meetings/export/meeting_export.dart';
import 'package:resiliencesoft_briefly_ai/shared/pdf/pdf_document.dart';
import 'package:resiliencesoft_briefly_ai/shared/pdf/pdf_labels.dart';
import 'package:resiliencesoft_briefly_ai/shared/pdf/pdf_translator.dart';

Meeting _meeting({String title = 'Kickoff <ABC> & Co', Map<MeetingLanguage, Transcript>? transcripts}) => Meeting(
  id: 'm1',
  organizationId: 'o1',
  title: title,
  status: MeetingStatus.completed,
  source: MeetingSource.recording,
  createdBy: 'u1',
  transcript: const Transcript(fullText: 'English text'),
  transcripts:
      transcripts ??
      const {
        MeetingLanguage.english: Transcript(fullText: 'English text'),
        MeetingLanguage.hindi: Transcript(fullText: 'हिंदी पाठ'),
        MeetingLanguage.hinglish: Transcript(fullText: 'Hinglish text'),
      },
  analysis: const MeetingAnalysis(
    summary: 'Client wants a hospital website.',
    keyPoints: ['Booking', 'Payments'],
    decisions: ['Use Flutter'],
    requirements: [
      ExtractedRequirement(title: 'Booking', confirmed: true),
      ExtractedRequirement(title: 'Chatbot idea'),
    ],
    actionItems: [ActionItem(task: 'Send quote', owner: 'Asha', dueDate: 'Friday')],
    risks: ['Tight deadline'],
    technologyStack: ['Flutter'],
  ),
);

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  group('PDF export sections', () {
    test('client version leaves out internal sections and has no transcript', () {
      final sections = buildExportSections(_meeting(), ExportVersion.client, MeetingLanguage.english);
      final ids = sections.map((s) => s.id).toList();
      expect(ids, containsAll(['summary', 'decisions', 'requirements', 'actions']));
      expect(ids, isNot(contains('risks')));
      expect(ids, isNot(contains('tech')));
      final reqs = sections.firstWhere((s) => s.id == 'requirements');
      expect(reqs.text, contains('Booking'));
      expect(reqs.text, isNot(contains('Chatbot')), reason: 'only client-confirmed requirements');
      expect(ids, isNot(contains('transcript')));
    });

    test('transcripts are off by default for every version and language, and only added when asked for', () {
      expect(meetingHasTranscript(_meeting()), isTrue);
      expect(meetingHasTranscript(_meeting(transcripts: const {})), isTrue, reason: 'falls back to the meeting transcript');
      for (final version in ExportVersion.values) {
        for (final language in MeetingLanguage.values) {
          expect(buildExportSections(_meeting(), version, language).any((s) => s.id == 'transcript'), isFalse, reason: '${version.key} ${language.key}');
          expect(buildExportSections(_meeting(), version, language, includeTranscript: false).any((s) => s.id == 'transcript'), isFalse);
          final on = buildExportSections(_meeting(), version, language, includeTranscript: true);
          expect(on.where((s) => s.id == 'transcript'), hasLength(1), reason: '${version.key} ${language.key}');
          expect(on.last.id, 'transcript');
          expect(on.last.enabled, isTrue);
        }
      }
    });

    test('team version includes everything; the transcript is added in the chosen language only on request', () {
      final sections = buildExportSections(_meeting(), ExportVersion.team, MeetingLanguage.hindi);
      final ids = sections.map((s) => s.id).toList();
      expect(ids, containsAll(['risks', 'tech', 'keyPoints']));
      expect(ids, isNot(contains('transcript')));
      final transcript = buildExportSections(_meeting(), ExportVersion.team, MeetingLanguage.hindi, includeTranscript: true).firstWhere((s) => s.id == 'transcript');
      expect(transcript.enabled, isTrue);
      expect(transcript.text, 'हिंदी पाठ');
      expect(transcript.title, contains('हिन्दी'));
      expect(transcript.title, contains('ट्रांसक्रिप्ट'));
      expect(sections.firstWhere((s) => s.id == 'requirements').text, contains('सुझाई गई'));
      final en = buildExportSections(_meeting(), ExportVersion.team, MeetingLanguage.english);
      expect(en.firstWhere((s) => s.id == 'requirements').text, contains('suggested'));
    });

    test('all three languages are offered', () {
      expect(exportLanguages(_meeting()), transcriptLanguages);
    });

    test('headings and labels follow the language, not just the transcript', () {
      final hi = buildExportSections(_meeting(), ExportVersion.team, MeetingLanguage.hindi);
      expect(hi.firstWhere((s) => s.id == 'summary').title, 'सारांश');
      expect(hi.firstWhere((s) => s.id == 'risks').title, 'जोखिम');
      expect(hi.firstWhere((s) => s.id == 'requirements').text, contains('पुष्टि हुई'));
      expect(hi.firstWhere((s) => s.id == 'requirements').text, isNot(contains('suggested')));
      final hing = buildExportSections(_meeting(), ExportVersion.team, MeetingLanguage.hinglish);
      expect(hing.firstWhere((s) => s.id == 'summary').title, 'Saransh');
      final hingTranscript = buildExportSections(_meeting(), ExportVersion.team, MeetingLanguage.hinglish, includeTranscript: true);
      expect(hingTranscript.firstWhere((s) => s.id == 'transcript').title, contains('Hinglish'));
      final en = buildExportSections(_meeting(), ExportVersion.team, MeetingLanguage.english);
      expect(en.firstWhere((s) => s.id == 'summary').title, 'Summary');
    });

    test('translated free text replaces the English analysis; ids, owners and dates stay', () {
      String tr(String id, String text) =>
          text == 'Client wants a hospital website.' ? 'क्लाइंट को अस्पताल की वेबसाइट चाहिए।' : text;
      final sections = buildExportSections(_meeting(), ExportVersion.team, MeetingLanguage.hindi, tr: tr);
      expect(sections.firstWhere((s) => s.id == 'summary').text, 'क्लाइंट को अस्पताल की वेबसाइट चाहिए।');
      expect(sections.firstWhere((s) => s.id == 'actions').text, contains('Asha'));
      expect(sections.firstWhere((s) => s.id == 'actions').text, contains('Friday'));
    });

    test('the translation collector sees only free text', () {
      final c = PdfTranslator.collector();
      buildExportSections(_meeting(), ExportVersion.team, MeetingLanguage.hindi, tr: c.tr);
      expect(c.texts['summary'], 'Client wants a hospital website.');
      expect(c.texts.values, containsAll(['Booking', 'Tight deadline', 'Send quote']));
      expect(c.texts.values, isNot(contains('Asha')));
      expect(c.texts.values, isNot(contains('Friday')));
    });

    test('a missing language falls back to the saved transcript and names its real language', () {
      final m = _meeting(transcripts: const {MeetingLanguage.english: Transcript(fullText: 'English text')});
      final t = buildExportSections(
        m,
        ExportVersion.team,
        MeetingLanguage.hindi,
        includeTranscript: true,
      ).firstWhere((s) => s.id == 'transcript');
      expect(t.text, 'English text');
      expect(t.title, contains('अंग्रेज़ी'));
    });
  });

  group('PDF export document', () {
    test('only enabled sections are included, text is escaped and edits are used', () {
      final sections = buildExportSections(_meeting(), ExportVersion.team, MeetingLanguage.english);
      sections.firstWhere((s) => s.id == 'risks').enabled = false;
      sections.firstWhere((s) => s.id == 'summary').text = 'Edited <b>summary</b>';
      final html = buildExportHtml(
        meeting: _meeting(),
        version: ExportVersion.team,
        sections: sections,
        brandName: 'Resiliencesoft Briefly AI',
      );
      expect(html, contains('Edited &lt;b&gt;summary&lt;&#47;b&gt;'));
      expect(html, isNot(contains('Tight deadline')));
      expect(html, contains('Kickoff &lt;ABC&gt; &amp; Co'));
      expect(html, contains('<li>Booking</li>'));
      expect(html, contains('Internal'));
    });

    test('the document has no transcript unless it was asked for', () {
      String html({required bool include}) => buildExportHtml(
        meeting: _meeting(),
        version: ExportVersion.team,
        sections: buildExportSections(_meeting(), ExportVersion.team, MeetingLanguage.english, includeTranscript: include),
        brandName: 'Briefly',
      );
      expect(html(include: false), isNot(contains('English text')));
      expect(html(include: true), contains('English text'));
    });

    test('Hindi document declares the language and embeds the bundled font', () async {
      final sections = buildExportSections(_meeting(), ExportVersion.client, MeetingLanguage.hindi);
      final html = buildExportHtml(
        meeting: _meeting(),
        version: ExportVersion.client,
        sections: sections,
        brandName: 'Briefly',
        language: MeetingLanguage.hindi,
        fonts: await PdfFonts.load(),
      );
      expect(html, contains('lang="hi"'));
      expect(html, contains('सारांश'));
      expect(html, contains('@font-face'));
      expect(html, contains('BrieflyNoto'));
      expect(html, contains('क्लाइंट के लिए तैयार'));
    });

    test('English documents do not carry the Devanagari font; the logo stays small', () async {
      final sections = buildExportSections(_meeting(), ExportVersion.client, MeetingLanguage.english);
      final logo = await loadPdfLogoBase64();
      final html = buildExportHtml(
        meeting: _meeting(),
        version: ExportVersion.client,
        sections: sections,
        brandName: 'Briefly',
        logoBase64Png: logo,
        fonts: await PdfFonts.load(),
      );
      expect(html, isNot(contains('@font-face')));
      expect(html, isNot(contains('BrieflyNoto')));
      expect(logo, isNotNull);
      expect(logo!.length, lessThan(60 * 1024), reason: 'the 1024 px launcher logo would add ~730 KB');
      expect(html.length, lessThan(100 * 1024));
    });

    test('fonts are loaded only for Devanagari text', () async {
      expect(containsDevanagari(['Hello', 'Saransh']), isFalse);
      expect(containsDevanagari(['Hello', 'सारांश']), isTrue);
      expect(await loadFontsFor(['English only']), isNull);
      expect(await loadFontsFor(['हिंदी']), isNotNull);
    });

    test('the Dart fallback PDF is a valid PDF', () async {
      final sections = buildExportSections(_meeting(), ExportVersion.team, MeetingLanguage.english);
      final bytes = await buildFallbackPdf(title: 'Kickoff', footer: 'Briefly', sections: sections);
      expect(String.fromCharCodes(bytes.take(5)), '%PDF-');
      expect(bytes.length, greaterThan(1000));
    });

    test('Hindi titles keep their letters in the file name', () {
      final m = _meeting(title: 'अस्पताल ऐप मीटिंग');
      final name = exportFileName(m, ExportVersion.client, MeetingLanguage.hindi);
      expect(name, isNot(startsWith('Meeting')));
      expect(name, contains('अस्पताल'));
      expect(name, endsWith('_client_Hindi.pdf'));
    });

    test('file name is safe and says version and language', () {
      expect(
        exportFileName(_meeting(), ExportVersion.client, MeetingLanguage.hinglish),
        'Kickoff_ABC_Co_client_Hinglish.pdf',
      );
    });
  });

  group('PdfLabels', () {
    test('every language has every label; Hindi is Devanagari and Hinglish is Roman', () {
      final devanagari = RegExp(r'[\u0900-\u097F]');
      for (final l in [PdfLabels.english, PdfLabels.hindi, PdfLabels.hinglish]) {
        expect(l.summary, isNotEmpty);
        expect(l.high, isNotEmpty);
      }
      expect(devanagari.hasMatch(PdfLabels.hindi.risks), isTrue);
      expect(devanagari.hasMatch(PdfLabels.hinglish.risks), isFalse);
      expect(devanagari.hasMatch(PdfLabels.english.risks), isFalse);
      expect(PdfLabels.hindi.enumValue('high'), 'उच्च');
      expect(PdfLabels.hinglish.enumValue('in_progress'), 'Chal raha hai');
      expect(PdfLabels.hindi.enumValue('unknown'), 'unknown');
    });

    test('auto falls back to English', () {
      expect(PdfLabels.of(MeetingLanguage.auto), same(PdfLabels.english));
      expect(pdfLangTag(MeetingLanguage.hindi), 'hi');
    });
  });

  group('MeetingAudioStore (Temp cache index)', () {
    late Directory dir;

    setUp(() async {
      dir = await Directory.systemTemp.createTemp('audio_store_test');
    });

    tearDown(() async {
      await dir.delete(recursive: true);
    });

    test('remembers a recording, finds it again and forgets it', () async {
      final store = MeetingAudioStore();
      final path = '${dir.path}/a.m4a';
      await store.writeBytes(path, Uint8List(2048));
      await store.remember('m1', path, durationSeconds: 90);

      final info = (await store.infoFor('m1'))!;
      expect(info.path, path);
      expect(info.bytes, 2048);
      expect(info.durationSeconds, 90);
      expect(await store.fileFor('m1'), isNotNull);

      await store.forget('m1');
      expect(await store.infoFor('m1'), isNull);
      expect(File(path).existsSync(), isFalse);
    });

    test('a recording whose file is gone is reported as missing', () async {
      final store = MeetingAudioStore();
      await store.remember('m2', '${dir.path}/missing.m4a');
      expect(await store.infoFor('m2'), isNull);
    });
  });
}
