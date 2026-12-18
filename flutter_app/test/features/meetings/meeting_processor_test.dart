import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:resiliencesoft_briefly_ai/core/errors/app_exception.dart';
import 'package:resiliencesoft_briefly_ai/core/network/api_client.dart';
import 'package:resiliencesoft_briefly_ai/features/ai_analysis/data/ai_service.dart';
import 'package:resiliencesoft_briefly_ai/features/ai_analysis/data/ai_settings_repository.dart';
import 'package:resiliencesoft_briefly_ai/features/ai_analysis/domain/ai_analysis_record.dart';
import 'package:resiliencesoft_briefly_ai/features/meetings/data/meeting_processor.dart';
import 'package:resiliencesoft_briefly_ai/features/meetings/data/meeting_repository.dart';
import 'package:resiliencesoft_briefly_ai/features/meetings/domain/meeting.dart';

void main() {
  test('transcribeMeeting rethrows 400 validation errors immediately without polling', () async {
    var getMeetingCalls = 0;
    var markFailedCalls = 0;
    final mock = MockClient((req) async {
      if (req.method == 'POST' && req.url.path.endsWith('/transcribe')) {
        return http.Response(
          jsonEncode({
            'ok': false,
            'error': {'code': 'VALIDATION_ERROR', 'message': 'Configure a Gemini API key in AI settings first.'},
          }),
          400,
        );
      }
      if (req.method == 'GET' && req.url.path.endsWith('/meetings/m1')) {
        getMeetingCalls++;
        return http.Response(
          jsonEncode({
            'ok': true,
            'data': {
              'id': 'm1',
              'organizationId': 'org1',
              'title': 'Syncview',
              'status': 'processing',
              'source': 'recording',
              'language': 'auto',
              'createdBy': 'u1',
              'createdAt': '2026-12-18T00:00:00Z',
              'updatedAt': '2026-12-18T00:00:00Z',
            },
          }),
          200,
        );
      }
      if (req.method == 'PATCH' && req.url.path.endsWith('/meetings/m1')) {
        markFailedCalls++;
        return http.Response(jsonEncode({'ok': true, 'data': {'id': 'm1'}}), 200);
      }
      return http.Response(jsonEncode({'ok': true, 'data': {}}), 200);
    });

    final api = ApiClient(
      baseUrl: 'https://api.example.com',
      tokenProvider: ({forceRefresh = false}) async => 'tok',
      httpClient: mock,
    );
    final repo = MeetingRepository(api);
    final processor = MeetingProcessor(
      ai: AiService(settings: AiSettingsRepository(api: api), api: api),
      meetings: repo,
    );

    await expectLater(
      processor.transcribeMeeting(
        orgId: 'org1',
        meetingId: 'm1',
        uid: 'u1',
        userName: 'Akash',
        title: 'Syncview',
        link: const MeetingLink(),
        context: const ProjectAiContext(),
        languages: const [MeetingLanguage.english],
      ),
      throwsA(isA<AppException>().having((e) => e.message, 'message', contains('Configure a Gemini API key'))),
    );
    expect(getMeetingCalls, 0);
    expect(markFailedCalls, 1);
  });
}
