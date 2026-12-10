import 'package:flutter_test/flutter_test.dart';
import 'package:resiliencesoft_briefly_ai/features/ai_analysis/data/gemini_client.dart';
import 'package:resiliencesoft_briefly_ai/features/ai_analysis/domain/ai_exception.dart';
import 'package:resiliencesoft_briefly_ai/features/ai_analysis/domain/json_read.dart';
import 'package:resiliencesoft_briefly_ai/features/ai_analysis/domain/meeting_analysis.dart';
import 'package:resiliencesoft_briefly_ai/features/ai_analysis/domain/transcript.dart';

void main() {
  group('timestamps', () {
    test('parse common formats', () {
      expect(parseTimestamp('01:15'), 75);
      expect(parseTimestamp('1:01:15'), 3675);
      expect(parseTimestamp('[00:05]'), 5);
      expect(parseTimestamp('75s'), 75);
      expect(parseTimestamp(12.5), 12.5);
      expect(parseTimestamp('abc'), isNull);
      expect(parseTimestamp(null), isNull);
    });

    test('format', () {
      expect(formatTimestamp(75), '1:15');
      expect(formatTimestamp(3675), '1:01:15');
      expect(formatTimestamp(null), '');
    });
  });

  group('decodeModelJson', () {
    test('plain, fenced and wrapped JSON', () {
      expect(decodeModelJson('{"a":1}')['a'], 1);
      expect(decodeModelJson('```json\n{"a":2}\n```')['a'], 2);
      expect(decodeModelJson('Here you go: {"a":3} thanks')['a'], 3);
    });

    test('garbage throws invalidResponse', () {
      expect(
        () => decodeModelJson('not json'),
        throwsA(isA<AiException>().having((e) => e.kind, 'kind', AiErrorKind.invalidResponse)),
      );
    });
  });

  group('Transcript.fromMap', () {
    test('segments with speakers and timestamps; fullText built when missing', () {
      final t = Transcript.fromMap({
        'language': 'Hinglish',
        'segments': [
          {'start': '00:00', 'end': '00:04', 'speaker': 'Client', 'text': 'Humein hospital website chahiye.'},
          {'start': '00:04', 'end': '00:09', 'speaker': 'Speaker 2', 'text': 'Sure, doctor profiles bhi?'},
          {'start': '00:09', 'speaker': 'Client', 'text': ''},
        ],
        'voiceAnalysis': {
          'overallMood': 'friendly',
          'speakers': [
            {'speaker': 'Client', 'tone': 'excited', 'talkSharePercent': '60'},
          ],
        },
      });
      expect(t.segments, hasLength(2));
      expect(t.segments.first.end, 4);
      expect(t.speakers, ['Client', 'Speaker 2']);
      expect(t.fullText, contains('Client: Humein hospital website chahiye.'));
      expect(t.voice?.speakers.single.talkSharePercent, 60);
      expect(t.toPromptText().split('\n').first, '[0:00] Client: Humein hospital website chahiye.');
    });

    test('tolerates missing / wrong types', () {
      final t = Transcript.fromMap({'segments': 'oops', 'speakers': 5});
      expect(t.isEmpty, isTrue);
      expect(t.voice, isNull);
    });

    test('round-trips through toMap', () {
      final t = Transcript.fromMap({
        'fullText': 'Hello',
        'segments': [
          {'start': 1, 'speaker': 'A', 'text': 'Hello'},
        ],
      });
      expect(Transcript.fromMap(t.toMap()), t);
    });
  });

  group('MeetingAnalysis.fromMap', () {
    test('parses the spec example defensively', () {
      final a = MeetingAnalysis.fromMap({
        'title': 'Hospital website kickoff',
        'summary': 'Client wants a hospital website.',
        'keyPoints': 'Single string instead of list',
        'sentiment': {'overall': 'POSITIVE', 'clientTone': 'enthusiastic'},
        'clientObjectives': ['Improve patient communication', '', 'Online appointments'],
        'requirements': [
          {'title': 'Doctor profiles', 'category': 'functional', 'status': 'confirmed', 'priority': 'high'},
          {'title': 'WhatsApp integration', 'category': 'Integration', 'status': 'maybe'},
          {'description': 'no title -> dropped'},
          'not a map',
        ],
        'budget': {'amount': '₹1,50,000', 'currency': 'inr'},
        'actionItems': [
          {'task': 'Send proposal', 'owner': 'Sales'},
          {'owner': 'nobody'},
        ],
        'pendingQuestions': ['Should patients pay online?'],
      });
      expect(a.keyPoints, ['Single string instead of list']);
      expect(a.sentiment.overall, 'positive');
      expect(a.clientObjectives, hasLength(2));
      expect(a.requirements, hasLength(2));
      expect(a.requirements.first.confirmed, isTrue);
      expect(a.requirements.first.priority, 'high');
      expect(a.requirements[1].confirmed, isFalse, reason: 'unknown status means suggested');
      expect(a.requirements[1].category, RequirementCategory.integration);
      expect(a.budget.discussed, isTrue);
      expect(a.budget.amount, 150000);
      expect(a.budget.currency, 'INR');
      expect(a.actionItems.single.task, 'Send proposal');
      expect(a.decisions, isEmpty);
      expect(MeetingAnalysis.fromMap(a.toMap()), a);
    });

    test('empty map gives an empty analysis', () {
      final a = MeetingAnalysis.fromMap(const {});
      expect(a.isEmpty, isTrue);
      expect(a.sentiment.overall, 'neutral');
    });
  });

  group('parseGenerateContentResponse', () {
    test('joins text parts and skips thoughts', () {
      final r = parseGenerateContentResponse(
        '{"candidates":[{"content":{"parts":[{"text":"thinking","thought":true},{"text":"{\\"ok\\":"},{"text":"true}"}]},'
        '"finishReason":"STOP"}],"modelVersion":"gemini-2.5-flash"}',
      );
      expect(r.text, '{"ok":true}');
      expect(r.modelVersion, 'gemini-2.5-flash');
    });

    test('MAX_TOKENS and blocked prompts raise typed errors', () {
      expect(
        () => parseGenerateContentResponse('{"candidates":[{"content":{"parts":[{"text":"{"}]},"finishReason":"MAX_TOKENS"}]}'),
        throwsA(isA<AiException>().having((e) => e.kind, 'kind', AiErrorKind.responseTooLong)),
      );
      expect(
        () => parseGenerateContentResponse('{"promptFeedback":{"blockReason":"SAFETY"}}'),
        throwsA(isA<AiException>().having((e) => e.kind, 'kind', AiErrorKind.blocked)),
      );
    });
  });

  group('mapGeminiError', () {
    AiErrorKind kind(int status, String body) => mapGeminiError(status, body).kind;

    test('maps provider errors', () {
      expect(
        kind(400, '{"error":{"code":400,"message":"API key not valid. Please pass a valid API key.","status":"INVALID_ARGUMENT","details":[{"reason":"API_KEY_INVALID"}]}}'),
        AiErrorKind.invalidKey,
      );
      expect(kind(429, '{"error":{"code":429,"message":"Quota exceeded","status":"RESOURCE_EXHAUSTED"}}'), AiErrorKind.quotaExceeded);
      expect(kind(404, '{"error":{"code":404,"message":"models/x is not found","status":"NOT_FOUND"}}'), AiErrorKind.modelNotFound);
      expect(kind(400, '{"error":{"code":400,"message":"Unsupported MIME type: audio/amr","status":"INVALID_ARGUMENT"}}'), AiErrorKind.unsupportedFile);
      expect(kind(503, '{"error":{"code":503,"message":"overloaded","status":"UNAVAILABLE"}}'), AiErrorKind.unavailable);
      expect(kind(403, 'not json'), AiErrorKind.permissionDenied);
    });

    test('never leaks the key', () {
      const key = 'AQ.secret-key-value-1234';
      final e = mapGeminiError(400, '{"error":{"message":"bad key $key"}}', apiKey: key);
      expect(e.message.contains(key), isFalse);
      expect(e.details!.contains(key), isFalse);
    });
  });
}
