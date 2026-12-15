import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../../core/errors/app_exception.dart';
import '../data/document_repository.dart';
import '../domain/saved_document.dart';

/// Share a saved PDF from the app, like the web editor's Share dialog: read-only
/// links (expiry, copy, views, revoke), send by email, and client approval.
Future<void> showShareDocumentSheet(
  BuildContext context, {
  required DocumentRepository repository,
  required String orgId,
  required String docId,
  required String title,
  bool hasTranscript = false,
}) =>
    showModalBottomSheet<void>(
      context: context,
      showDragHandle: true,
      isScrollControlled: true,
      builder: (_) => ShareDocumentSheet(repository: repository, orgId: orgId, docId: docId, title: title, hasTranscript: hasTranscript),
    );

enum _Expiry {
  d7('7 days', 7),
  d14('14 days', 14),
  d30('30 days', 30),
  never('Never', null);

  const _Expiry(this.label, this.days);
  final String label;
  final int? days;
}

class ShareDocumentSheet extends StatefulWidget {
  const ShareDocumentSheet({super.key, required this.repository, required this.orgId, required this.docId, required this.title, this.hasTranscript = false});

  final DocumentRepository repository;
  final String orgId;
  final String docId;
  final String title;

  /// The document has a transcript: offer to attach it to the emailed PDF (read-only links never show it).
  final bool hasTranscript;

  @override
  State<ShareDocumentSheet> createState() => _ShareDocumentSheetState();
}

class _ShareDocumentSheetState extends State<ShareDocumentSheet> {
  DocumentSharing? _state;
  String? _loadError;
  bool _email = false;
  _Expiry _expiry = _Expiry.d14;
  bool _busy = false;
  String? _error;
  String? _notice;
  String? _createdUrl;
  bool _withLink = true;
  bool _withTranscripts = false;
  final _to = TextEditingController();
  late final _subject = TextEditingController(text: widget.title);
  final _message = TextEditingController();

  @override
  void initState() {
    super.initState();
    _refresh();
  }

  @override
  void dispose() {
    _to.dispose();
    _subject.dispose();
    _message.dispose();
    super.dispose();
  }

  Future<void> _refresh() async {
    try {
      final s = await widget.repository.sharing(widget.orgId, widget.docId);
      if (mounted) {
        setState(() {
          _state = s;
          _loadError = null;
        });
      }
    } catch (e) {
      if (mounted) setState(() => _loadError = describeError(e));
    }
  }

  Future<void> _run(Future<void> Function() action) async {
    setState(() {
      _busy = true;
      _error = null;
      _notice = null;
    });
    try {
      await action();
    } catch (e) {
      if (mounted) setState(() => _error = describeError(e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _copy(String url) async {
    await Clipboard.setData(ClipboardData(text: url));
    if (mounted) setState(() => _notice = 'Link copied.');
  }

  Future<void> _createLink() => _run(() async {
        final url = await widget.repository.createShareLink(widget.orgId, widget.docId, expiresInDays: _expiry.days);
        setState(() => _createdUrl = url);
        await _copy(url);
        await _refresh();
      });

  Future<void> _revoke(String linkId) => _run(() async {
        await widget.repository.revokeShareLink(widget.orgId, widget.docId, linkId);
        await _refresh();
      });

  Future<void> _send() async {
    final recipients = _to.text.split(RegExp(r'[\s,;]+')).map((x) => x.trim()).where((x) => x.isNotEmpty).toList();
    if (recipients.isEmpty) return setState(() => _error = 'Add at least one email address.');
    await _run(() async {
      final sent = await widget.repository.emailDocument(
        widget.orgId,
        widget.docId,
        to: recipients,
        subject: _subject.text.trim(),
        message: _message.text,
        includeShareLink: _withLink,
        shareExpiresInDays: _expiry.days,
        includeTranscripts: widget.hasTranscript && _withTranscripts,
      );
      _to.clear();
      setState(() => _notice = 'Sent to ${sent.join(', ')}${_withLink ? ' with a read-only link' : ''}.');
      await _refresh();
    });
  }

  Future<void> _approval(String action) => _run(() async {
        await widget.repository.approval(widget.orgId, widget.docId, action);
        await _refresh();
      });

  String _linkStatus(ShareLinkInfo l) {
    final state = switch (l.status) {
      'revoked' => 'Revoked',
      'expired' => 'Expired',
      _ => l.expiresAt == null ? 'Never expires' : 'Expires ${MaterialLocalizations.of(context).formatShortDate(l.expiresAt!.toLocal())}',
    };
    final views = l.viewCount == 0 ? 'Not viewed yet' : 'Viewed ${l.viewCount} time${l.viewCount == 1 ? '' : 's'}';
    return '$state · $views';
  }

  Widget _approvalBanner(DocumentSharing s, ThemeData theme) {
    final a = s.approval;
    if (!a.required) return const SizedBox.shrink();
    final approved = a.status == 'approved';
    final text = approved
        ? 'Approved for sending to the client.'
        : a.status == 'pending_approval'
            ? 'Approval requested. It must be approved before it can be shared or emailed.'
            : 'This client document must be approved before it can be shared or emailed${a.stale ? ' (it was edited after the last approval)' : ''}.';
    return Card(
      color: approved ? Colors.green.withValues(alpha: 0.10) : Colors.amber.withValues(alpha: 0.14),
      margin: const EdgeInsets.only(bottom: 12),
      child: Padding(
        padding: const EdgeInsets.all(12),
        child: Row(children: [
          Icon(approved ? Icons.verified_outlined : Icons.shield_outlined, size: 20),
          const SizedBox(width: 10),
          Expanded(child: Text(text, style: theme.textTheme.bodySmall)),
          if (!approved && s.canApprove)
            TextButton(onPressed: _busy ? null : () => _approval('approve'), child: const Text('Approve'))
          else if (a.status == 'draft' && s.canRequestApproval)
            TextButton(onPressed: _busy ? null : () => _approval('request'), child: const Text('Request approval')),
        ]),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final s = _state;
    final blocked = s != null && !s.approval.canSend;
    return Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(context).bottom),
      child: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.fromLTRB(20, 0, 20, 20),
          child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            Text('Share PDF', style: theme.textTheme.titleMedium),
            Text(widget.title, style: theme.textTheme.bodySmall, maxLines: 1, overflow: TextOverflow.ellipsis),
            const SizedBox(height: 14),
            if (s == null && _loadError == null) const Center(child: Padding(padding: EdgeInsets.all(16), child: CircularProgressIndicator())),
            if (s == null && _loadError != null) ...[
              Text('Could not load sharing: $_loadError'),
              Align(alignment: Alignment.centerLeft, child: TextButton(onPressed: _refresh, child: const Text('Try again'))),
            ],
            if (s != null && !s.canShare) const Text('Your role cannot share or email documents.'),
            if (s != null && s.canShare) ...[
              _approvalBanner(s, theme),
              SegmentedButton<bool>(
                segments: const [
                  ButtonSegment(value: false, icon: Icon(Icons.link), label: Text('Read-only link')),
                  ButtonSegment(value: true, icon: Icon(Icons.mail_outline), label: Text('Send by email')),
                ],
                selected: {_email},
                onSelectionChanged: (v) => setState(() => _email = v.first),
              ),
              const SizedBox(height: 12),
              DropdownButtonFormField<_Expiry>(
                initialValue: _expiry,
                decoration: const InputDecoration(labelText: 'Link expires in', isDense: true),
                items: [for (final e in _Expiry.values) DropdownMenuItem(value: e, child: Text(e.label))],
                onChanged: (v) => setState(() => _expiry = v ?? _expiry),
              ),
              const SizedBox(height: 12),
              if (!_email) ...[
                FilledButton.icon(
                  onPressed: _busy || blocked ? null : _createLink,
                  icon: const Icon(Icons.add_link),
                  label: const Text('Create link'),
                ),
                if (_createdUrl != null) ...[
                  const SizedBox(height: 10),
                  Card(
                    margin: EdgeInsets.zero,
                    child: ListTile(
                      dense: true,
                      title: SelectableText(_createdUrl!, maxLines: 2),
                      subtitle: const Text('Shown only once: copy it now.'),
                      trailing: IconButton(tooltip: 'Copy link', icon: const Icon(Icons.copy), onPressed: () => _copy(_createdUrl!)),
                    ),
                  ),
                ],
                const SizedBox(height: 12),
                Text('Links', style: theme.textTheme.labelLarge),
                if (s.links.isEmpty) Padding(padding: const EdgeInsets.symmetric(vertical: 8), child: Text('No links yet.', style: theme.textTheme.bodySmall)),
                for (final l in s.links)
                  ListTile(
                    contentPadding: EdgeInsets.zero,
                    dense: true,
                    title: Text('…/share/${l.tokenPrefix}…${l.recipientEmail != null ? ' · ${l.recipientEmail}' : ''}', overflow: TextOverflow.ellipsis),
                    subtitle: Text(_linkStatus(l)),
                    trailing: l.status == 'active'
                        ? TextButton(onPressed: _busy ? null : () => _revoke(l.id), style: TextButton.styleFrom(foregroundColor: theme.colorScheme.error), child: const Text('Revoke'))
                        : null,
                  ),
              ] else ...[
                if (!s.emailConfigured)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 8),
                    child: Text('Email is not set up on the server yet.', style: theme.textTheme.bodySmall?.copyWith(color: theme.colorScheme.error)),
                  ),
                TextField(controller: _to, keyboardType: TextInputType.emailAddress, decoration: const InputDecoration(labelText: 'To', hintText: 'client@example.com, another@example.com')),
                const SizedBox(height: 10),
                TextField(controller: _subject, decoration: const InputDecoration(labelText: 'Subject'), onChanged: (_) => setState(() {})),
                const SizedBox(height: 10),
                TextField(controller: _message, minLines: 3, maxLines: 6, decoration: const InputDecoration(labelText: 'Message (optional)', alignLabelWithHint: true)),
                CheckboxListTile(
                  contentPadding: EdgeInsets.zero,
                  value: _withLink,
                  onChanged: (v) => setState(() => _withLink = v ?? true),
                  title: const Text('Also include a read-only link'),
                  controlAffinity: ListTileControlAffinity.leading,
                ),
                if (widget.hasTranscript)
                  CheckboxListTile(
                    key: const ValueKey('email-include-transcripts'),
                    contentPadding: EdgeInsets.zero,
                    value: _withTranscripts,
                    onChanged: (v) => setState(() => _withTranscripts = v ?? false),
                    title: const Text('Include transcripts in the PDF'),
                    controlAffinity: ListTileControlAffinity.leading,
                  ),
                FilledButton.icon(
                  onPressed: _busy || blocked || !s.emailConfigured || _subject.text.trim().isEmpty ? null : _send,
                  icon: const Icon(Icons.send_outlined),
                  label: const Text('Send PDF'),
                ),
                const SizedBox(height: 6),
                Text('The PDF is made on the server and attached to the email.', style: theme.textTheme.bodySmall),
              ],
            ],
            if (_busy) const Padding(padding: EdgeInsets.only(top: 12), child: LinearProgressIndicator()),
            if (_error != null) Padding(padding: const EdgeInsets.only(top: 10), child: Text(_error!, style: TextStyle(color: theme.colorScheme.error))),
            if (_notice != null) Padding(padding: const EdgeInsets.only(top: 10), child: Text(_notice!, style: TextStyle(color: theme.colorScheme.primary))),
          ]),
        ),
      ),
    );
  }
}
