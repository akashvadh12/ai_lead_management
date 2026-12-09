// Opt-in live test against the real Gemini API (uses network and quota):
//   flutter test test/live --dart-define-from-file=.env \
//     --dart-define=RUN_LIVE_AI=true --dart-define=LIVE_AI_AUDIO=/path/to/meeting.m4a
// Skipped in normal `flutter test` runs.
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:hive/hive.dart';
import 'package:lead_intel/app/app_config.dart';
import 'package:lead_intel/features/ai_analysis/data/ai_prompts.dart';
import 'package:lead_intel/features/ai_analysis/data/ai_service.dart';
import 'package:lead_intel/features/ai_analysis/data/ai_settings_repository.dart';
import 'package:lead_intel/features/ai_analysis/data/gemini_client.dart';
import 'package:lead_intel/features/ai_analysis/domain/ai_analysis_record.dart';
import 'package:lead_intel/features/ai_analysis/domain/ai_settings.dart';
import 'package:lead_intel/features/ai_analysis/domain/transcript.dart';

const _run = bool.fromEnvironment('RUN_LIVE_AI');
const _audioPath = String.fromEnvironment('LIVE_AI_AUDIO');

void main() {
  final skip = !_run || AppConfig.geminiApiKey.isEmpty ? 'Live AI test disabled' : null;
  late AiService service;
  final gemini = GeminiClient();

  setUpAll(() async {
    final dir = await Directory.systemTemp.createTemp('live_ai_hive_');
    Hive.init(dir.path);
    final box = await Hive.openBox('live_ai_settings');
    final repo = AiSettingsRepository(box: box, secrets: MemorySecretStore());
    service = AiService(settings: repo, gemini: gemini);
  });

  test('connection + models', () async {
    final status = await service.testConnection();
    // ignore: avoid_print
    print(status.message);
    final models = AiService.usableModels(await service.listModels());
    // ignore: avoid_print
    print('Usable models: ${models.map((m) => m.id).join(', ')}');
    expect(models, isNotEmpty);
  }, skip: skip);

  test('inline audio transcription + analysis + overview', () async {
    final file = File(_audioPath);
    final audio = AiService.audioInput(bytes: await file.readAsBytes(), fileName: file.uri.pathSegments.last);
    final t = await service.transcribeAudio(audio, language: MeetingLanguage.hinglish);
    // ignore: avoid_print
    print('Transcript (${t.language}, ${t.segments.length} segments, speakers ${t.speakers}):\n${t.toPromptText()}');
    // ignore: avoid_print
    print('Voice: ${t.voice?.toMap()}');
    expect(t.segments, isNotEmpty);

    final a = await service.analyzeTranscript(t, language: MeetingLanguage.hinglish);
    // ignore: avoid_print
    print('Analysis: ${a.toMap()}');
    expect(a.requirements, isNotEmpty);
  }, skip: skip ?? (_audioPath.isEmpty ? 'LIVE_AI_AUDIO not set' : null), timeout: const Timeout(Duration(minutes: 10)));

  test('Files API upload path', () async {
    final file = File(_audioPath);
    final key = AppConfig.geminiApiKey;
    final mime = AiService.audioMimeType(file.path)!;
    var uploaded = await gemini.uploadFile(apiKey: key, bytes: await file.readAsBytes(), mimeType: mime, displayName: 'smoke');
    try {
      uploaded = await gemini.waitUntilActive(key, uploaded);
      final res = await gemini.generateContent(
        apiKey: key,
        model: AiSettings.defaultModel,
        systemInstruction: AiPrompts.transcriptionSystem(MeetingLanguage.auto),
        parts: [
          {'fileData': {'mimeType': uploaded.mimeType, 'fileUri': uploaded.uri}},
          {'text': AiPrompts.transcriptionUser},
        ],
        responseSchema: AiPrompts.transcriptionSchema,
        temperature: 0,
      );
      final t = Transcript.fromMap(decodeModelJson(res.text));
      // ignore: avoid_print
      print('Files API transcript segments: ${t.segments.length}');
      expect(t.segments, isNotEmpty);
    } finally {
      await gemini.deleteFile(key, uploaded.name);
    }
  }, skip: skip ?? (_audioPath.isEmpty ? 'LIVE_AI_AUDIO not set' : null), timeout: const Timeout(Duration(minutes: 10)));
}
