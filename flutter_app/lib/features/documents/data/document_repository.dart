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

  /// The printable HTML of a saved document. The transcript is left out unless [includeTranscripts] is true.
  Future<PrintableDocument> printable(String orgId, String docId, {bool includeTranscripts = false}) async => PrintableDocument.fromJson(
        await _api.get(
          '/organizations/$orgId/documents/${Uri.encodeComponent(docId)}/printable',
          query: {if (includeTranscripts) 'includeTranscripts': 'true'},
        ),
      );

  String _doc(String orgId, String docId) => '/organizations/$orgId/documents/${Uri.encodeComponent(docId)}';

  /// Share links, approval state and what the current user may do.
  Future<DocumentSharing> sharing(String orgId, String docId) async => DocumentSharing.fromJson(await _api.get('${_doc(orgId, docId)}/share-links'));

  /// Creates a read-only link (null [expiresInDays] = never expires); returns its URL, shown only once.
  Future<String> createShareLink(String orgId, String docId, {int? expiresInDays}) async {
    final data = await _api.post('${_doc(orgId, docId)}/share-links', {'expiresInDays': expiresInDays});
    final url = data['url'];
    if (url is! String || url.isEmpty) throw StateError('The server did not return a link.');
    return url;
  }

  Future<void> revokeShareLink(String orgId, String docId, String linkId) => _api.delete('${_doc(orgId, docId)}/share-links/${Uri.encodeComponent(linkId)}');

  /// Emails the PDF (rendered on the server) as an attachment; returns the recipients it went to.
  Future<List<String>> emailDocument(
    String orgId,
    String docId, {
    required List<String> to,
    required String subject,
    String message = '',
    bool includeShareLink = true,
    int? shareExpiresInDays,
    bool includeTranscripts = false,
  }) async {
    final data = await _api.post('${_doc(orgId, docId)}/email', {
      'to': to,
      'subject': subject,
      'message': message,
      'includeShareLink': includeShareLink,
      'includeTranscripts': includeTranscripts,
      'shareExpiresInDays': shareExpiresInDays,
    });
    return [for (final t in (data['to'] as List?) ?? const []) '$t'];
  }

  /// Approval action: request, approve or reset.
  Future<void> approval(String orgId, String docId, String action) => _api.post('${_doc(orgId, docId)}/approval', {'action': action});

  /// A short-lived Firebase custom token that signs the embedded web editor in as the current user.
  Future<String> embedToken() async {
    final data = await _api.post('/auth/embed-token');
    final token = data['customToken'];
    if (token is! String || token.isEmpty) throw StateError('The server did not return a sign-in token.');
    return token;
  }
}
