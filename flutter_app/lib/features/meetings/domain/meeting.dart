import 'package:equatable/equatable.dart';

import '../../../core/utils/firestore_utils.dart';
import '../../ai_analysis/domain/ai_analysis_record.dart';
import '../../ai_analysis/domain/json_read.dart';
import '../../ai_analysis/domain/meeting_analysis.dart';
import '../../ai_analysis/domain/speaker_person.dart';
import '../../ai_analysis/domain/transcript.dart';

enum MeetingStatus {
  /// Audio is saved on this device; no transcript yet ("Transcribe with Agent").
  recorded('recorded', 'Audio only'),
  processing('processing', 'Processing'),
  completed('completed', 'Ready'),
  failed('failed', 'Needs attention');

  const MeetingStatus(this.key, this.label);
  final String key;
  final String label;

  static MeetingStatus fromKey(String? key) => switch ((key ?? '').trim().toLowerCase()) {
        'recorded' || 'uploaded' => MeetingStatus.recorded,
        'processing' || 'transcribing' || 'analyzing' || 'queued' => MeetingStatus.processing,
        'completed' || 'transcribed' || 'ready' => MeetingStatus.completed,
        _ => MeetingStatus.failed,
      };
}

enum MeetingSource {
  recording('recording', 'Recorded in app'),
  audio('audio', 'Audio file'),
  text('text', 'Pasted transcript');

  const MeetingSource(this.key, this.label);
  final String key;
  final String label;

  bool get isAudio => this != MeetingSource.text;

  static MeetingSource fromKey(String? key) =>
      values.firstWhere((s) => s.key == key, orElse: () => MeetingSource.recording);
}

/// Languages a recording is transcribed in (each gets its own transcript).
const transcriptLanguages = [MeetingLanguage.english, MeetingLanguage.hindi, MeetingLanguage.hinglish];

/// Optional lead / project a meeting belongs to.
class MeetingLink extends Equatable {
  const MeetingLink({this.leadId, this.leadName = '', this.projectId, this.projectName = ''});
  final String? leadId;
  final String leadName;
  final String? projectId;
  final String projectName;

  bool get hasProject => leadId != null && projectId != null;
  bool get isEmpty => leadId == null && projectId == null;

  Map<String, dynamic> toMap() => {
        'leadId': leadId,
        'leadName': leadName,
        'projectId': projectId,
        'projectName': projectName,
      };

  @override
  List<Object?> get props => [leadId, leadName, projectId, projectName];
}

/// A client meeting: what was said (transcript) and what AI extracted from it.
/// Stored at organizations/{orgId}/meetings/{meetingId}. When linked to a
/// project, the results are also saved as an AI analysis under the project
/// ([analysisId]) so they feed the project overview.
class Meeting extends Equatable {
  const Meeting({
    required this.id,
    required this.organizationId,
    required this.title,
    required this.status,
    required this.source,
    required this.createdBy,
    this.language = MeetingLanguage.auto,
    this.durationSeconds = 0,
    this.link = const MeetingLink(),
    this.analysisId,
    this.summary = '',
    this.attendees = const [],
    this.errorMessage = '',
    this.transcript,
    this.transcripts = const {},
    this.pendingLanguages = const [],
    this.translationErrors = const {},
    this.analysis,
    this.transcriptionModel,
    this.analysisModel,
    this.audioStoragePath,
    this.audioFileName,
    this.audioMimeType,
    this.audioBytes,
    this.createdByName = '',
    this.createdAt,
    this.updatedAt,
  });

  factory Meeting.fromMap(String id, Map<String, dynamic> m) {
    final transcript = m['transcript'] is Map ? Transcript.fromMap(readMap(m['transcript'])) : null;
    final analysis = m['analysis'] is Map ? MeetingAnalysis.fromMap(readMap(m['analysis'])) : null;
    final stored = readMap(m['transcripts']);
    final transcripts = <MeetingLanguage, Transcript>{
      for (final l in transcriptLanguages)
        if (stored[l.key] is Map) l: Transcript.fromMap(readMap(stored[l.key])),
    };
    final rawPending = m['pendingLanguages'];
    final pendingLanguages = rawPending is List
        ? rawPending
            .whereType<String>()
            .map(MeetingLanguage.fromKey)
            .where((l) => l != MeetingLanguage.auto && !transcripts.containsKey(l))
            .toSet()
            .toList()
        : const <MeetingLanguage>[];
    final rawErrors = readMap(m['translationErrors']);
    final translationErrors = <MeetingLanguage, String>{
      for (final entry in rawErrors.entries)
        if (entry.value is String && (entry.value as String).trim().isNotEmpty)
          MeetingLanguage.fromKey(entry.key): (entry.value as String).trim(),
    };
    return Meeting(
      id: id,
      organizationId: readString(m['organizationId']),
      title: readString(m['title'], 'Meeting'),
      status: MeetingStatus.fromKey(readOptString(m['status'])),
      source: MeetingSource.fromKey(readOptString(m['source'])),
      language: MeetingLanguage.fromKey(readOptString(m['language'])),
      durationSeconds: (m['durationSeconds'] as num?)?.toInt() ?? 0,
      link: MeetingLink(
        leadId: readOptString(m['leadId']),
        leadName: readString(m['leadName']),
        projectId: readOptString(m['projectId']),
        projectName: readString(m['projectName']),
      ),
      analysisId: readOptString(m['analysisId']),
      summary: readString(m['summary']),
      attendees: [
        for (final e in readMapList(m['attendees']))
          SpeakerMapEntry.attendee(
            displayName: readString(e['displayName']),
            type: parseSpeakerPersonType(e['type']),
            refId: readOptString(e['refId']),
          ),
      ].where((a) => a.displayName.trim().isNotEmpty).toList(),
      errorMessage: readString(m['errorMessage']),
      transcript: transcript,
      transcripts: transcripts,
      pendingLanguages: pendingLanguages,
      translationErrors: translationErrors,
      analysis: analysis,
      transcriptionModel: readOptString(m['transcriptionModel']),
      analysisModel: readOptString(m['analysisModel']),
      audioStoragePath: readOptString(m['audioStoragePath']),
      audioFileName: readOptString(m['audioFileName']),
      audioMimeType: readOptString(m['audioMimeType']),
      audioBytes: (m['audioBytes'] as num?)?.toInt(),
      createdBy: readString(m['createdBy']),
      createdByName: readString(m['createdByName']),
      createdAt: asDateTime(m['createdAt']),
      updatedAt: asDateTime(m['updatedAt']),
    );
  }

  final String id;
  final String organizationId;
  final String title;
  final MeetingStatus status;
  final MeetingSource source;
  final MeetingLanguage language;
  final int durationSeconds;
  final MeetingLink link;
  final String? analysisId;
  final String summary;
  /// People expected in the meeting (leads / team / custom) for STT + mapping.
  final List<SpeakerMapEntry> attendees;
  final String errorMessage;
  /// Primary transcript (English when available) with timestamps.
  final Transcript? transcript;

  /// One transcript per language the recording was transcribed in.
  final Map<MeetingLanguage, Transcript> transcripts;
  final List<MeetingLanguage> pendingLanguages;
  final Map<MeetingLanguage, String> translationErrors;
  final MeetingAnalysis? analysis;
  final String? transcriptionModel;
  final String? analysisModel;
  final String? audioStoragePath;
  final String? audioFileName;
  final String? audioMimeType;
  final int? audioBytes;
  final String createdBy;
  final String createdByName;
  final DateTime? createdAt;
  final DateTime? updatedAt;

  bool get isReady => status == MeetingStatus.completed && analysis != null;

  /// Saved audio waiting for (or without) a transcript.
  bool get isAudioOnly => status == MeetingStatus.recorded;

  /// The transcript in [language], falling back to the primary one.
  Transcript? transcriptIn(MeetingLanguage language) => transcripts[language] ?? (transcripts.isEmpty ? transcript : null);

  /// Processing that stopped without finishing (app closed mid-way).
  bool isStale({DateTime? now}) =>
      status == MeetingStatus.processing &&
      (updatedAt ?? createdAt) != null &&
      (now ?? DateTime.now()).difference((updatedAt ?? createdAt)!) > const Duration(minutes: 20);

  @override
  List<Object?> get props => [
        id,
        title,
        status,
        source,
        link,
        analysisId,
        summary,
        attendees,
        errorMessage,
        transcript,
        transcripts,
        pendingLanguages,
        translationErrors,
        analysis,
        audioStoragePath,
        audioFileName,
        updatedAt,
      ];
}
