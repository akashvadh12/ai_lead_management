import 'package:equatable/equatable.dart';

import 'json_read.dart';
import 'speaker_person.dart';

class TranscriptSegment extends Equatable {
  const TranscriptSegment({required this.text, this.speaker = '', this.start, this.end});

  factory TranscriptSegment.fromMap(Map<String, dynamic> m) => TranscriptSegment(
        text: readString(m['text']),
        speaker: readString(m['speaker']),
        start: parseTimestamp(m['start'] ?? m['startTime']),
        end: parseTimestamp(m['end'] ?? m['endTime']),
      );

  final String text;
  final String speaker;

  /// Seconds from the start of the recording, when known.
  final double? start;
  final double? end;

  Map<String, dynamic> toMap() => {'text': text, 'speaker': speaker, 'start': start, 'end': end};

  @override
  List<Object?> get props => [text, speaker, start, end];
}

/// Per-speaker voice cues inferred from the audio.
class SpeakerVoice extends Equatable {
  const SpeakerVoice({required this.speaker, this.role = '', this.tone = '', this.talkSharePercent, this.notes = ''});

  factory SpeakerVoice.fromMap(Map<String, dynamic> m) => SpeakerVoice(
        speaker: readString(m['speaker']),
        role: readString(m['role']),
        tone: readString(m['tone']),
        talkSharePercent: readDouble(m['talkSharePercent']),
        notes: readString(m['notes']),
      );

  final String speaker;
  final String role;
  final String tone;
  final double? talkSharePercent;
  final String notes;

  Map<String, dynamic> toMap() =>
      {'speaker': speaker, 'role': role, 'tone': tone, 'talkSharePercent': talkSharePercent, 'notes': notes};

  @override
  List<Object?> get props => [speaker, role, tone, talkSharePercent, notes];
}

/// Voice analysis from the recording itself (tone, energy, talk share).
/// Only available when the source was audio.
class VoiceAnalysis extends Equatable {
  const VoiceAnalysis({this.overallMood = '', this.energy = '', this.speakers = const [], this.notes = ''});

  factory VoiceAnalysis.fromMap(Map<String, dynamic> m) => VoiceAnalysis(
        overallMood: readString(m['overallMood']),
        energy: readString(m['energy']),
        speakers: readMapList(m['speakers']).map(SpeakerVoice.fromMap).where((s) => s.speaker.isNotEmpty).toList(),
        notes: readString(m['notes']),
      );

  final String overallMood;
  final String energy;
  final List<SpeakerVoice> speakers;
  final String notes;

  bool get isEmpty => overallMood.isEmpty && energy.isEmpty && speakers.isEmpty && notes.isEmpty;

  Map<String, dynamic> toMap() => {
        'overallMood': overallMood,
        'energy': energy,
        'speakers': [for (final s in speakers) s.toMap()],
        'notes': notes,
      };

  @override
  List<Object?> get props => [overallMood, energy, speakers, notes];
}

class Transcript extends Equatable {
  const Transcript({
    required this.fullText,
    this.language = '',
    this.speakers = const [],
    this.segments = const [],
    this.voice,
    this.speakerMap = const {},
  });

  /// Parses the model's JSON (or a stored Firestore map). Builds [fullText]
  /// from segments when the model omits it.
  factory Transcript.fromMap(Map<String, dynamic> m) {
    final segments =
        readMapList(m['segments']).map(TranscriptSegment.fromMap).where((s) => s.text.isNotEmpty).toList();
    var full = readString(m['fullText']);
    if (full.isEmpty) {
      full = segments.map((s) => s.speaker.isEmpty ? s.text : '${s.speaker}: ${s.text}').join('\n');
    }
    final voiceMap = readMap(m['voiceAnalysis']);
    final voice = voiceMap.isEmpty ? null : VoiceAnalysis.fromMap(voiceMap);
    final speakers = readStringList(m['speakers']);
    final speakerMap = readSpeakerMap(m['speakerMap']);
    return Transcript(
      fullText: full,
      language: readString(m['language']),
      speakers: speakers.isNotEmpty
          ? speakers
          : {for (final s in segments) if (s.speaker.isNotEmpty) s.speaker}.toList(),
      segments: segments,
      voice: voice == null || voice.isEmpty ? null : voice,
      speakerMap: speakerMap,
    );
  }

  /// A transcript typed or pasted by the user (no timestamps).
  factory Transcript.fromText(String text, {String language = ''}) =>
      Transcript(fullText: text.trim(), language: language);

  final String fullText;
  final String language;
  final List<String> speakers;
  final List<TranscriptSegment> segments;
  final VoiceAnalysis? voice;
  final Map<String, SpeakerMapEntry> speakerMap;

  bool get isEmpty => fullText.trim().isEmpty;

  String displayNameFor(String speakerId) {
    final id = speakerId.trim();
    if (id.isEmpty) return '';
    final e = speakerMap[id];
    if (e == null) return id;
    final n = e.resolvedName;
    return n.isNotEmpty ? n : id;
  }

  bool isMe(String speakerId, String? currentUserId) {
    if (currentUserId == null || currentUserId.isEmpty) return false;
    final e = speakerMap[speakerId];
    return e != null && e.type == SpeakerPersonType.user && e.refId == currentUserId;
  }

  Transcript withSpeakerMap(Map<String, SpeakerMapEntry> map) => Transcript(
        fullText: fullText,
        language: language,
        speakers: speakers,
        segments: segments,
        voice: voice,
        speakerMap: map,
      );

  /// Text sent to the analysis model: timestamped, speaker-labelled lines
  /// when available, otherwise the plain text.
  String toPromptText() {
    if (segments.isEmpty) return fullText;
    return segments.map((s) {
      final ts = formatTimestamp(s.start);
      final name = s.speaker.isEmpty ? '' : displayNameFor(s.speaker);
      final who = name.isEmpty ? '' : '$name: ';
      return '${ts.isEmpty ? '' : '[$ts] '}$who${s.text}';
    }).join('\n');
  }

  Map<String, dynamic> toMap() => {
        'fullText': fullText,
        'language': language,
        'speakers': speakers,
        'segments': [for (final s in segments) s.toMap()],
        'voiceAnalysis': voice?.toMap(),
        'speakerMap': {for (final e in speakerMap.entries) e.key: e.value.toMap()},
      };

  @override
  List<Object?> get props => [fullText, language, speakers, segments, voice, speakerMap];
}
