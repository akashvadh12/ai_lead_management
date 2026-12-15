import 'dart:convert';

/// Who a PDF is for: the client (polished, no internal notes) or the team.
enum DocAudience {
  client('Client'),
  team('Team member');

  const DocAudience(this.label);
  final String label;
}

/// Language of the PDF.
enum DocLanguage {
  en('English'),
  hi('हिन्दी (Hindi)');

  const DocLanguage(this.label);
  final String label;
}

/// What a PDF is made from: a meeting, a project or a plan (plans also need their project).
class DocumentScope {
  const DocumentScope.meeting(this.id, {this.projectId}) : kind = 'meeting';
  const DocumentScope.project(this.id)
      : kind = 'project',
        projectId = id;
  const DocumentScope.plan(this.id, {required String this.projectId}) : kind = 'plan';

  final String kind;
  final String id;
  final String? projectId;
}

/// A saved, editable PDF document (summary returned by the documents API).
class DocumentSummary {
  const DocumentSummary({
    required this.id,
    required this.title,
    required this.audience,
    required this.language,
    required this.revision,
    this.updatedAt,
  });

  factory DocumentSummary.fromJson(Map<String, dynamic> j) => DocumentSummary(
        id: j['id'] as String,
        title: (j['title'] as String?) ?? 'PDF',
        audience: (j['audience'] as String?) ?? 'client',
        language: (j['language'] as String?) ?? 'en',
        revision: (j['revision'] as num?)?.toInt() ?? 0,
        updatedAt: DateTime.tryParse((j['updatedAt'] as String?) ?? ''),
      );

  final String id;
  final String title;
  final String audience;
  final String language;
  final int revision;
  final DateTime? updatedAt;
}

/// Self-contained, print-exact HTML of a saved document (fonts and images inlined) for the quick viewer.
class PrintableDocument {
  const PrintableDocument({
    required this.id,
    required this.html,
    required this.fileName,
    required this.title,
    required this.pageCount,
    required this.revision,
    this.hasTranscript = false,
    this.includesTranscripts = false,
  });

  factory PrintableDocument.fromJson(Map<String, dynamic> j) => PrintableDocument(
        id: (j['id'] as String?) ?? '',
        html: j['html'] as String,
        fileName: (j['fileName'] as String?) ?? 'document.pdf',
        title: (j['title'] as String?) ?? 'PDF',
        pageCount: (j['pageCount'] as num?)?.toInt() ?? 1,
        revision: (j['revision'] as num?)?.toInt() ?? 0,
        hasTranscript: j['hasTranscript'] == true,
        includesTranscripts: j['includesTranscripts'] == true,
      );

  final String id;
  final String html;
  final String fileName;
  final String title;
  final int pageCount;
  final int revision;

  /// The document has a transcript. It is only in [html] when [includesTranscripts] (asked for at export).
  final bool hasTranscript;
  final bool includesTranscripts;
}

/// URLs of the web editor's embedded pages (the web app shares the API origin).
class EditorLinks {
  const EditorLinks._();

  static String editorPath(String orgId, String docId) =>
      '/embed/documents/${Uri.encodeComponent(docId)}?org=${Uri.encodeQueryComponent(orgId)}';

  /// Opens the saved document for this version, building it from the AI notes the first time.
  static String openPath({required String orgId, required DocumentScope scope, required DocAudience audience, required DocLanguage language}) {
    final q = <String, String>{'org': orgId, 'scope': scope.kind, 'id': scope.id, 'audience': audience.name, 'language': language.name};
    if (scope.kind == 'plan' && scope.projectId != null) q['projectId'] = scope.projectId!;
    return Uri(path: '/embed/documents/open', queryParameters: q).toString();
  }

  /// Sign-in handoff: the custom token travels in the fragment, which is never sent to the server.
  static Uri authUrl(String baseUrl, {required String customToken, required String next}) {
    final base = baseUrl.replaceFirst(RegExp(r'/$'), '');
    final fragment = Uri(queryParameters: {'token': customToken, 'next': next}).query;
    return Uri.parse('$base/embed/auth#$fragment');
  }
}

/// A message from the embedded editor (`window.BrieflyEditor.postMessage(json)`).
class EditorEvent {
  const EditorEvent(this.type, this.data);

  final String type;
  final Map<String, dynamic> data;

  static const source = 'briefly-pdf-editor';

  /// Null for anything that is not a well-formed editor message.
  static EditorEvent? parse(String raw) {
    try {
      final decoded = jsonDecode(raw);
      if (decoded is! Map<String, dynamic> || decoded['source'] != source || decoded['type'] is! String) return null;
      return EditorEvent(decoded['type'] as String, decoded);
    } catch (_) {
      return null;
    }
  }

  String? get saveStatus => data['status'] as String?;
  int? get revision => (data['revision'] as num?)?.toInt();
  String? get docId => data['docId'] as String?;
  String? get message => data['message'] as String?;
  String? get url => data['url'] as String?;
  String? get title => data['title'] as String?;
}

/// Client approval of a document (client versions may need approval before sharing).
class DocumentApproval {
  const DocumentApproval({required this.required, required this.status, required this.stale, required this.canSend});

  factory DocumentApproval.fromJson(Map<String, dynamic> j) => DocumentApproval(
        required: j['required'] == true,
        status: (j['status'] as String?) ?? 'not_required',
        stale: j['stale'] == true,
        canSend: j['canSend'] != false,
      );

  final bool required;

  /// not_required, draft, pending_approval or approved.
  final String status;

  /// Edited after the last approval.
  final bool stale;
  final bool canSend;
}

/// A read-only share link (the full URL is only returned once, when it is created).
class ShareLinkInfo {
  const ShareLinkInfo({required this.id, required this.tokenPrefix, required this.status, required this.viewCount, this.recipientEmail, this.expiresAt, this.lastViewedAt});

  factory ShareLinkInfo.fromJson(Map<String, dynamic> j) => ShareLinkInfo(
        id: j['id'] as String,
        tokenPrefix: (j['tokenPrefix'] as String?) ?? '',
        status: (j['status'] as String?) ?? 'active',
        viewCount: (j['viewCount'] as num?)?.toInt() ?? 0,
        recipientEmail: j['recipientEmail'] as String?,
        expiresAt: DateTime.tryParse((j['expiresAt'] as String?) ?? ''),
        lastViewedAt: DateTime.tryParse((j['lastViewedAt'] as String?) ?? ''),
      );

  final String id;
  final String tokenPrefix;

  /// active, expired or revoked.
  final String status;
  final int viewCount;
  final String? recipientEmail;
  final DateTime? expiresAt;
  final DateTime? lastViewedAt;
}

/// Sharing and approval state of a saved document (same API as the web Share dialog).
class DocumentSharing {
  const DocumentSharing({
    required this.approval,
    required this.links,
    required this.canShare,
    required this.canApprove,
    required this.canRequestApproval,
    required this.emailConfigured,
  });

  factory DocumentSharing.fromJson(Map<String, dynamic> j) => DocumentSharing(
        approval: DocumentApproval.fromJson(Map<String, dynamic>.from((j['approval'] as Map?) ?? const {})),
        links: [for (final l in (j['links'] as List?) ?? const []) ShareLinkInfo.fromJson(Map<String, dynamic>.from(l as Map))],
        canShare: j['canShare'] == true,
        canApprove: j['canApprove'] == true,
        canRequestApproval: j['canRequestApproval'] == true,
        emailConfigured: j['emailConfigured'] == true,
      );

  final DocumentApproval approval;
  final List<ShareLinkInfo> links;
  final bool canShare;
  final bool canApprove;
  final bool canRequestApproval;
  final bool emailConfigured;
}
