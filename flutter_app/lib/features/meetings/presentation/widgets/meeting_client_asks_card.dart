import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../../../app/theme/app_palette.dart';
import '../../../../core/utils/firestore_utils.dart';
import '../../../../shared/widgets/common.dart';
import '../../../ai_analysis/presentation/widgets/ai_ui.dart';
import '../../data/meeting_repository.dart';

/// Position in the recording for "MM:SS" or "HH:MM:SS"; null when there is no usable time.
Duration? parseAskTime(String raw) {
  final parts = raw.split(':').map(int.tryParse).toList();
  if (parts.length < 2 || parts.length > 3 || parts.contains(null)) return null;
  return Duration(seconds: parts.fold(0, (total, p) => total * 60 + p!));
}

/// One card per thing the client asked for, with a combined "What to do next" list on top.
class MeetingClientAsksCard extends StatefulWidget {
  const MeetingClientAsksCard({
    super.key,
    required this.orgId,
    required this.meetingId,
    required this.initial,
    required this.canGenerate,
    this.onPlay,
  });

  final String orgId;
  final String meetingId;

  /// `analysis.clientAsks` as sent by the server.
  final Map<String, dynamic>? initial;
  final bool canGenerate;

  /// Plays the recording from a position; null when there is no audio.
  final ValueChanged<Duration>? onPlay;

  @override
  State<MeetingClientAsksCard> createState() => _MeetingClientAsksCardState();
}

class _MeetingClientAsksCardState extends State<MeetingClientAsksCard> {
  late Map<String, dynamic> _data = widget.initial ?? const {};
  var _busy = false;

  @override
  void didUpdateWidget(covariant MeetingClientAsksCard oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.meetingId != widget.meetingId || oldWidget.initial != widget.initial) {
      _data = widget.initial ?? const {};
    }
  }

  /// A run older than 10 minutes is treated as dead.
  bool get _generating {
    if (_data['status'] != 'generating') return false;
    final started = DateTime.tryParse(_text(_data['startedAt']));
    return started != null && DateTime.now().difference(started) < const Duration(minutes: 10);
  }

  static String _text(Object? v) => (v ?? '').toString();
  static List<String> _strings(Object? v) => v is List ? [for (final x in v) '$x'] : const [];
  static int _rank(Object? priority) => priority == 'high' ? 0 : (priority == 'medium' ? 1 : 2);
  static Color _color(Object? priority) =>
      priority == 'high' ? AppPalette.coral : (priority == 'medium' ? AppPalette.amber : AppPalette.muted);

  Future<void> _generate() async {
    setState(() => _busy = true);
    try {
      final res = await context.read<MeetingRepository>().generateClientAsks(
            orgId: widget.orgId,
            meetingId: widget.meetingId,
          );
      if (!mounted) return;
      final next = res['clientAsks'];
      if (next is Map) setState(() => _data = Map<String, dynamic>.from(next));
      SqlSyncBus.instance.notify('meetings');
      SqlSyncBus.instance.notify('analyses');
    } catch (e) {
      if (mounted) showSnack(context, 'Could not create the cards: $e', isError: true);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final asks = [for (final a in (_data['asks'] as List? ?? const [])) Map<String, dynamic>.from(a as Map)];
    final working = _busy || _generating;
    final missed = _strings(_data['missed']);
    final status = _data['status'];
    final byPriority = [...asks]..sort((a, b) => _rank(a['priority']).compareTo(_rank(b['priority'])));
    final next = [
      for (final a in byPriority)
        for (final task in _strings(a['weShould'])) (task: task, priority: a['priority'], from: _text(a['title'])),
    ];

    return Padding(
      padding: const EdgeInsets.only(top: 12),
      child: SectionCard(
        title: 'What the client asked for${asks.isEmpty ? '' : ' (${asks.length})'}',
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            if (widget.canGenerate)
              OutlinedButton.icon(
                onPressed: working ? null : _generate,
                icon: working
                    ? const SizedBox(width: 14, height: 14, child: CircularProgressIndicator(strokeWidth: 2))
                    : const Icon(Icons.refresh_rounded, size: 16),
                label: Text(asks.isEmpty ? 'Create cards' : 'Refresh cards'),
              ),
            if (working)
              Text('Reading the whole meeting for client asks. This can take a few minutes.',
                  style: theme.textTheme.bodySmall),
            if (!working && status != null && status != 'ready')
              Text(
                _text(_data['error']).isEmpty ? 'The last run did not finish. Try again.' : _text(_data['error']),
                style: theme.textTheme.bodySmall?.copyWith(color: AppPalette.coral),
              ),
            if (missed.isNotEmpty)
              Text('Some of the meeting could not be read (${missed.join(', ')}). Refresh to try again.',
                  style: theme.textTheme.bodySmall),
            if (!working && asks.isEmpty && status == 'ready')
              Text('No client asks were found in this meeting.', style: theme.textTheme.bodySmall),
            if (next.isNotEmpty) ...[
              const SizedBox(height: 12),
              Text('What to do next', style: theme.textTheme.titleSmall),
              for (final n in next)
                ListTile(
                  dense: true,
                  contentPadding: EdgeInsets.zero,
                  leading: Icon(Icons.task_alt, size: 18, color: _color(n.priority)),
                  title: Text(n.task),
                  subtitle: Text('${n.priority} priority · ${n.from}'),
                ),
            ],
            for (final a in asks) _ask(theme, a),
          ],
        ),
      ),
    );
  }

  Widget _ask(ThemeData theme, Map<String, dynamic> a) {
    final quote = _text(a['quote']);
    final time = _text(a['time']);
    final position = parseAskTime(time);
    final confirmed = a['status'] == 'confirmed';

    Widget part(String label, Widget child) => Padding(
          padding: const EdgeInsets.only(top: 8),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(label, style: theme.textTheme.labelMedium),
            child,
          ]),
        );

    return Padding(
      padding: const EdgeInsets.only(top: 16),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        const Divider(),
        Text(_text(a['title']), style: theme.textTheme.titleSmall),
        const SizedBox(height: 4),
        Wrap(spacing: 6, runSpacing: 4, children: [
          if (a['worried'] == true) const StatusChip(label: 'Worried', color: AppPalette.coral),
          StatusChip(
              label: confirmed ? 'Confirmed' : 'Suggested', color: confirmed ? AppPalette.green : AppPalette.amber),
          StatusChip(label: '${_text(a['priority'])} priority', color: _color(a['priority'])),
        ]),
        if (quote.isNotEmpty) ...[
          const SizedBox(height: 8),
          Text('“$quote” ${_text(a['speaker'])}'.trim(),
              style: theme.textTheme.bodyMedium?.copyWith(fontStyle: FontStyle.italic)),
          if (position != null)
            TextButton.icon(
              onPressed: widget.onPlay == null ? null : () => widget.onPlay!(position),
              icon: const Icon(Icons.play_arrow_rounded, size: 16),
              label: Text(time),
            ),
        ],
        if (a['worried'] == true && _text(a['worryNote']).isNotEmpty) part('Concern', Text(_text(a['worryNote']))),
        if (_strings(a['howItShouldWork']).isNotEmpty)
          part('How it should work', BulletList(_strings(a['howItShouldWork']))),
        if (_text(a['look']).isNotEmpty) part('How it should look', Text(_text(a['look']))),
        if (_strings(a['weShould']).isNotEmpty) part('We should', BulletList(_strings(a['weShould']))),
        if (_strings(a['unclear']).isNotEmpty) part('Still unclear', BulletList(_strings(a['unclear']))),
      ]),
    );
  }
}
