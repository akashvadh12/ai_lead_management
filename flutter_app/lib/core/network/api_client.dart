import 'dart:convert';
import 'dart:typed_data';

import 'package:http/http.dart' as http;
import 'package:http_parser/http_parser.dart';

import '../errors/app_exception.dart';

typedef IdTokenProvider = Future<String?> Function({bool forceRefresh});

class ApiResponse<T> {
  const ApiResponse({required this.data, this.nextCursor, this.total, this.requestId});

  final T data;
  final String? nextCursor;
  final int? total;
  final String? requestId;
}

/// Typed HTTP client for `/api/v1/*` with Firebase ID Token Bearer auth,
/// single-retry token refresh on HTTP 401, and structured error mapping.
class ApiClient {
  ApiClient({
    required String baseUrl,
    required IdTokenProvider tokenProvider,
    http.Client? httpClient,
  })  : _baseUrl = baseUrl.replaceFirst(RegExp(r'/$'), ''),
        _tokenProvider = tokenProvider,
        _http = httpClient ?? http.Client();

  String get baseUrl => _baseUrl;

  final String _baseUrl;
  final IdTokenProvider _tokenProvider;
  final http.Client _http;

  Uri _buildUri(String path, [Map<String, String>? query]) {
    final normalized = path.startsWith('/api/')
        ? path
        : '/api/v1${path.startsWith('/') ? path : '/$path'}';
    final uri = Uri.parse('$_baseUrl$normalized');
    if (query == null || query.isEmpty) return uri;
    return uri.replace(queryParameters: {...uri.queryParameters, ...query});
  }

  Future<Map<String, dynamic>> get(String path, {Map<String, String>? query}) async =>
      (await _request('GET', path, query: query)).data;

  Future<ApiResponse<Map<String, dynamic>>> getPaged(
    String path, {
    Map<String, String>? query,
  }) =>
      _request('GET', path, query: query);

  Future<Map<String, dynamic>> post(String path, [Map<String, dynamic>? body]) async =>
      (await _request('POST', path, body: body)).data;

  Future<Map<String, dynamic>> postMultipart(
    String path, {
    required String fileField,
    required String fileName,
    required String mimeType,
    required Uint8List bytes,
    Map<String, String> fields = const {},
    bool retriedAuth = false,
  }) async {
    final token = await _tokenProvider(forceRefresh: retriedAuth);
    final req = http.MultipartRequest('POST', _buildUri(path))
      ..headers['Accept'] = 'application/json'
      ..fields.addAll(fields)
      ..files.add(http.MultipartFile.fromBytes(fileField, bytes, filename: fileName, contentType: MediaType.parse(mimeType)));
    if (token != null && token.isNotEmpty) req.headers['Authorization'] = 'Bearer $token';

    final streamed = await _http.send(req);
    final res = await http.Response.fromStream(streamed);
    if (res.statusCode == 401 && !retriedAuth) {
      return postMultipart(
        path,
        fileField: fileField,
        fileName: fileName,
        mimeType: mimeType,
        bytes: bytes,
        fields: fields,
        retriedAuth: true,
      );
    }

    Map<String, dynamic> decoded = {};
    if (res.body.isNotEmpty) {
      try {
        final raw = jsonDecode(res.body);
        if (raw is Map<String, dynamic>) decoded = raw;
      } catch (_) {}
    }
    if (res.statusCode < 200 || res.statusCode >= 300 || decoded['ok'] == false) {
      final err = decoded['error'];
      final message = err is Map && err['message'] is String ? err['message'] as String : 'Request failed (${res.statusCode})';
      final code = err is Map && err['code'] is String ? err['code'] as String : null;
      throw AppException(message, statusCode: res.statusCode, code: code);
    }
    return decoded['data'] is Map<String, dynamic> ? decoded['data'] as Map<String, dynamic> : <String, dynamic>{};
  }

  Future<Map<String, dynamic>> patch(String path, [Map<String, dynamic>? body]) async =>
      (await _request('PATCH', path, body: body)).data;

  Future<Map<String, dynamic>> put(String path, [Map<String, dynamic>? body]) async =>
      (await _request('PUT', path, body: body)).data;

  Future<Map<String, dynamic>> delete(String path) async =>
      (await _request('DELETE', path)).data;

  Future<void> uploadBytesToSignedUrl({
    required String url,
    required String method,
    required String contentType,
    required Uint8List bytes,
  }) async {
    final request = http.Request(method.toUpperCase(), Uri.parse(url))
      ..headers['Content-Type'] = contentType
      ..bodyBytes = bytes;
    final streamed = await _http.send(request);
    if (streamed.statusCode < 200 || streamed.statusCode >= 300) {
      throw AppException('Storage upload failed (${streamed.statusCode})', statusCode: streamed.statusCode);
    }
  }

  Future<Uint8List> downloadBytesFromUrl(String url) async {
    final res = await _http.get(Uri.parse(url));
    if (res.statusCode < 200 || res.statusCode >= 300) {
      throw AppException('Media download failed (${res.statusCode})', statusCode: res.statusCode);
    }
    return res.bodyBytes;
  }

  Future<ApiResponse<Map<String, dynamic>>> _request(
    String method,
    String path, {
    Map<String, String>? query,
    Map<String, dynamic>? body,
    bool retriedAuth = false,
  }) async {
    final uri = _buildUri(path, query);
    final token = await _tokenProvider(forceRefresh: retriedAuth);
    final headers = <String, String>{
      'Accept': 'application/json',
      if (token != null && token.isNotEmpty) 'Authorization': 'Bearer $token',
      if (body != null) 'Content-Type': 'application/json',
    };

    final req = http.Request(method, uri)..headers.addAll(headers);
    if (body != null) req.body = jsonEncode(body);

    final streamed = await _http.send(req);
    final res = await http.Response.fromStream(streamed);

    if (res.statusCode == 401 && !retriedAuth) {
      return _request(method, path, query: query, body: body, retriedAuth: true);
    }

    Map<String, dynamic> decoded = {};
    if (res.body.isNotEmpty) {
      try {
        final raw = jsonDecode(res.body);
        if (raw is Map<String, dynamic>) decoded = raw;
      } catch (_) {}
    }

    if (res.statusCode < 200 || res.statusCode >= 300 || decoded['ok'] == false) {
      final err = decoded['error'];
      final message = err is Map && err['message'] is String
          ? err['message'] as String
          : 'Request failed (${res.statusCode})';
      final code = err is Map && err['code'] is String ? err['code'] as String : null;
      throw AppException(message, statusCode: res.statusCode, code: code);
    }

    final data = decoded['data'] is Map<String, dynamic>
        ? decoded['data'] as Map<String, dynamic>
        : <String, dynamic>{};
    final meta = decoded['meta'] is Map ? decoded['meta'] as Map : const {};
    return ApiResponse(
      data: data,
      nextCursor: meta['nextCursor'] as String?,
      total: meta['total'] is int ? meta['total'] as int : null,
      requestId: meta['requestId'] as String?,
    );
  }
}
