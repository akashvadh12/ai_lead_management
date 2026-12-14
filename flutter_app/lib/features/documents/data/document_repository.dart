import '../../../core/network/api_client.dart';
import '../domain/saved_document.dart';

/// Saved, editable PDF documents (the web editor's documents API).
class DocumentRepository {
  DocumentRepository(this._api);

  final ApiClient _api;

  String get baseUrl => _api.baseUrl;

  /// The saved document for a source and version, or null when none was made yet.
  Future<DocumentSummary?> find(String orgId, DocumentScope scope, DocAudience audience, DocLanguage language) async {
    final data = await _api.get(
      '/organizations/$orgId/documents',
      query: {'scopeKind': scope.kind, 'scopeId': scope.id, 'audience': audience.name, 'language': language.name},
    );
    final items = (data['items'] as List?) ?? const [];
    if (items.isEmpty) return null;
    return DocumentSummary.fromJson(Map<String, dynamic>.from(items.first as Map));
  }

  Future<PrintableDocument> printable(String orgId, String docId) async =>
      PrintableDocument.fromJson(await _api.get('/organizations/$orgId/documents/${Uri.encodeComponent(docId)}/printable'));

  /// A short-lived Firebase custom token that signs the embedded web editor in as the current user.
  Future<String> embedToken() async {
    final data = await _api.post('/auth/embed-token');
    final token = data['customToken'];
    if (token is! String || token.isEmpty) throw StateError('The server did not return a sign-in token.');
    return token;
  }
}
