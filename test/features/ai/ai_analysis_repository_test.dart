import 'package:fake_cloud_firestore/fake_cloud_firestore.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:lead_intel/features/ai_analysis/data/ai_analysis_repository.dart';
import 'package:lead_intel/features/ai_analysis/domain/ai_analysis_record.dart';
import 'package:lead_intel/features/ai_analysis/domain/meeting_analysis.dart';
import 'package:lead_intel/features/ai_analysis/domain/transcript.dart';

void main() {
  test('saves an analysis under the project and reads it back', () async {
    final db = FakeFirebaseFirestore();
    final repo = AiAnalysisRepository(db);
    final id = await repo.saveAnalysis(
      orgId: 'o1',
      leadId: 'l1',
      projectId: 'p1',
      uid: 'u1',
      userName: 'Asha',
      title: '',
      sourceType: AiSourceType.audio,
      sourceFileName: 'call.m4a',
      language: MeetingLanguage.hinglish,
      provider: 'gemini',
      transcriptionModel: 'gemini-2.5-flash',
      analysisModel: 'gemini-2.5-flash',
      transcript: const Transcript(
        fullText: 'Client: hello',
        segments: [TranscriptSegment(text: 'hello', speaker: 'Client', start: 0, end: 2)],
      ),
      analysis: const MeetingAnalysis(title: 'Kickoff', summary: 'Hospital website'),
    );
    final doc = await db.doc('organizations/o1/leads/l1/projects/p1/aiAnalyses/$id').get();
    expect(doc.data()!['title'], 'Kickoff', reason: 'falls back to the AI title');
    expect(doc.data()!['organizationId'], 'o1');
    expect(doc.data()!.containsKey('apiKey'), isFalse);

    final list = await repo.watchAnalyses('o1', 'l1', 'p1').first;
    expect(list.single.transcript.segments.single.speaker, 'Client');
    expect(list.single.language, MeetingLanguage.hinglish);
    expect(list.single.analysis.summary, 'Hospital website');
  });

  test('long transcripts are trimmed to fit a Firestore document', () {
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

  test('overview update bumps the version', () async {
    final db = FakeFirebaseFirestore();
    await db.doc('organizations/o1/leads/l1/projects/p1').set({'overview': '', 'overviewVersion': 2});
    await AiAnalysisRepository(db).updateProjectOverview(
      orgId: 'o1', leadId: 'l1', projectId: 'p1', uid: 'u1', overview: 'New overview', currentVersion: 2);
    final data = (await db.doc('organizations/o1/leads/l1/projects/p1').get()).data()!;
    expect(data['overview'], 'New overview');
    expect(data['overviewVersion'], 3);
    expect(data['updatedBy'], 'u1');
  });
}
