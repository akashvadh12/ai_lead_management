import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:resiliencesoft_briefly_ai/core/network/api_client.dart';
import 'package:resiliencesoft_briefly_ai/features/ai_analysis/data/ai_service.dart';
import 'package:resiliencesoft_briefly_ai/features/ai_analysis/data/ai_settings_repository.dart';
import 'package:resiliencesoft_briefly_ai/features/ai_analysis/domain/ai_analysis_record.dart';
import 'package:resiliencesoft_briefly_ai/features/ai_analysis/domain/meeting_analysis.dart';
import 'package:resiliencesoft_briefly_ai/features/ai_analysis/domain/transcript.dart';
import 'package:resiliencesoft_briefly_ai/features/meetings/domain/meeting.dart';
import 'package:resiliencesoft_briefly_ai/features/meetings/export/meeting_export.dart';
import 'package:resiliencesoft_briefly_ai/features/meetings/export/meeting_export_screen.dart';

Meeting _meeting({Transcript? transcript = const Transcript(fullText: 'English text')}) => Meeting(
  id: 'm1',
  organizationId: 'o1',
  title: 'Kickoff',
  status: MeetingStatus.completed,
  source: MeetingSource.recording,
  createdBy: 'u1',
  transcript: transcript,
  transcripts: transcript == null ? const {} : {MeetingLanguage.english: transcript},
  analysis: const MeetingAnalysis(summary: 'Client wants a hospital website.', decisions: ['Use Flutter'], risks: ['Tight deadline']),
);

Future<void> _pump(WidgetTester tester, Meeting meeting) async {
  final api = ApiClient(
    baseUrl: 'https://app.example.com/',
    tokenProvider: ({forceRefresh = false}) async => 'id-token',
    httpClient: MockClient((_) async => http.Response('{}', 200)),
  );
  await tester.binding.setSurfaceSize(const Size(800, 1600));
  addTearDown(() => tester.binding.setSurfaceSize(null));
  await tester.pumpWidget(
    MaterialApp(
      home: RepositoryProvider<AiService>.value(
        value: AiService(settings: AiSettingsRepository(), api: api),
        child: MeetingExportScreen(meeting: meeting, initialVersion: ExportVersion.team),
      ),
    ),
  );
  await tester.pumpAndSettle();
}

void main() {
  testWidgets('the export screen offers "Include transcripts", off, and keeps the transcript out of the section list', (tester) async {
    await _pump(tester, _meeting());
    final tile = tester.widget<SwitchListTile>(find.byKey(const ValueKey('include-transcripts')));
    expect(tile.value, isFalse);
    expect(find.textContaining('Transcript ('), findsNothing, reason: 'no transcript section to preview or edit');
    expect(find.text('Summary'), findsOneWidget);
    // Switching it on does not add a section to the list: the transcript is appended only when the PDF is made.
    await tester.tap(find.byKey(const ValueKey('include-transcripts')));
    await tester.pumpAndSettle();
    expect(tester.widget<SwitchListTile>(find.byKey(const ValueKey('include-transcripts'))).value, isTrue);
    expect(find.textContaining('Transcript ('), findsNothing);
  });

  testWidgets('no switch when the meeting has no transcript', (tester) async {
    await _pump(tester, _meeting(transcript: null));
    expect(find.byKey(const ValueKey('include-transcripts')), findsNothing);
  });
}
