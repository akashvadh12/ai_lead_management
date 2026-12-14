import 'dart:typed_data';

import '../../../core/network/api_client.dart';
import '../../../core/utils/firestore_utils.dart';
import '../domain/ai_analysis_record.dart';
import '../domain/ai_exception.dart';
import '../domain/ai_settings.dart';
import '../domain/meeting_analysis.dart';
import '../domain/transcript.dart';
import 'ai_settings_repository.dart';

class AudioInput {
  const AudioInput({required this.bytes, required this.fileName, required this.mimeType});
  final Uint8List bytes;
  final String fileName;
  final String mimeType;
}

enum AiProgress {
  preparing('Preparing…'),
  uploading('Uploading audio to the secure server…'),
  processing('Waiting for Gemini to process the audio…'),
  transcribing('Generating transcript…'),
  analyzing('Analysing the meeting…'),
  saving('Saving results…');

  const AiProgress(this.label);
  final String label;
}

class ProjectAiContext {
  const ProjectAiContext({this.name = '', this.description = '', this.leadName = '', this.overview = ''});
  final String name;
  final String description;
  final String leadName;
  final String overview;
}

/// Gemini operations run only through authenticated Next.js API routes.
class AiService {
  AiService({required this._settings, required ApiClient api}) : _api = api;

  final AiSettingsRepository _settings;
  final ApiClient _api;

  static const int maxAudioBytes = 100 * 1024 * 1024;
  static const Map<String, String> audioMimeTypes = {
    'wav': 'audio/wav', 'mp3': 'audio/mp3', 'aiff': 'audio/aiff', 'aif': 'audio/aiff',
    'aac': 'audio/aac', 'ogg': 'audio/ogg', 'oga': 'audio/ogg', 'opus': 'audio/ogg',
    'flac': 'audio/flac', 'm4a': 'audio/mp4', 'mp4': 'audio/mp4', 'webm': 'audio/webm',
  };

  String? lastTranscriptionModel;
  String? lastAnalysisModel;

  static List<String> get supportedAudioExtensions => audioMimeTypes.keys.toList();

  static String? audioMimeType(String fileName) {
    final dot = fileName.lastIndexOf('.');
    if (dot < 0) return null;
    return audioMimeTypes[fileName.substring(dot + 1).toLowerCase()];
  }

  static AudioInput audioInput({required Uint8List bytes, required String fileName}) {
    final mime = audioMimeType(fileName);
    if (mime == null) {
      throw AiException(AiErrorKind.unsupportedFile, 'Unsupported audio format. Use: ${supportedAudioExtensions.join(', ')}.');
    }
    if (bytes.isEmpty) throw const AiException(AiErrorKind.unsupportedFile, 'The selected audio file is empty.');
    if (bytes.length > maxAudioBytes) {
      throw const AiException(AiErrorKind.fileTooLarge, 'Audio files must be 100 MB or smaller.');
    }
    return AudioInput(bytes: bytes, fileName: fileName, mimeType: mime);
  }

  static List<AiModelInfo> usableModels(List<AiModelInfo> models, {AiProvider provider = AiProvider.gemini}) =>
      models.where((m) => m.id.startsWith('gemini-') && !m.id.contains('live') && !m.id.contains('tts')).toList();

  static List<AiModelInfo> speechModels(List<AiModelInfo> models, {required AiProvider provider}) =>
      models.where((m) => m.id.contains('transcribe')).toList();

  Future<List<AiModelInfo>> listModels({String? apiKey, AiProvider? provider}) async {
    final data = await _api.post('/ai/models', {
      if (apiKey != null && apiKey.trim().isNotEmpty) 'candidateApiKey': apiKey.trim(),
    });
    final ids = (data['models'] as List? ?? const []).whereType<String>();
    return [for (final id in ids) AiModelInfo(id: id, displayName: id)];
  }

  Future<({String message, String modelId, List<AiModelInfo> models})> testConnection({String? apiKey, String? model}) async {
    final settings = _settings.loadSettings();
    final data = await _api.post('/ai/analyze', {
      'task': 'test',
      'model': model ?? settings.analysisModel,
      if (apiKey != null && apiKey.trim().isNotEmpty) 'candidateApiKey': apiKey.trim(),
    });
    final models = await listModels(apiKey: apiKey);
    return (
      message: 'Gemini connected with ${asString(data['model']).isEmpty ? settings.analysisModel : asString(data['model'])}.',
      modelId: asString(data['model']),
      models: models,
    );
  }

  Future<Transcript> transcribeAudio(
    AudioInput audio, {
    MeetingLanguage language = MeetingLanguage.auto,
    void Function(AiProgress progress)? onProgress,
  }) async =>
      (await transcribeAudioLanguages(audio, [language], onProgress: onProgress)).values.first;

  Future<Map<MeetingLanguage, Transcript>> transcribeAudioLanguages(
    AudioInput audio,
    List<MeetingLanguage> languages, {
    void Function(AiProgress progress)? onProgress,
    void Function(MeetingLanguage language)? onLanguage,
  }) async {
    final result = <MeetingLanguage, Transcript>{};
    for (final language in languages) {
      onLanguage?.call(language);
      onProgress?.call(AiProgress.uploading);
      final data = await _api.postMultipart(
        '/ai/transcribe',
        fileField: 'audio',
        fileName: audio.fileName,
        mimeType: audio.mimeType,
        bytes: audio.bytes,
        fields: {'language': language.key},
      );
      final raw = data['transcript'];
      final transcript = Transcript.fromMap(raw is Map ? Map<String, dynamic>.from(raw) : <String, dynamic>{});
      if (transcript.isEmpty) throw const AiException(AiErrorKind.invalidResponse, 'Gemini found no speech in this recording.');
      result[language] = transcript;
      lastTranscriptionModel = asString(data['model']);
    }
    return result;
  }

  Future<MeetingAnalysis> analyzeTranscript(
    Transcript transcript, {
    MeetingLanguage language = MeetingLanguage.auto,
    ProjectAiContext context = const ProjectAiContext(),
  }) async {
    if (transcript.isEmpty) throw const AiException(AiErrorKind.badRequest, 'The transcript is empty.');
    final data = await _api.post('/ai/analyze', {
      'task': 'transcribe_text',
      'transcriptText': transcript.toPromptText(),
      'language': language.key,
      'projectName': context.name,
      'projectDescription': context.description,
      'leadName': context.leadName,
      'existingOverview': context.overview,
    });
    lastAnalysisModel = asString(data['analysisModel']);
    final raw = data['analysis'];
    final analysis = MeetingAnalysis.fromMap(raw is Map ? Map<String, dynamic>.from(raw) : <String, dynamic>{});
    if (analysis.summary.isEmpty && analysis.keyPoints.isEmpty && analysis.requirements.isEmpty) {
      throw const AiException(AiErrorKind.invalidResponse, 'Gemini returned an empty analysis. Try again.');
    }
    return analysis;
  }

  /// Translates free-text snippets (`id → text`) into [target] for PDF content.
  /// Snippets the server could not translate are returned unchanged. Batches
  /// run in parallel and each is limited to [timeout], so this never hangs.
  Future<Map<String, String>> translateTexts(
    Map<String, String> texts,
    MeetingLanguage target, {
    Duration timeout = const Duration(seconds: 90),
  }) async {
    final entries = texts.entries.where((e) => e.value.trim().isNotEmpty).toList();
    const batchSize = 150;
    Future<Map<String, String>> translateBatch(List<MapEntry<String, String>> chunk) async {
      final data = await _api
          .post('/ai/analyze', {
            'task': 'translate_texts',
            'items': [
              for (final e in chunk) {'id': e.key, 'text': e.value},
            ],
            'targetLanguage': target == MeetingLanguage.auto ? MeetingLanguage.english.key : target.key,
          })
          .timeout(
            timeout,
            onTimeout: () => throw const AiException(
              AiErrorKind.timeout,
              'The translation took too long. Check the connection to the server and try again.',
            ),
          );
      final out = <String, String>{};
      final items = data['items'];
      if (items is List) {
        for (final item in items.whereType<Map>()) {
          final id = asString(item['id']);
          final text = asString(item['text']);
          if (id.isNotEmpty && text.trim().isNotEmpty) out[id] = text;
        }
      }
      return out;
    }

    final results = await Future.wait([
      for (var i = 0; i < entries.length; i += batchSize)
        translateBatch(entries.sublist(i, i + batchSize > entries.length ? entries.length : i + batchSize)),
    ]);
    return {for (final r in results) ...r};
  }

  Future<String> generateProjectOverview({
    required Map<String, dynamic> project,
    required List<AiAnalysisRecord> analyses,
  }) async {
    if (analyses.isEmpty) throw const AiException(AiErrorKind.badRequest, 'Run at least one meeting analysis first.');
    final sorted = [...analyses]..sort((a, b) => (a.createdAt ?? DateTime(2000)).compareTo(b.createdAt ?? DateTime(2000)));
    final payload = [
      for (final item in sorted)
        {
          'date': item.createdAt?.toIso8601String().substring(0, 10) ?? '',
          'title': item.title,
          ...item.analysis.toMap()..remove('title')..remove('sentiment'),
        },
    ];
    final data = await _api.post('/ai/analyze', {'task': 'project_overview', 'project': project, 'analyses': payload});
    final overview = asString(data['overview']).trim();
    if (overview.isEmpty) throw const AiException(AiErrorKind.invalidResponse, 'Gemini returned an empty overview.');
    return overview.length > 20000 ? overview.substring(0, 20000) : overview;
  }
}
