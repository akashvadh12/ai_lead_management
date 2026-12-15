import 'speaker_person.dart';
import 'transcript.dart';

final _spkRe = RegExp(r'^spk_\d+$', caseSensitive: false);

SpeakerMapEntry _empty(String label) => SpeakerMapEntry(label: label);

/// Convert AI labels into stable `spk_N` ids. Keeps existing map assignments.
Transcript normalizeTranscriptSpeakers(Transcript input) {
  final existing = Map<String, SpeakerMapEntry>.from(input.speakerMap);
  final labelToId = <String, String>{};
  var next = 1;

  for (final id in existing.keys) {
    final m = RegExp(r'^spk_(\d+)$', caseSensitive: false).firstMatch(id);
    if (m != null) {
      final n = int.tryParse(m.group(1)!) ?? 0;
      if (n >= next) next = n + 1;
    }
  }

  for (final e in existing.entries) {
    if (!_spkRe.hasMatch(e.key)) continue;
    final sid = 'spk_${RegExp(r'\d+').firstMatch(e.key)!.group(0)}';
    final label = e.value.label.trim();
    if (label.isNotEmpty) labelToId[label.toLowerCase()] = sid;
    labelToId[sid.toLowerCase()] = sid;
  }

  String alloc(String raw) {
    final label = raw.trim();
    if (label.isEmpty) return '';
    final key = label.toLowerCase();
    final hit = labelToId[key];
    if (hit != null) return hit;
    if (_spkRe.hasMatch(label)) {
      final sid = 'spk_${RegExp(r'\d+').firstMatch(label)!.group(0)}';
      labelToId[key] = sid;
      labelToId[sid] = sid;
      existing.putIfAbsent(sid, () => _empty(label));
      return sid;
    }
    final sid = 'spk_${next++}';
    labelToId[key] = sid;
    existing[sid] = _empty(label);
    return sid;
  }

  final segments = [
    for (final s in input.segments) TranscriptSegment(text: s.text, speaker: alloc(s.speaker), start: s.start, end: s.end),
  ];

  final order = <String>[];
  final seen = <String>{};
  for (final s in segments) {
    if (s.speaker.isEmpty || seen.contains(s.speaker)) continue;
    seen.add(s.speaker);
    order.add(s.speaker);
  }
  for (final raw in input.speakers) {
    final id = alloc(raw);
    if (id.isNotEmpty && !seen.contains(id)) {
      seen.add(id);
      order.add(id);
    }
  }

  final speakerMap = <String, SpeakerMapEntry>{
    for (final id in order) id: existing[id] ?? _empty(id),
  };
  for (final e in existing.entries) {
    if (_spkRe.hasMatch(e.key) && !speakerMap.containsKey(e.key)) {
      speakerMap[e.key] = e.value;
    }
  }

  return Transcript(
    fullText: input.fullText,
    language: input.language,
    speakers: order,
    segments: segments,
    voice: input.voice,
    speakerMap: speakerMap,
  );
}

/// Remap all [sourceId] turns onto [targetId]; drop source map entry.
Transcript mergeSpeakers(Transcript input, String sourceId, String targetId) {
  if (sourceId.isEmpty || targetId.isEmpty || sourceId == targetId) return input;
  final map = Map<String, SpeakerMapEntry>.from(input.speakerMap);
  if (!map.containsKey(targetId) && map.containsKey(sourceId)) {
    map[targetId] = map[sourceId]!;
  }
  map.remove(sourceId);
  final segments = [
    for (final s in input.segments)
      TranscriptSegment(
        text: s.text,
        speaker: s.speaker == sourceId ? targetId : s.speaker,
        start: s.start,
        end: s.end,
      ),
  ];
  final speakers = [
    for (final id in input.speakers)
      if (id != sourceId) id,
  ];
  if (!speakers.contains(targetId) && segments.any((s) => s.speaker == targetId)) {
    speakers.insert(0, targetId);
  }
  return Transcript(
    fullText: input.fullText,
    language: input.language,
    speakers: speakers,
    segments: segments,
    voice: input.voice,
    speakerMap: map,
  );
}
