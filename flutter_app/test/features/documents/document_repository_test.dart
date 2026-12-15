import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:resiliencesoft_briefly_ai/core/network/api_client.dart';
import 'package:resiliencesoft_briefly_ai/features/documents/data/document_repository.dart';
import 'package:resiliencesoft_briefly_ai/features/documents/domain/saved_document.dart';

http.Response _ok(Object data) => http.Response(jsonEncode({'ok': true, 'data': data}), 200, headers: {'content-type': 'application/json'});

void main() {
  late List<http.Request> requests;
  DocumentRepository repo(http.Response Function(http.Request) handler) {
    requests = [];
    return DocumentRepository(ApiClient(
      baseUrl: 'https://app.example.com/',
      tokenProvider: ({forceRefresh = false}) async => 'id-token',
      httpClient: MockClient((req) async {
        requests.add(req);
        return handler(req);
      }),
    ));
  }

  test('find queries the saved document for a source and version', () async {
    final r = repo((_) => _ok({
          'items': [
            {'id': 'doc1', 'title': 'Kickoff', 'audience': 'team', 'language': 'hi', 'revision': 4, 'updatedAt': '2026-12-11T10:00:00.000Z'},
          ],
          'store': 'memory',
        }));
    final doc = await r.find('org1', const DocumentScope.meeting('m1'), DocAudience.team, DocLanguage.hi);
    expect(doc?.id, 'doc1');
    expect(doc?.revision, 4);
    final uri = requests.single.url;
    expect(uri.path, '/api/v1/organizations/org1/documents');
    expect(uri.queryParameters, {'scopeKind': 'meeting', 'scopeId': 'm1', 'audience': 'team', 'language': 'hi'});
    expect(requests.single.headers['Authorization'], 'Bearer id-token');
  });

  test('find returns null when no document was saved yet', () async {
    final r = repo((_) => _ok({'items': <Object>[], 'store': 'memory'}));
    expect(await r.find('org1', const DocumentScope.project('p1'), DocAudience.client, DocLanguage.en), isNull);
  });

  test('printable and embed token', () async {
    final r = repo((req) => req.url.path.endsWith('/printable')
        ? _ok({'id': 'doc1', 'html': '<html></html>', 'fileName': 'Kickoff.pdf', 'title': 'Kickoff', 'pageCount': 2, 'revision': 3})
        : _ok({'customToken': 'custom-123', 'expiresInSec': 3600}));
    final p = await r.printable('org1', 'doc1');
    expect(p.fileName, 'Kickoff.pdf');
    expect(p.pageCount, 2);
    expect(requests.last.url.path, '/api/v1/organizations/org1/documents/doc1/printable');
    expect(await r.embedToken(), 'custom-123');
    expect(requests.last.method, 'POST');
    expect(requests.last.url.path, '/api/v1/auth/embed-token');
  });

  test('printable leaves the transcript out unless asked, and reports whether the document has one', () async {
    final r = repo((_) => _ok({'id': 'doc1', 'html': '<html></html>', 'fileName': 'Kickoff.pdf', 'title': 'Kickoff', 'pageCount': 2, 'revision': 3, 'hasTranscript': true, 'includesTranscripts': false}));
    final off = await r.printable('org1', 'doc1');
    expect(requests.last.url.queryParameters, isEmpty, reason: 'no includeTranscripts flag by default');
    expect(off.hasTranscript, isTrue);
    expect(off.includesTranscripts, isFalse);
    await r.printable('org1', 'doc1', includeTranscripts: false);
    expect(requests.last.url.queryParameters, isEmpty);
    await r.printable('org1', 'doc1', includeTranscripts: true);
    expect(requests.last.url.queryParameters, {'includeTranscripts': 'true'});
    // An older server that does not know the flag reports nothing: treated as no transcript.
    final old = repo((_) => _ok({'id': 'doc1', 'html': '<html></html>'}));
    expect((await old.printable('org1', 'doc1')).hasTranscript, isFalse);
  });

  test('emailing a PDF asks for no transcript unless includeTranscripts is set', () async {
    final r = repo((_) => _ok({'to': ['a@example.com']}));
    await r.emailDocument('org1', 'doc1', to: ['a@example.com'], subject: 'PDF');
    expect(jsonDecode(requests.last.body)['includeTranscripts'], false);
    await r.emailDocument('org1', 'doc1', to: ['a@example.com'], subject: 'PDF', includeTranscripts: true);
    expect(jsonDecode(requests.last.body)['includeTranscripts'], true);
  });

  test('editor links: open / editor paths and a fragment-only token', () {
    final open = EditorLinks.openPath(orgId: 'org 1', scope: const DocumentScope.plan('pl1', projectId: 'p1'), audience: DocAudience.client, language: DocLanguage.hi);
    final u = Uri.parse(open);
    expect(u.path, '/embed/documents/open');
    expect(u.queryParameters, {'org': 'org 1', 'scope': 'plan', 'id': 'pl1', 'audience': 'client', 'language': 'hi', 'projectId': 'p1'});
    expect(Uri.parse(EditorLinks.openPath(orgId: 'o', scope: const DocumentScope.meeting('m1', projectId: 'p1'), audience: DocAudience.team, language: DocLanguage.en)).queryParameters.containsKey('projectId'), isFalse);
    expect(EditorLinks.editorPath('o1', 'd/1'), '/embed/documents/d%2F1?org=o1');
    final auth = EditorLinks.authUrl('https://app.example.com/', customToken: 'a+b/c=', next: open);
    expect(auth.path, '/embed/auth');
    expect(auth.query, isEmpty);
    final frag = Uri.splitQueryString(auth.fragment);
    expect(frag['token'], 'a+b/c=');
    expect(frag['next'], open);
  });

  test('editor events: only well-formed bridge messages are accepted', () {
    final e = EditorEvent.parse(jsonEncode({'source': 'briefly-pdf-editor', 'version': 1, 'type': 'save', 'status': 'saved', 'revision': 7}));
    expect(e?.type, 'save');
    expect(e?.saveStatus, 'saved');
    expect(e?.revision, 7);
    expect(EditorEvent.parse(jsonEncode({'source': 'other', 'type': 'close'})), isNull);
    expect(EditorEvent.parse('not json'), isNull);
    expect(EditorEvent.parse(jsonEncode({'source': 'briefly-pdf-editor', 'type': 'export', 'docId': 'd1'}))?.docId, 'd1');
  });
}
