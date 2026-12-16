import 'package:flutter_test/flutter_test.dart';
import 'package:resiliencesoft_briefly_ai/features/ai_analysis/domain/speaker_normalize.dart';
import 'package:resiliencesoft_briefly_ai/features/ai_analysis/domain/transcript.dart';

void main() {
  group('speakerMap', () {
    test('fromMap keeps speakerMap and resolves display names', () {
      final t = Transcript.fromMap({
        'segments': [
          {'speaker': 'spk_1', 'text': 'Hi', 'start': 0},
          {'speaker': 'spk_2', 'text': 'Hey', 'start': 2},
        ],
        'speakers': ['spk_1', 'spk_2'],
        'speakerMap': {
          'spk_1': {'label': 'Speaker 1', 'displayName': 'Akash', 'type': 'user', 'refId': 'u1'},
          'spk_2': {'label': 'Speaker 2', 'displayName': 'Rahul', 'type': 'lead', 'refId': 'l1'},
        },
      });
      expect(t.displayNameFor('spk_1'), 'Akash');
      expect(t.isMe('spk_1', 'u1'), isTrue);
      expect(t.isMe('spk_2', 'u1'), isFalse);
      expect(t.toPromptText(), contains('Akash: Hi'));
      expect(Transcript.fromMap(t.toMap()).speakerMap['spk_1']!.refId, 'u1');
    });

    test('normalizeTranscriptSpeakers assigns stable spk ids', () {
      final t = Transcript.fromMap({
        'segments': [
          {'speaker': 'Speaker 1', 'text': 'A'},
          {'speaker': 'Speaker 2', 'text': 'B'},
        ],
      });
      final n = normalizeTranscriptSpeakers(t);
      expect(n.segments.map((s) => s.speaker).toList(), ['spk_1', 'spk_2']);
      expect(n.speakerMap['spk_1']!.label, 'Speaker 1');
    });

    test('mergeSpeakers remaps source onto target', () {
      final t = Transcript.fromMap({
        'segments': [
          {'speaker': 'spk_1', 'text': 'A'},
          {'speaker': 'spk_3', 'text': 'B'},
        ],
        'speakers': ['spk_1', 'spk_3'],
        'speakerMap': {
          'spk_1': {'label': 'Speaker 1', 'displayName': 'Akash', 'type': 'user', 'refId': 'u1'},
          'spk_3': {'label': 'Speaker 3', 'displayName': 'Also', 'type': 'custom', 'refId': null},
        },
      });
      final m = mergeSpeakers(t, 'spk_3', 'spk_1');
      expect(m.segments.map((s) => s.speaker).toList(), ['spk_1', 'spk_1']);
      expect(m.speakerMap.containsKey('spk_3'), isFalse);
      expect(m.displayNameFor('spk_1'), 'Akash');
    });
  });
}
