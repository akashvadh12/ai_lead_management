import 'dart:async';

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
import 'include_transcripts_dialog.dart';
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

  /// How long the editor may take to report ready before the app gives up and says so.
  static const _loadTimeout = Duration(seconds: 90);
  Timer? _loadTimer;

  /// What happened so far (token, page loads, HTTP errors, console errors); shown under "Details" on failure.
  final List<String> _trace = [];

  void _log(String line) {
    final t = DateTime.now();
    String two(int v) => v.toString().padLeft(2, '0');
    _trace.add('${two(t.hour)}:${two(t.minute)}:${two(t.second)} $line');
    if (_trace.length > 40) _trace.removeAt(0);
  }

  /// Shows the error screen with the real [reason] (only the first one while loading, so the cause is not overwritten).
  void _fail(String reason) {
    if (!mounted || _closing) return;
    _loadTimer?.cancel();
    _log('FAILED: $reason');
    if (_error == null) setState(() => _error = reason);
  }

  @override
  void initState() {
    super.initState();
    _start();
  }

  @override
  void dispose() {
    _loadTimer?.cancel();
    super.dispose();
  }

  Future<void> _start() async {
    _loadTimer?.cancel();
    _trace.clear();
    setState(() {
      _error = null;
      _controller = null;
      _ready = false;
    });
    try {
      _log('requesting sign-in token');
      final token = await widget.repository.embedToken();
      _log('sign-in token received; opening ${widget.nextPath.split('?').first}');
      final url = EditorLinks.authUrl(widget.repository.baseUrl, customToken: token, next: widget.nextPath);
      final origin = Uri.parse(widget.repository.baseUrl).origin;
      final c = WebViewController()
        ..setJavaScriptMode(JavaScriptMode.unrestricted)
        ..addJavaScriptChannel('BrieflyEditor', onMessageReceived: (m) => _onEvent(EditorEvent.parse(m.message)))
        ..setNavigationDelegate(NavigationDelegate(
          // Stay on the web app; open anything else in the browser.
          onNavigationRequest: (req) {
            // Only the page itself stays on our origin; frames (e.g. Firebase's sign-in iframe) load normally.
            if (!req.isMainFrame) return NavigationDecision.navigate;
            final uri = Uri.tryParse(req.url);
            if (uri == null || uri.origin == origin || req.url.startsWith('about:') || req.url.startsWith('blob:') || req.url.startsWith('data:')) {
              return NavigationDecision.navigate;
            }
            launchUrl(uri, mode: LaunchMode.externalApplication);
            return NavigationDecision.prevent;
          },
          onPageStarted: (url) => _log('page started: ${_short(url)}'),
          onPageFinished: (url) => _log('page finished: ${_short(url)}'),
          onUrlChange: (change) {
            final url = change.url;
            if (url == null) return;
            if (Uri.tryParse(url)?.path.startsWith('/login') ?? false) {
              _fail('The server sent the editor back to the login page, so the app sign-in was not accepted.');
            }
          },
          onHttpError: (e) => _log('HTTP ${e.response?.statusCode} ${_short(e.request?.uri.toString() ?? '')}'),
          onWebResourceError: (err) {
            _log('load error ${err.errorCode} ${err.description} (main frame: ${err.isForMainFrame})');
            if (err.isForMainFrame == true) _fail('The page could not be loaded: ${err.description}');
          },
        ))
        ..setOnConsoleMessage((m) {
          if (m.level == JavaScriptLogLevel.error) _log('console error: ${m.message}');
        });
      _loadTimer = Timer(_loadTimeout, () => _fail('The editor did not finish loading in ${_loadTimeout.inSeconds} seconds. The server may be slow or unreachable.'));
      // Android WebViews ignore <input type="file"> unless the app picks the file (Insert / Replace image, logo).
      final platform = c.platform;
      if (platform is AndroidWebViewController) {
        await platform.setOnShowFileSelector(_pickFiles);
        // Surface in-page errors (the editor page swallows them into its own error screen).
        await platform.setOnConsoleMessage((m) => debugPrint('[editor-web] ${m.level.name}: ${m.message}'));
      }
      await c.loadRequest(url);
      if (mounted) setState(() => _controller = c);
    } catch (e) {
      _fail('Could not start the editor: $e');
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
        _loadTimer?.cancel();
        _log('editor ready');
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
        _fail('Your sign-in expired. Close this screen and open the editor again.');
      case 'error':
        final message = e.message ?? 'Something went wrong in the editor.';
        _log('editor reported: $message');
        // Before the editor is ready it cannot be used: show the reason with Retry. Afterwards it is a passing notice.
        if (_ready) {
          ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(message)));
        } else {
          _fail(message);
        }
    }
  }

  static String _short(String url) {
    final u = Uri.tryParse(url);
    return u == null ? url : '${u.host}${u.path}';
  }

  Future<void> _export(String docId) async {
    if (_exporting) return;
    setState(() => _exporting = true);
    try {
      var doc = await widget.repository.printable(widget.orgId, docId);
      if (doc.hasTranscript) {
        // Transcripts are never in the PDF unless the person exporting turns them on.
        if (!mounted) return;
        final include = await askIncludeTranscripts(context);
        if (include == null) return;
        if (include) doc = await widget.repository.printable(widget.orgId, docId, includeTranscripts: true);
      }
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
                    const Text('Could not open the PDF editor', textAlign: TextAlign.center, style: TextStyle(fontWeight: FontWeight.w600)),
                    const SizedBox(height: 8),
                    Text('$_error', textAlign: TextAlign.center),
                    const SizedBox(height: 8),
                    ExpansionTile(
                      title: const Text('Details'),
                      dense: true,
                      shape: const Border(),
                      collapsedShape: const Border(),
                      childrenPadding: const EdgeInsets.symmetric(horizontal: 8),
                      children: [
                        SelectableText(_trace.join('\n'), style: const TextStyle(fontSize: 11, fontFamily: 'monospace')),
                        TextButton.icon(
                          onPressed: () {
                            Clipboard.setData(ClipboardData(text: '$_error\n${_trace.join('\n')}'));
                            ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Details copied.')));
                          },
                          icon: const Icon(Icons.copy, size: 16),
                          label: const Text('Copy details'),
                        ),
                      ],
                    ),
                    const SizedBox(height: 8),
                    Row(mainAxisSize: MainAxisSize.min, children: [
                      TextButton(onPressed: () => Navigator.of(context).pop(), child: const Text('Close')),
                      const SizedBox(width: 8),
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
