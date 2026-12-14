import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../../../app/theme/app_palette.dart';
import '../../../../core/utils/firestore_utils.dart';
import '../../../../shared/widgets/ai_stage_stepper.dart';
import '../../../../shared/widgets/common.dart';
import '../../data/meeting_repository.dart';

/// Displays AI-discovered Gaps, Improvement Suggestions, and Client Follow-Up
/// Questions with inline answer/remarks editing, Copy Questions, Share Client
/// Q&A Link, and PDF inclusion toggles.
class MeetingGapsQaCard extends StatefulWidget {
  const MeetingGapsQaCard({
    super.key,
    required this.orgId,
    required this.meetingId,
    required this.meetingTitle,
    required this.initialInsights,
  });

  final String orgId;
  final String meetingId;
  final String meetingTitle;
  final Map<String, dynamic>? initialInsights;

  @override
  State<MeetingGapsQaCard> createState() => _MeetingGapsQaCardState();
}

class _MeetingGapsQaCardState extends State<MeetingGapsQaCard> {
  late List<Map<String, dynamic>> _gaps;
  late List<Map<String, dynamic>> _improvements;
  late List<Map<String, dynamic>> _questions;
  late Map<String, bool> _pdfOptions;
  late TextEditingController _extraRemarksCtrl;
  final TextEditingController _newQuestionCtrl = TextEditingController();

  int _tab = 0; // 0 = Q&A, 1 = Gaps, 2 = Improvements
  bool _dirty = false;
  bool _saving = false;
  bool _generating = false;
  bool _sharing = false;

  @override
  void initState() {
    super.initState();
    _extraRemarksCtrl = TextEditingController();
    _hydrate(widget.initialInsights);
  }

  @override
  void didUpdateWidget(covariant MeetingGapsQaCard oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.meetingId != widget.meetingId ||
        (!_dirty && oldWidget.initialInsights != widget.initialInsights)) {
      _hydrate(widget.initialInsights);
    }
  }

  @override
  void dispose() {
    _extraRemarksCtrl.dispose();
    _newQuestionCtrl.dispose();
    super.dispose();
  }

  void _hydrate(Map<String, dynamic>? raw) {
    final m = raw ?? const <String, dynamic>{};
    _gaps = (m['gaps'] as List? ?? const [])
        .whereType<Map>()
        .map((e) => Map<String, dynamic>.from(e))
        .toList();
    _improvements = (m['improvements'] as List? ?? const [])
        .whereType<Map>()
        .map((e) => Map<String, dynamic>.from(e))
        .toList();
    _questions = (m['followUpQuestions'] as List? ?? const [])
        .whereType<Map>()
        .map((e) => Map<String, dynamic>.from(e))
        .toList();
    final pdf = m['pdfOptions'] is Map ? Map<String, dynamic>.from(m['pdfOptions'] as Map) : const {};
    _pdfOptions = {
      'includeGaps': pdf['includeGaps'] != false,
      'includeImprovements': pdf['includeImprovements'] != false,
      'includeUnansweredQuestions': pdf['includeUnansweredQuestions'] != false,
      'includeAnsweredQa': pdf['includeAnsweredQa'] != false,
    };
    _extraRemarksCtrl.text = (m['clientExtraRemarks'] ?? '').toString();
    _dirty = false;
  }

  Future<void> _generate() async {
    setState(() => _generating = true);
    try {
      final res = await context.read<MeetingRepository>().generateInsights(
            orgId: widget.orgId,
            meetingId: widget.meetingId,
          );
      final next = res['insights'] is Map ? Map<String, dynamic>.from(res['insights'] as Map) : null;
      if (mounted) {
        setState(() => _hydrate(next));
        SqlSyncBus.instance.notify('meetings');
        SqlSyncBus.instance.notify('analyses');
        showSnack(context, 'Gaps, improvements & client questions updated');
      }
    } catch (e) {
      if (mounted) showSnack(context, 'AI generation failed: $e', isError: true);
    } finally {
      if (mounted) setState(() => _generating = false);
    }
  }

  Future<void> _save() async {
    setState(() => _saving = true);
    try {
      final res = await context.read<MeetingRepository>().updateInsights(
            orgId: widget.orgId,
            meetingId: widget.meetingId,
            payload: {
              'gaps': _gaps,
              'improvements': _improvements,
              'followUpQuestions': _questions,
              'clientExtraRemarks': _extraRemarksCtrl.text.trim(),
              'pdfOptions': _pdfOptions,
            },
          );
      final next = res['insights'] is Map ? Map<String, dynamic>.from(res['insights'] as Map) : null;
      if (mounted) {
        setState(() => _hydrate(next));
        SqlSyncBus.instance.notify('meetings');
        SqlSyncBus.instance.notify('analyses');
        showSnack(context, 'Saved to meeting & PDF');
      }
    } catch (e) {
      if (mounted) showSnack(context, 'Save failed: $e', isError: true);
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  Future<void> _copyQuestions() async {
    final open = _questions.where((q) => (q['answer'] ?? '').toString().trim().isEmpty).toList();
    final list = open.isNotEmpty ? open : _questions;
    if (list.isEmpty) return;
    final lines = [
      'Hi! Following up on "${widget.meetingTitle}", could you please clarify a few quick questions?',
      '',
      for (int i = 0; i < list.length; i++) '${i + 1}. ${list[i]['question']}',
    ].join('\n');
    await Clipboard.setData(ClipboardData(text: lines));
    if (mounted) showSnack(context, 'Questions copied to clipboard');
  }

  Future<void> _shareQaLink() async {
    setState(() => _sharing = true);
    try {
      final repo = context.read<MeetingRepository>();
      final res = await repo.createQaLink(
            orgId: widget.orgId,
            meetingId: widget.meetingId,
          );
      final path = (res['path'] ?? '').toString();
      final fullUrl = '${repo.webOrigin}$path';
      await Clipboard.setData(ClipboardData(text: fullUrl));
      if (mounted) showSnack(context, 'Client Q&A link copied: $fullUrl');
    } catch (e) {
      if (mounted) showSnack(context, 'Could not create share link: $e', isError: true);
    } finally {
      if (mounted) setState(() => _sharing = false);
    }
  }

  void _addCustomQuestion() {
    final q = _newQuestionCtrl.text.trim();
    if (q.isEmpty) return;
    setState(() {
      _questions.add({
        'id': 'qa_${DateTime.now().millisecondsSinceEpoch}',
        'question': q,
        'category': 'Scope',
        'answer': '',
        'remarks': '',
        'includeInPdf': true,
      });
      _newQuestionCtrl.clear();
      _dirty = true;
    });
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final hasContent = _gaps.isNotEmpty ||
        _improvements.isNotEmpty ||
        _questions.isNotEmpty ||
        _extraRemarksCtrl.text.trim().isNotEmpty;

    return Padding(
      padding: const EdgeInsets.only(top: 12),
      child: SectionCard(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Icon(Icons.auto_awesome_rounded, size: 18, color: theme.colorScheme.primary),
                const SizedBox(width: 6),
                Expanded(
                  child: Text('Gaps, Improvements & Client Q&A', style: theme.textTheme.titleSmall),
                ),
                if (_dirty)
                  FilledButton.tonalIcon(
                    onPressed: _saving ? null : _save,
                    icon: _saving
                        ? const SizedBox(
                            width: 14, height: 14, child: CircularProgressIndicator(strokeWidth: 2))
                        : const Icon(Icons.save_rounded, size: 16),
                    label: const Text('Save'),
                  ),
              ],
            ),
            const SizedBox(height: 10),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                OutlinedButton.icon(
                  onPressed: _generating ? null : _generate,
                  icon: _generating
                      ? const SizedBox(
                          width: 14, height: 14, child: CircularProgressIndicator(strokeWidth: 2))
                      : const Icon(Icons.refresh_rounded, size: 16),
                  label: Text(hasContent ? 'Refresh AI' : 'Find Gaps & Ideas'),
                ),
                if (_questions.isNotEmpty) ...[
                  OutlinedButton.icon(
                    onPressed: _copyQuestions,
                    icon: const Icon(Icons.copy_rounded, size: 16),
                    label: const Text('Copy Questions'),
                  ),
                  OutlinedButton.icon(
                    onPressed: _sharing ? null : _shareQaLink,
                    icon: _sharing
                        ? const SizedBox(
                            width: 14, height: 14, child: CircularProgressIndicator(strokeWidth: 2))
                        : const Icon(Icons.link_rounded, size: 16),
                    label: const Text('Share Client Q&A Link'),
                  ),
                ],
              ],
            ),
            if (_generating) ...[
              const SizedBox(height: 10),
              AiStageStepper(stage: {
                'active': true,
                'headline': 'Scanning transcript for gaps & improvements',
                'detail': 'Drafting client follow-up questions',
                'nextUp': 'Save to meeting & PDF',
                'stages': [
                  {'id': 'read', 'label': 'Read', 'status': 'done'},
                  {'id': 'discover_gaps', 'label': 'Gaps & Ideas', 'status': 'running'},
                  {'id': 'save', 'label': 'Save', 'status': 'pending'},
                ],
              }),
            ],
            if (!hasContent) ...[
              const SizedBox(height: 12),
              Text(
                'Tap "Find Gaps & Ideas" to scan the transcript for missing details, improvement suggestions, and client follow-up questions.',
                style: theme.textTheme.bodySmall,
              ),
            ] else ...[
              const SizedBox(height: 12),
              Wrap(
                spacing: 6,
                runSpacing: 6,
                children: [
                  _pdfChip('Client Q&A & Remarks', 'includeAnsweredQa'),
                  _pdfChip('Open Questions', 'includeUnansweredQuestions'),
                  _pdfChip('Improvements', 'includeImprovements'),
                  _pdfChip('Gaps (Team PDF)', 'includeGaps'),
                ],
              ),
              const SizedBox(height: 12),
              SegmentedButton<int>(
                segments: [
                  ButtonSegment(value: 0, label: Text('Q&A (${_questions.length})')),
                  ButtonSegment(value: 1, label: Text('Gaps (${_gaps.length})')),
                  ButtonSegment(value: 2, label: Text('Ideas (${_improvements.length})')),
                ],
                selected: {_tab},
                onSelectionChanged: (s) => setState(() => _tab = s.first),
              ),
              const SizedBox(height: 12),
              if (_tab == 0) _buildQaTab(theme),
              if (_tab == 1) _buildGapsTab(theme),
              if (_tab == 2) _buildImprovementsTab(theme),
            ],
          ],
        ),
      ),
    );
  }

  Widget _pdfChip(String label, String key) {
    final selected = _pdfOptions[key] ?? true;
    return FilterChip(
      label: Text('PDF: $label', style: const TextStyle(fontSize: 11)),
      selected: selected,
      onSelected: (v) => setState(() {
        _pdfOptions[key] = v;
        _dirty = true;
      }),
      visualDensity: VisualDensity.compact,
    );
  }

  Widget _buildQaTab(ThemeData theme) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        for (int i = 0; i < _questions.length; i++) ...[
          Container(
            margin: const EdgeInsets.only(bottom: 10),
            padding: const EdgeInsets.all(10),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(10),
              border: Border.all(color: theme.dividerColor.withValues(alpha: 0.6)),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  '${i + 1}. ${_questions[i]['question'] ?? ''}',
                  style: theme.textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w600),
                ),
                if ((_questions[i]['reason'] ?? '').toString().isNotEmpty) ...[
                  const SizedBox(height: 4),
                  Text(_questions[i]['reason'].toString(), style: theme.textTheme.bodySmall),
                ],
                const SizedBox(height: 8),
                TextFormField(
                  key: ValueKey('ans_${_questions[i]['id']}'),
                  initialValue: (_questions[i]['answer'] ?? '').toString(),
                  decoration: const InputDecoration(
                    labelText: "Client's Answer",
                    isDense: true,
                    border: OutlineInputBorder(),
                  ),
                  maxLines: 2,
                  onChanged: (v) {
                    _questions[i]['answer'] = v;
                    if (!_dirty) setState(() => _dirty = true);
                  },
                ),
                const SizedBox(height: 8),
                TextFormField(
                  key: ValueKey('rem_${_questions[i]['id']}'),
                  initialValue: (_questions[i]['remarks'] ?? '').toString(),
                  decoration: const InputDecoration(
                    labelText: 'Extra Remarks for PDF',
                    isDense: true,
                    border: OutlineInputBorder(),
                  ),
                  onChanged: (v) {
                    _questions[i]['remarks'] = v;
                    if (!_dirty) setState(() => _dirty = true);
                  },
                ),
              ],
            ),
          ),
        ],
        Row(
          children: [
            Expanded(
              child: TextField(
                controller: _newQuestionCtrl,
                decoration: const InputDecoration(
                  hintText: 'Add a follow-up question...',
                  isDense: true,
                  border: OutlineInputBorder(),
                ),
                onSubmitted: (_) => _addCustomQuestion(),
              ),
            ),
            const SizedBox(width: 8),
            IconButton.filledTonal(
              onPressed: _addCustomQuestion,
              icon: const Icon(Icons.add_rounded),
            ),
          ],
        ),
        const SizedBox(height: 12),
        TextField(
          controller: _extraRemarksCtrl,
          maxLines: 2,
          decoration: const InputDecoration(
            labelText: 'Client Extra Remarks / Improvements (for PDF)',
            border: OutlineInputBorder(),
          ),
          onChanged: (_) {
            if (!_dirty) setState(() => _dirty = true);
          },
        ),
      ],
    );
  }

  Widget _buildGapsTab(ThemeData theme) {
    return Column(
      children: [
        for (final g in _gaps)
          ListTile(
            dense: true,
            contentPadding: EdgeInsets.zero,
            leading: Icon(
              Icons.warning_amber_rounded,
              size: 18,
              color: g['severity'] == 'high' ? AppPalette.coral : AppPalette.gold,
            ),
            title: Text((g['title'] ?? '').toString(),
                style: theme.textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w600)),
            subtitle: (g['detail'] ?? '').toString().isNotEmpty
                ? Text(g['detail'].toString(), style: theme.textTheme.bodySmall)
                : null,
          ),
      ],
    );
  }

  Widget _buildImprovementsTab(ThemeData theme) {
    return Column(
      children: [
        for (final imp in _improvements)
          ListTile(
            dense: true,
            contentPadding: EdgeInsets.zero,
            leading: const Icon(Icons.lightbulb_outline_rounded, size: 18, color: AppPalette.green),
            title: Text((imp['title'] ?? '').toString(),
                style: theme.textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w600)),
            subtitle: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                if ((imp['detail'] ?? '').toString().isNotEmpty)
                  Text(imp['detail'].toString(), style: theme.textTheme.bodySmall),
                if ((imp['impact'] ?? '').toString().isNotEmpty)
                  Text('Impact: ${imp['impact']}',
                      style: theme.textTheme.labelSmall?.copyWith(color: AppPalette.green)),
              ],
            ),
          ),
      ],
    );
  }
}
