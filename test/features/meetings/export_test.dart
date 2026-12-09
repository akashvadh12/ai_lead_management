import 'dart:io';
import 'dart:typed_data';

import 'package:flutter_test/flutter_test.dart';
import 'package:hive/hive.dart';
import 'package:lead_intel/features/ai_analysis/domain/ai_analysis_record.dart';
import 'package:lead_intel/features/ai_analysis/domain/meeting_analysis.dart';
import 'package:lead_intel/features/ai_analysis/domain/transcript.dart';
import 'package:lead_intel/features/meetings/data/meeting_audio_store.dart';
import 'package:lead_intel/features/meetings/domain/meeting.dart';
import 'package:lead_intel/features/meetings/export/meeting_export.dart';

Meeting _meeting() => Meeting(
      id: 'm1',
      organizationId: 'o1',
      title: 'Kickoff <ABC> & Co',
      status: MeetingStatus.completed,
      source: MeetingSource.recording,
      createdBy: 'u1',
      transcript: const Transcript(fullText: 'English text'),
      transcripts: const {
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
  group('PDF export sections', () {
    test('client version leaves out internal sections and starts without the transcript', () {
      final sections = buildExportSections(_meeting(), ExportVersion.client, MeetingLanguage.english);
      final ids = sections.map((s) => s.id).toList();
      expect(ids, containsAll(['summary', 'decisions', 'requirements', 'actions']));
      expect(ids, isNot(contains('risks')));
      expect(ids, isNot(contains('tech')));
      final reqs = sections.firstWhere((s) => s.id == 'requirements');
      expect(reqs.text, contains('Booking'));
      expect(reqs.text, isNot(contains('Chatbot')), reason: 'only client-confirmed requirements');
      expect(sections.firstWhere((s) => s.id == 'transcript').enabled, isFalse);
    });

    test('team version includes everything and the transcript in the chosen language', () {
      final sections = buildExportSections(_meeting(), ExportVersion.team, MeetingLanguage.hindi);
      final ids = sections.map((s) => s.id).toList();
      expect(ids, containsAll(['risks', 'tech', 'keyPoints']));
      final transcript = sections.firstWhere((s) => s.id == 'transcript');
      expect(transcript.enabled, isTrue);
      expect(transcript.text, 'हिंदी पाठ');
      expect(transcript.title, contains('Hindi'));
      expect(sections.firstWhere((s) => s.id == 'requirements').text, contains('suggested'));
    });

    test('languages offered are the transcribed ones', () {
      expect(exportLanguages(_meeting()), transcriptLanguages);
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
        brandName: 'Resiliencesoft Leads AI',
      );
      expect(html, contains('Edited &lt;b&gt;summary&lt;&#47;b&gt;'));
      expect(html, isNot(contains('Tight deadline')));
      expect(html, contains('Kickoff &lt;ABC&gt; &amp; Co'));
      expect(html, contains('<li>Booking</li>'));
      expect(html, contains('Internal'));
    });

    test('file name is safe and says version and language', () {
      expect(exportFileName(_meeting(), ExportVersion.client, MeetingLanguage.hinglish), 'Kickoff_ABC_Co_client_Hinglish.pdf');
    });
  });

  group('MeetingAudioStore (Hive index)', () {
    late Directory dir;
    late Box box;

    setUp(() async {
      dir = await Directory.systemTemp.createTemp('audio_store_test');
      Hive.init(dir.path);
      box = await Hive.openBox('meeting_audio_test');
    });

    tearDown(() async {
      await box.deleteFromDisk();
      await dir.delete(recursive: true);
    });

    test('remembers a recording, finds it again and forgets it', () async {
      final store = MeetingAudioStore(box);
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
      final store = MeetingAudioStore(box);
      await store.remember('m2', '${dir.path}/missing.m4a');
      expect(await store.infoFor('m2'), isNull);
    });
  });
}
