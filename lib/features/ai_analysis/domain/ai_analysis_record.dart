import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:equatable/equatable.dart';

import 'json_read.dart';
import 'meeting_analysis.dart';
import 'transcript.dart';

enum AiSourceType {
  audio('audio', 'Audio file'),
  text('text', 'Transcript text');

  const AiSourceType(this.key, this.label);
  final String key;
  final String label;

  static AiSourceType fromKey(String? key) => values.firstWhere((s) => s.key == key, orElse: () => AiSourceType.text);
}

/// Language hint for transcription / analysis.
enum MeetingLanguage {
  auto('auto', 'Auto-detect'),
  english('en', 'English'),
  hindi('hi', 'Hindi'),
  hinglish('hinglish', 'Hinglish');

  const MeetingLanguage(this.key, this.label);
  final String key;
  final String label;

  static MeetingLanguage fromKey(String? key) =>
      values.firstWhere((l) => l.key == key, orElse: () => MeetingLanguage.auto);
}

/// A saved AI run for a project: transcript + meeting intelligence.
/// Stored at organizations/{orgId}/leads/{leadId}/projects/{projectId}/aiAnalyses/{id}.
class AiAnalysisRecord extends Equatable {
  const AiAnalysisRecord({
    required this.id,
    required this.organizationId,
    required this.leadId,
    required this.projectId,
    required this.title,
    required this.sourceType,
    required this.language,
    required this.provider,
    required this.analysisModel,
    required this.transcript,
    required this.analysis,
    required this.createdBy,
    this.sourceFileName = '',
    this.transcriptionModel,
    this.createdByName = '',
    this.createdAt,
  });

  factory AiAnalysisRecord.fromMap(String id, Map<String, dynamic> m) => AiAnalysisRecord(
        id: id,
        organizationId: readString(m['organizationId']),
        leadId: readString(m['leadId']),
        projectId: readString(m['projectId']),
        title: readString(m['title']),
        sourceType: AiSourceType.fromKey(readString(m['sourceType'])),
        sourceFileName: readString(m['sourceFileName']),
        language: MeetingLanguage.fromKey(readString(m['language'])),
        provider: readString(m['provider'], 'gemini'),
        transcriptionModel: readOptString(m['transcriptionModel']),
        analysisModel: readString(m['analysisModel']),
        transcript: Transcript.fromMap(readMap(m['transcript'])),
        analysis: MeetingAnalysis.fromMap(readMap(m['analysis'])),
        createdBy: readString(m['createdBy']),
        createdByName: readString(m['createdByName']),
        createdAt: (m['createdAt'] as Timestamp?)?.toDate(),
      );

  final String id;
  final String organizationId;
  final String leadId;
  final String projectId;
  final String title;
  final AiSourceType sourceType;
  final String sourceFileName;
  final MeetingLanguage language;
  final String provider;
  final String? transcriptionModel;
  final String analysisModel;
  final Transcript transcript;
  final MeetingAnalysis analysis;
  final String createdBy;
  final String createdByName;
  final DateTime? createdAt;

  @override
  List<Object?> get props => [id, title, sourceType, transcript, analysis, createdAt];
}
