import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../../../app/theme/app_palette.dart';
import '../../../../core/utils/firestore_utils.dart';
import '../../../../shared/widgets/common.dart';
import '../../data/meeting_repository.dart';

/// Live progress of a long meeting processed in parts: progress bar,
/// transcript growing part by part, early key points and a retry for
/// failed parts. Shows nothing for short meetings (no chunked job).
class LongMeetingProgressCard extends StatefulWidget {
  const LongMeetingProgressCard({
    super.key,
    required this.orgId,
    required this.meetingId,
    required this.status,
    this.onActiveChanged,
  });

  final String orgId;
  final String meetingId;
  final String status;
  final ValueChanged<bool>? onActiveChanged;

  @override
  State<LongMeetingProgressCard> createState() => _LongMeetingProgressCardState();
}

class _LongMeetingProgressCardState extends State<LongMeetingProgressCard> {
  Map<String, dynamic>? _data;
  Timer? _timer;
  bool _retrying = false;
  bool _wasActive = false;

  Map<String, dynamic>? get _job => _data?['job'] is Map ? Map<String, dynamic>.from(_data!['job'] as Map) : null;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void didUpdateWidget(covariant LongMeetingProgressCard old) {
    super.didUpdateWidget(old);
    if (old.status != widget.status) _load();
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  Future<void> _load() async {
    _timer?.cancel();
    try {
      final data = await context.read<MeetingRepository>().getProgress(orgId: widget.orgId, meetingId: widget.meetingId);
      if (!mounted) return;
      setState(() => _data = data);
      final active = _job?['active'] == true;
      widget.onActiveChanged?.call(active);
      if (active) {
        _wasActive = true;
        _timer = Timer(const Duration(seconds: 3), _load);
      } else if (_wasActive) {
        _wasActive = false;
        SqlSyncBus.instance.notify('meetings');
        SqlSyncBus.instance.notify('analyses');
      }
    } catch (_) {
      if (mounted && _job?['active'] == true) _timer = Timer(const Duration(seconds: 5), _load);
    }
  }

  Future<void> _retry() async {
    setState(() => _retrying = true);
    try {
      await context.read<MeetingRepository>().retryProgress(orgId: widget.orgId, meetingId: widget.meetingId);
      SqlSyncBus.instance.notify('meetings');
      await _load();
    } catch (e) {
      if (mounted) showSnack(context, 'Retry failed: $e', isError: true);
    } finally {
      if (mounted) setState(() => _retrying = false);
    }
  }

  static String _mmss(num sec) {
    final s = sec.round();
    final h = s ~/ 3600, m = (s % 3600) ~/ 60, r = s % 60;
    String p(int n) => n.toString().padLeft(2, '0');
    return h > 0 ? '$h:${p(m)}:${p(r)}' : '$m:${p(r)}';
  }

  @override
  Widget build(BuildContext context) {
    final job = _job;
    if (job == null || job['status'] == 'completed') return const SizedBox.shrink();
    final theme = Theme.of(context);
    final total = (job['total'] as num?)?.toInt() ?? 0;
    final done = (job['done'] as num?)?.toInt() ?? 0;
    final failed = job['status'] == 'failed';
    final analyzing = job['status'] == 'analyzing';
    final value = total == 0 ? null : ((done + (analyzing ? 0.5 : 0)) / (total + 0.5)).clamp(0.03, 1.0);
    final parts = (_data?['parts'] as List? ?? const []).whereType<Map>().toList();
    final segments = (_data?['segments'] as List? ?? const []).whereType<Map>().toList();
    final keyPoints = (_data?['keyPoints'] as List? ?? const []).whereType<String>().toList();

    return Padding(
      padding: const EdgeInsets.only(bottom: 16),
      child: SectionCard(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(children: [
              Expanded(
                child: Text('Long meeting · ${_mmss(job['durationSec'] as num? ?? 0)} · $total parts',
                    style: theme.textTheme.titleSmall),
              ),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                decoration: BoxDecoration(
                  color: (failed ? AppPalette.coral : AppPalette.gold).withValues(alpha: 0.15),
                  borderRadius: BorderRadius.circular(6),
                ),
                child: Text(failed ? (job['quota'] == true ? 'AI quota reached' : 'Needs retry') : 'Draft',
                    style: theme.textTheme.labelSmall?.copyWith(color: failed ? AppPalette.coral : AppPalette.gold)),
              ),
            ]),
            const SizedBox(height: 12),
            ClipRRect(
              borderRadius: const BorderRadius.all(Radius.circular(4)),
              child: LinearProgressIndicator(
                value: value?.toDouble(),
                color: failed ? AppPalette.coral : AppPalette.brand,
              ),
            ),
            const SizedBox(height: 6),
            Text('${job['label'] ?? ''} · $done/$total parts transcribed', style: theme.textTheme.bodySmall),
            const SizedBox(height: 10),
            Wrap(spacing: 6, runSpacing: 6, children: [
              for (final p in parts)
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                  decoration: BoxDecoration(
                    color: switch (p['status']) {
                      'done' => AppPalette.green.withValues(alpha: 0.14),
                      'failed' => AppPalette.coral.withValues(alpha: 0.14),
                      'running' => AppPalette.sky.withValues(alpha: 0.14),
                      _ => AppPalette.muted.withValues(alpha: 0.14),
                    },
                    borderRadius: BorderRadius.circular(6),
                  ),
                  child: Text('Part ${(p['index'] as num).toInt() + 1} · ${_mmss(p['startSec'] as num? ?? 0)}',
                      style: theme.textTheme.labelSmall),
                ),
            ]),
            if (failed) ...[
              const SizedBox(height: 12),
              Text('${job['error'] ?? ''}', style: theme.textTheme.bodySmall?.copyWith(color: AppPalette.coral)),
              const SizedBox(height: 8),
              AppButton.primary(
                onPressed: _retrying ? null : _retry,
                icon: Icons.refresh_rounded,
                label: _retrying
                    ? 'Retrying…'
                    : ((job['failed'] as num? ?? 0) > 0 ? 'Retry failed parts' : 'Retry final step'),
              ),
            ],
            if (keyPoints.isNotEmpty) ...[
              const SizedBox(height: 14),
              Text('Key points so far', style: theme.textTheme.labelLarge),
              const SizedBox(height: 6),
              for (final k in keyPoints.take(10))
                Padding(
                  padding: const EdgeInsets.only(bottom: 4),
                  child: Text('• $k', style: theme.textTheme.bodySmall),
                ),
            ],
            if (segments.isNotEmpty) ...[
              const SizedBox(height: 14),
              Text('Transcript so far (${segments.length} lines)', style: theme.textTheme.labelLarge),
              const SizedBox(height: 6),
              ConstrainedBox(
                constraints: const BoxConstraints(maxHeight: 320),
                child: ListView.builder(
                  shrinkWrap: true,
                  itemCount: segments.length,
                  itemBuilder: (_, i) {
                    final s = segments[i];
                    return Padding(
                      padding: const EdgeInsets.only(bottom: 6),
                      child: Text.rich(TextSpan(children: [
                        TextSpan(text: '${s['start']}  ', style: theme.textTheme.labelSmall?.copyWith(color: AppPalette.muted)),
                        TextSpan(text: '${s['speaker']}: ', style: const TextStyle(fontWeight: FontWeight.w600)),
                        TextSpan(text: '${s['text']}'),
                      ]), style: theme.textTheme.bodySmall),
                    );
                  },
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}
