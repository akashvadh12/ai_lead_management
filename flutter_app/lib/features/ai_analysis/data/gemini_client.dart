import 'dart:async';
import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;

import '../domain/ai_exception.dart';
import '../domain/ai_settings.dart';

/// Text returned by `generateContent`, with the reason generation stopped.
class GeminiResponse {
  const GeminiResponse({required this.text, this.finishReason, this.modelVersion});
  final String text;
  final String? finishReason;
  final String? modelVersion;
}

/// A file uploaded through the Gemini Files API.
class GeminiFile {
  const GeminiFile({required this.name, required this.uri, required this.mimeType, required this.state});

  factory GeminiFile.fromJson(Map<String, dynamic> json) {
    final f = json['file'] is Map ? Map<String, dynamic>.from(json['file'] as Map) : json;
    return GeminiFile(
      name: f['name']?.toString() ?? '',
      uri: f['uri']?.toString() ?? '',
      mimeType: f['mimeType']?.toString() ?? '',
      state: f['state']?.toString() ?? 'STATE_UNSPECIFIED',
    );
  }

  final String name;
  final String uri;
  final String mimeType;
  final String state;
}

/// Thin REST client for the Gemini API (generativelanguage.googleapis.com).
///
/// The key is sent in the `x-goog-api-key` header, never in the URL, so it
/// does not end up in logs or error messages.
class GeminiClient {
  GeminiClient({
    http.Client? httpClient,
    this.baseUrl = 'https://generativelanguage.googleapis.com',
    this.maxRetries = 3,
    this.retryDelay = const Duration(seconds: 2),
  }) : _http = httpClient ?? http.Client();

  final http.Client _http;
  final String baseUrl;
  final int maxRetries;
  final Duration retryDelay;

  Map<String, String> _headers(String apiKey, {bool json = true}) => {
        'x-goog-api-key': apiKey,
        if (json) 'Content-Type': 'application/json',
      };

  /// Lists models that support `generateContent`, following pagination.
  Future<List<AiModelInfo>> listModels(String apiKey) async {
    final models = <AiModelInfo>[];
    String? pageToken;
    do {
      final uri = Uri.parse('$baseUrl/v1beta/models').replace(queryParameters: {
        'pageSize': '1000',
        'pageToken': ?pageToken,
      });
      final res = await _send(() => _http.get(uri, headers: _headers(apiKey, json: false)), apiKey,
          timeout: const Duration(seconds: 30));
      final body = await decodeObjectAsync(res.body);
      for (final m in (body['models'] as List? ?? const [])) {
        if (m is! Map) continue;
        final methods = (m['supportedGenerationMethods'] as List?)?.map((e) => e.toString()).toList() ?? const [];
        if (!methods.contains('generateContent')) continue;
        final name = m['name']?.toString() ?? '';
        models.add(AiModelInfo(
          id: name.startsWith('models/') ? name.substring(7) : name,
          displayName: m['displayName']?.toString() ?? name,
          description: m['description']?.toString() ?? '',
          inputTokenLimit: (m['inputTokenLimit'] as num?)?.toInt(),
        ));
      }
      pageToken = body['nextPageToken']?.toString();
      if (pageToken != null && pageToken.isEmpty) pageToken = null;
    } while (pageToken != null);
    return models;
  }

  /// Calls `models/{model}:generateContent`.
  ///
  /// [parts] are Gemini content parts, e.g. `{'text': ...}`,
  /// `{'inlineData': {'mimeType': ..., 'data': base64}}` or
  /// `{'fileData': {'mimeType': ..., 'fileUri': ...}}`.
  Future<GeminiResponse> generateContent({
    required String apiKey,
    required String model,
    required List<Map<String, dynamic>> parts,
    String? systemInstruction,
    Map<String, dynamic>? responseSchema,
    String? responseMimeType,
    double? temperature,
    int? maxOutputTokens,
    Duration timeout = const Duration(minutes: 5),
    int? retries,
  }) async {
    final modelId = model.startsWith('models/') ? model.substring(7) : model;
    final uri = Uri.parse('$baseUrl/v1beta/models/${Uri.encodeComponent(modelId)}:generateContent');
    final generationConfig = <String, dynamic>{
      'responseMimeType': ?(responseMimeType ?? (responseSchema != null ? 'application/json' : null)),
      'responseSchema': ?responseSchema,
      'temperature': ?temperature,
      'maxOutputTokens': ?maxOutputTokens,
    };
    final payload = jsonEncode({
      if (systemInstruction != null)
        'systemInstruction': {
          'parts': [
            {'text': systemInstruction},
          ],
        },
      'contents': [
        {'role': 'user', 'parts': parts},
      ],
      if (generationConfig.isNotEmpty) 'generationConfig': generationConfig,
    });
    final res = await _send(
      () => _http.post(uri, headers: _headers(apiKey), body: payload),
      apiKey,
      timeout: timeout,
      retries: retries,
    );
    return parseGenerateContentResponseAsync(res.body);
  }

  /// Uploads [bytes] with the resumable Files API protocol (for audio larger
  /// than the inline request limit). Call [waitUntilActive] before use.
  Future<GeminiFile> uploadFile({
    required String apiKey,
    required Uint8List bytes,
    required String mimeType,
    required String displayName,
  }) async {
    final start = await _send(
      () => _http.post(
        Uri.parse('$baseUrl/upload/v1beta/files'),
        headers: {
          ..._headers(apiKey),
          'X-Goog-Upload-Protocol': 'resumable',
          'X-Goog-Upload-Command': 'start',
          'X-Goog-Upload-Header-Content-Length': '${bytes.length}',
          'X-Goog-Upload-Header-Content-Type': mimeType,
        },
        body: jsonEncode({
          'file': {'displayName': displayName},
        }),
      ),
      apiKey,
      timeout: const Duration(seconds: 60),
    );
    final uploadUrl = start.headers['x-goog-upload-url'];
    if (uploadUrl == null || uploadUrl.isEmpty) {
      throw const AiException(AiErrorKind.invalidResponse, 'The AI provider did not return an upload URL.');
    }
    // The upload URL is a one-time session; do not retry the body upload.
    final res = await _send(
      () => _http.post(
        Uri.parse(uploadUrl),
        headers: {
          'X-Goog-Upload-Offset': '0',
          'X-Goog-Upload-Command': 'upload, finalize',
        },
        body: bytes,
      ),
      apiKey,
      timeout: const Duration(minutes: 10),
      retries: 0,
    );
    return GeminiFile.fromJson(_decodeObject(res.body));
  }

  /// Polls an uploaded file until Gemini has processed it.
  Future<GeminiFile> waitUntilActive(String apiKey, GeminiFile file,
      {Duration interval = const Duration(seconds: 3), Duration timeout = const Duration(minutes: 5)}) async {
    var current = file;
    final deadline = DateTime.now().add(timeout);
    while (current.state != 'ACTIVE') {
      if (current.state == 'FAILED') {
        throw const AiException(AiErrorKind.unsupportedFile, 'The AI provider could not process this audio file.');
      }
      if (DateTime.now().isAfter(deadline)) {
        throw const AiException(AiErrorKind.timeout, 'Processing the uploaded audio took too long. Try again.');
      }
      await Future<void>.delayed(interval);
      final res = await _send(
        () => _http.get(Uri.parse('$baseUrl/v1beta/${current.name}'), headers: _headers(apiKey, json: false)),
        apiKey,
        timeout: const Duration(seconds: 30),
      );
      current = GeminiFile.fromJson(_decodeObject(res.body));
    }
    return current;
  }

  /// Best-effort removal of an uploaded file (files also expire after 48h).
  Future<void> deleteFile(String apiKey, String name) async {
    try {
      await _http
          .delete(Uri.parse('$baseUrl/v1beta/$name'), headers: _headers(apiKey, json: false))
          .timeout(const Duration(seconds: 20));
    } catch (_) {}
  }

  Future<http.Response> _send(
    Future<http.Response> Function() request,
    String apiKey, {
    required Duration timeout,
    int? retries,
  }) async {
    final maxAttempts = (retries ?? maxRetries) + 1;
    for (var attempt = 1;; attempt++) {
      AiException error;
      try {
        final res = await request().timeout(timeout);
        if (res.statusCode >= 200 && res.statusCode < 300) return res;
        error = mapGeminiError(res.statusCode, res.body, apiKey: apiKey);
      } on AiException {
        rethrow;
      } on TimeoutException {
        error = const AiException(AiErrorKind.timeout, 'The AI request timed out. Check your connection and try again.');
      } catch (e) {
        error = AiException(
          AiErrorKind.network,
          'Could not reach the AI service. Check your internet connection and try again.',
          details: _redact(e.toString(), apiKey),
        );
      }
      if (!error.isRetryable || attempt >= maxAttempts) throw error;
      // Exponential backoff: 2s, 4s, 8s by default.
      await Future<void>.delayed(retryDelay * (1 << (attempt - 1)));
    }
  }
}

/// Extracts the generated text from a `generateContent` response body.
GeminiResponse parseGenerateContentResponse(String body) {
  final json = _decodeObject(body);
  final blockReason = (json['promptFeedback'] as Map?)?['blockReason']?.toString();
  final candidates = json['candidates'] as List? ?? const [];
  if (candidates.isEmpty) {
    throw AiException(
      AiErrorKind.blocked,
      blockReason != null
          ? 'The AI provider blocked this request ($blockReason).'
          : 'The AI provider returned no result. Try again or choose another model.',
    );
  }
  final first = Map<String, dynamic>.from(candidates.first as Map);
  final finishReason = first['finishReason']?.toString();
  final parts = ((first['content'] as Map?)?['parts'] as List?) ?? const [];
  final text = [
    for (final p in parts)
      if (p is Map && p['thought'] != true && p['text'] is String) p['text'] as String,
  ].join();
  if (finishReason == 'MAX_TOKENS') {
    throw const AiException(
      AiErrorKind.responseTooLong,
      'The result was longer than the model can return in one response. Try a shorter recording or a model with a larger output limit.',
    );
  }
  if (text.trim().isEmpty) {
    throw AiException(
      finishReason == 'SAFETY' || finishReason == 'RECITATION' || finishReason == 'PROHIBITED_CONTENT'
          ? AiErrorKind.blocked
          : AiErrorKind.invalidResponse,
      finishReason == null || finishReason == 'STOP'
          ? 'The AI provider returned an empty result.'
          : 'The AI provider stopped without a result ($finishReason).',
    );
  }
  return GeminiResponse(text: text, finishReason: finishReason, modelVersion: json['modelVersion']?.toString());
}

/// Extracts a decoded JSON value (object or array) from model output,
/// tolerating ```json fences, surrounding prose, and trailing commas.
Object decodeModelJsonValue(String text) {
  var t = text.trim();
  final fenced = RegExp(r'```(?:[a-zA-Z0-9_-]+)?\s*([\s\S]*?)```').firstMatch(t);
  if (fenced != null) {
    t = fenced.group(1)!.trim();
  }

  Object? tryParse(String candidate) {
    try {
      return jsonDecode(candidate);
    } catch (_) {
      final noTrailingCommas = candidate.replaceAllMapped(RegExp(r',\s*([}\]])'), (m) => m.group(1)!);
      if (noTrailingCommas != candidate) {
        try {
          return jsonDecode(noTrailingCommas);
        } catch (_) {}
      }
      return null;
    }
  }

  var decoded = tryParse(t);
  if (decoded == null) {
    final objStart = t.indexOf('{');
    final objEnd = t.lastIndexOf('}');
    if (objStart >= 0 && objEnd > objStart) {
      decoded = tryParse(t.substring(objStart, objEnd + 1));
    }
  }
  if (decoded == null) {
    final arrStart = t.indexOf('[');
    final arrEnd = t.lastIndexOf(']');
    if (arrStart >= 0 && arrEnd > arrStart) {
      decoded = tryParse(t.substring(arrStart, arrEnd + 1));
    }
  }
  if (decoded is Map || decoded is List) return decoded!;
  throw const AiException(AiErrorKind.invalidResponse, 'The AI response could not be read. Try again or choose another model.');
}

/// Decodes a JSON object from model output, tolerating ```json fences or
/// stray text around the object.
Map<String, dynamic> decodeModelJson(String text) {
  final decoded = decodeModelJsonValue(text);
  if (decoded is Map) return Map<String, dynamic>.from(decoded);
  throw const AiException(AiErrorKind.invalidResponse, 'The AI response could not be read. Try again or choose another model.');
}

/// Maps an HTTP error from the Gemini API to an [AiException].
AiException mapGeminiError(int statusCode, String body, {String apiKey = ''}) {
  String message = '';
  String status = '';
  final reasons = <String>[];
  try {
    final error = (jsonDecode(body) as Map)['error'] as Map;
    message = error['message']?.toString() ?? '';
    status = error['status']?.toString() ?? '';
    for (final d in (error['details'] as List? ?? const [])) {
      if (d is Map && d['reason'] != null) reasons.add(d['reason'].toString());
    }
  } catch (_) {
    message = body.length > 300 ? body.substring(0, 300) : body;
  }
  final details = _redact(message, apiKey);
  final lower = details.toLowerCase();

  if (reasons.contains('API_KEY_INVALID') || lower.contains('api key not valid') || lower.contains('api key expired') ||
      statusCode == 401) {
    return AiException(AiErrorKind.invalidKey, 'The AI API key is invalid or expired. Update it in Settings → AI management.',
        statusCode: statusCode, details: details);
  }
  if (statusCode == 403 || status == 'PERMISSION_DENIED') {
    return AiException(
      AiErrorKind.permissionDenied,
      'This API key is not allowed to use the Gemini API${details.isEmpty ? '' : ': $details'}',
      statusCode: statusCode,
      details: details,
    );
  }
  if (statusCode == 429 || status == 'RESOURCE_EXHAUSTED') {
    return AiException(AiErrorKind.quotaExceeded,
        'AI quota or rate limit reached. Wait a minute and try again, or use another key or model.',
        statusCode: statusCode, details: details);
  }
  if (statusCode == 404 || status == 'NOT_FOUND') {
    return AiException(AiErrorKind.modelNotFound,
        'The selected AI model was not found or is not available for this key. Choose another model in Settings → AI management.',
        statusCode: statusCode, details: details);
  }
  if (statusCode == 413) {
    return AiException(AiErrorKind.fileTooLarge, 'The file is too large for the AI provider.',
        statusCode: statusCode, details: details);
  }
  if (statusCode == 400) {
    if (lower.contains('mime') || lower.contains('unsupported') || lower.contains('audio') || lower.contains('file')) {
      return AiException(AiErrorKind.unsupportedFile, 'The AI provider could not use this file: $details',
          statusCode: statusCode, details: details);
    }
    if (lower.contains('location') && lower.contains('not supported')) {
      return AiException(AiErrorKind.permissionDenied, 'The Gemini API is not available in this region: $details',
          statusCode: statusCode, details: details);
    }
    return AiException(AiErrorKind.badRequest, 'The AI request was rejected: $details',
        statusCode: statusCode, details: details);
  }
  if (statusCode >= 500) {
    return AiException(AiErrorKind.unavailable,
        'The AI service is busy or unavailable right now. Try again in a moment${details.isEmpty ? '' : ' ($details)'}',
        statusCode: statusCode, details: details);
  }
  return AiException(AiErrorKind.unknown, 'AI request failed ($statusCode)${details.isEmpty ? '' : ': $details'}',
      statusCode: statusCode, details: details);
}

const int _isolateJsonThreshold = 16 * 1024;

/// Decodes a JSON object on a background isolate when [body] is large.
Future<Map<String, dynamic>> decodeObjectAsync(String body) =>
    body.length > _isolateJsonThreshold ? compute(_decodeObject, body) : Future.value(_decodeObject(body));

/// Parses `generateContent` responses on a background isolate when large.
Future<GeminiResponse> parseGenerateContentResponseAsync(String body) =>
    body.length > _isolateJsonThreshold
        ? compute(parseGenerateContentResponse, body)
        : Future.value(parseGenerateContentResponse(body));

/// Extracts a decoded JSON value (object or array) on a background isolate when large.
Future<Object> decodeModelJsonValueAsync(String text) =>
    text.length > _isolateJsonThreshold
        ? compute(decodeModelJsonValue, text)
        : Future.value(decodeModelJsonValue(text));

/// Decodes a JSON object from model output on a background isolate when large.
Future<Map<String, dynamic>> decodeModelJsonAsync(String text) =>
    text.length > _isolateJsonThreshold ? compute(decodeModelJson, text) : Future.value(decodeModelJson(text));

Map<String, dynamic> _decodeObject(String body) {
  try {
    final decoded = jsonDecode(body);
    if (decoded is Map) return Map<String, dynamic>.from(decoded);
  } catch (_) {}
  throw const AiException(AiErrorKind.invalidResponse, 'Unexpected response from the AI service.');
}

String _redact(String text, String apiKey) =>
    apiKey.isEmpty ? text : text.replaceAll(apiKey, maskApiKey(apiKey));
