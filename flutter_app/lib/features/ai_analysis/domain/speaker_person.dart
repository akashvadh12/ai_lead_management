import 'package:equatable/equatable.dart';

import 'json_read.dart';

enum SpeakerPersonType { user, lead, custom }

SpeakerPersonType parseSpeakerPersonType(Object? v) {
  switch (readString(v).toLowerCase()) {
    case 'user':
      return SpeakerPersonType.user;
    case 'lead':
      return SpeakerPersonType.lead;
    default:
      return SpeakerPersonType.custom;
  }
}

String speakerPersonTypeName(SpeakerPersonType t) => switch (t) {
      SpeakerPersonType.user => 'user',
      SpeakerPersonType.lead => 'lead',
      SpeakerPersonType.custom => 'custom',
    };

/// Person assignment for one stable speaker id (`spk_N`).
class SpeakerMapEntry extends Equatable {
  const SpeakerMapEntry({
    this.label = '',
    this.displayName = '',
    this.type = SpeakerPersonType.custom,
    this.refId,
  });

  factory SpeakerMapEntry.fromMap(Map<String, dynamic> m) => SpeakerMapEntry(
        label: readString(m['label']),
        displayName: readString(m['displayName']),
        type: parseSpeakerPersonType(m['type']),
        refId: readOptString(m['refId']),
      );

  /// Attendee row (no AI label yet).
  factory SpeakerMapEntry.attendee({
    required String displayName,
    required SpeakerPersonType type,
    String? refId,
  }) =>
      SpeakerMapEntry(displayName: displayName, type: type, refId: refId);

  final String label;
  final String displayName;
  final SpeakerPersonType type;
  final String? refId;

  String get resolvedName {
    final n = displayName.trim().isNotEmpty ? displayName.trim() : label.trim();
    return n;
  }

  Map<String, dynamic> toMap() => {
        'label': label,
        'displayName': displayName,
        'type': speakerPersonTypeName(type),
        'refId': refId,
      };

  SpeakerMapEntry copyWith({
    String? label,
    String? displayName,
    SpeakerPersonType? type,
    String? refId,
    bool clearRefId = false,
  }) =>
      SpeakerMapEntry(
        label: label ?? this.label,
        displayName: displayName ?? this.displayName,
        type: type ?? this.type,
        refId: clearRefId ? null : (refId ?? this.refId),
      );

  @override
  List<Object?> get props => [label, displayName, type, refId];
}

Map<String, SpeakerMapEntry> readSpeakerMap(Object? v) {
  final raw = readMap(v);
  if (raw.isEmpty) return const {};
  return {
    for (final e in raw.entries)
      if (e.key.trim().isNotEmpty) e.key.trim(): SpeakerMapEntry.fromMap(readMap(e.value)),
  };
}
