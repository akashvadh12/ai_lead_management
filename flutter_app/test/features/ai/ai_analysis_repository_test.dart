import 'package:flutter_test/flutter_test.dart';
import 'package:resiliencesoft_briefly_ai/features/ai_analysis/data/ai_analysis_repository.dart';
import 'package:resiliencesoft_briefly_ai/features/ai_analysis/domain/transcript.dart';

void main() {
  test('long transcripts are trimmed to fit SQL/storage limits', () {
    final segments = List.generate(
      2000,
      (i) => TranscriptSegment(text: 'x' * 300, speaker: 'S', start: i.toDouble()),
    );
    final map = AiAnalysisRepository.transcriptForStorage(
      Transcript(fullText: 'y' * 400000, segments: segments),
    );
    expect((map['fullText'] as String).length, AiAnalysisRepository.maxTranscriptChars);
    expect((map['segments'] as List).length, lessThan(1500));
  });
}
