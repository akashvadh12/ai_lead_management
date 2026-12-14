import 'package:file_picker/file_picker.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:url_launcher/url_launcher.dart';
import 'package:webview_flutter/webview_flutter.dart';
import 'package:webview_flutter_android/webview_flutter_android.dart';

import '../../../shared/pdf/pdf_viewer_screen.dart';
import '../data/document_repository.dart';
import '../domain/saved_document.dart';
import 'pdf_from_html.dart';

bool get _inAppWebView => !kIsWeb && (defaultTargetPlatform == TargetPlatform.android || defaultTargetPlatform == TargetPlatform.iOS);

/// The web canvas editor inside the app, signed in with the user's Firebase account.
class DocumentEditorScreen extends StatefulWidget {
  const DocumentEditorScreen({super.key, required this.repository, required this.orgId, required this.nextPath, this.title = 'Edit PDF'});

  final DocumentRepository repository;
  final String orgId;

  /// Editor page to open after sign-in ([EditorLinks.editorPath] or [EditorLinks.openPath]).
  final String nextPath;
  final String title;

  /// Opens the editor: in-app on Android / iOS, in the browser elsewhere (web, desktop).
  static Future<void> open(BuildContext context, {required DocumentRepository repository, required String orgId, required String nextPath}) async {
    if (_inAppWebView) {
      await Navigator.of(context).push(MaterialPageRoute<void>(
        builder: (_) => DocumentEditorScreen(repository: repository, orgId: orgId, nextPath: nextPath),
      ));
      return;
    }
    final messenger = ScaffoldMessenger.of(context);
    try {
      final token = await repository.embedToken();
      final url = EditorLinks.authUrl(repository.baseUrl, customToken: token, next: nextPath);
      if (!await launchUrl(url, mode: LaunchMode.externalApplication, webOnlyWindowName: '_blank')) {
        messenger.showSnackBar(const SnackBar(content: Text('Could not open the PDF editor.')));
      }
    } catch (e) {
      messenger.showSnackBar(SnackBar(content: Text('Could not open the PDF editor: $e')));
    }
  }

  @override
  State<DocumentEditorScreen> createState() => _DocumentEditorScreenState();
}

class _DocumentEditorScreenState extends State<DocumentEditorScreen> {
  WebViewController? _controller;
  String? _error;
  String _saveStatus = 'saved';
  bool _ready = false;
  bool _closing = false;
  bool _exporting = false;

  @override
  void initState() {
    super.initState();
    _start();
  }

  Future<void> _start() async {
    setState(() => _error = null);
    try {
      final token = await widget.repository.embedToken();
      final url = EditorLinks.authUrl(widget.repository.baseUrl, customToken: token, next: widget.nextPath);
      final origin = Uri.parse(widget.repository.baseUrl).origin;
      final c = WebViewController()
        ..setJavaScriptMode(JavaScriptMode.unrestricted)
        ..addJavaScriptChannel('BrieflyEditor', onMessageReceived: (m) => _onEvent(EditorEvent.parse(m.message)))
        ..setNavigationDelegate(NavigationDelegate(
          // Stay on the web app; open anything else in the browser.
          onNavigationRequest: (req) {
            final uri = Uri.tryParse(req.url);
            if (uri == null || uri.origin == origin || req.url.startsWith('about:') || req.url.startsWith('blob:') || req.url.startsWith('data:')) {
              return NavigationDecision.navigate;
            }
            launchUrl(uri, mode: LaunchMode.externalApplication);
            return NavigationDecision.prevent;
          },
          onWebResourceError: (err) {
            if (err.isForMainFrame == true && mounted) setState(() => _error = err.description);
          },
        ));
      // Android WebViews ignore <input type="file"> unless the app picks the file (Insert / Replace image, logo).
      final platform = c.platform;
      if (platform is AndroidWebViewController) await platform.setOnShowFileSelector(_pickFiles);
      await c.loadRequest(url);
      if (mounted) setState(() => _controller = c);
    } catch (e) {
      if (mounted) setState(() => _error = '$e');
    }
  }

  /// Picks files for the editor's file inputs; returns file URIs (empty = cancelled).
  Future<List<String>> _pickFiles(FileSelectorParams params) async {
    try {
      final images = params.acceptTypes.isNotEmpty && params.acceptTypes.every((t) => t.trim().isEmpty || t.trim().startsWith('image/') || t.trim().startsWith('.'));
      final file = await FilePicker.pickFile(type: images ? FileType.image : FileType.any);
      final path = file?.path;
      return path == null ? const [] : [Uri.file(path).toString()];
    } catch (e) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Could not pick the file: $e')));
      return const [];
    }
  }

  void _onEvent(EditorEvent? e) {
    if (e == null || !mounted) return;
    switch (e.type) {
      case 'ready':
        setState(() => _ready = true);
      case 'save':
        setState(() => _saveStatus = e.saveStatus ?? _saveStatus);
      case 'close':
        _closing = true;
        Navigator.of(context).maybePop();
      case 'export':
        final docId = e.docId;
        if (docId != null) _export(docId);
      case 'share':
        final url = e.url;
        if (url != null && url.isNotEmpty) {
          Clipboard.setData(ClipboardData(text: url));
          ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Share link copied.')));
        }
      case 'auth-required':
        setState(() => _error = 'Your sign-in expired.');
      case 'error':
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.message ?? 'Something went wrong in the editor.')));
    }
  }

  Future<void> _export(String docId) async {
    if (_exporting) return;
    setState(() => _exporting = true);
    try {
      final doc = await widget.repository.printable(widget.orgId, docId);
      final bytes = await pdfFromPrintable(doc);
      if (mounted) await PdfViewerScreen.open(context, bytes: bytes, fileName: doc.fileName, title: doc.title);
    } catch (e) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Could not make the PDF: $e')));
    } finally {
      if (mounted) setState(() => _exporting = false);
    }
  }

  /// Back: let the editor save, then it posts `close`.
  Future<void> _requestClose() async {
    final c = _controller;
    if (c == null || !_ready) {
      _closing = true;
      Navigator.of(context).pop();
      return;
    }
    try {
      await c.runJavaScript('window.brieflyEditorBridge ? window.brieflyEditorBridge.requestClose() : BrieflyEditor.postMessage(JSON.stringify({source:"briefly-pdf-editor",version:1,type:"close",revision:null}))');
    } catch (_) {
      _closing = true;
      if (mounted) Navigator.of(context).pop();
    }
  }

  @override
  Widget build(BuildContext context) {
    final saving = _saveStatus == 'saving' || _saveStatus == 'dirty';
    return PopScope(
      canPop: _closing || _error != null,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) _requestClose();
      },
      child: Scaffold(
        body: SafeArea(
          child: Stack(children: [
            if (_controller != null && _error == null) WebViewWidget(controller: _controller!),
            if (_error != null)
              Center(
                child: Padding(
                  padding: const EdgeInsets.all(24),
                  child: Column(mainAxisSize: MainAxisSize.min, children: [
                    const Icon(Icons.cloud_off_outlined, size: 32),
                    const SizedBox(height: 12),
                    Text('Could not open the PDF editor.\n$_error', textAlign: TextAlign.center),
                    const SizedBox(height: 12),
                    Row(mainAxisSize: MainAxisSize.min, children: [
                      TextButton(onPressed: () => Navigator.of(context).pop(), child: const Text('Close')),
                      FilledButton(onPressed: _start, child: const Text('Try again')),
                    ]),
                  ]),
                ),
              ),
            if (_error == null && !_ready) const LinearProgressIndicator(minHeight: 2),
            if (_exporting || (saving && _closing)) const Positioned(left: 0, right: 0, bottom: 0, child: LinearProgressIndicator(minHeight: 3)),
          ]),
        ),
      ),
    );
  }
}
