import 'dart:async';
import 'dart:ui';

import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../../../app/theme/app_palette.dart';
import '../../../../core/utils/firestore_utils.dart';
import '../../../../shared/widgets/common.dart';
import '../../data/meeting_repository.dart';

/// Live progress of a long meeting processed in parts: progress bar,
/// completed chunks streaming in word-by-word with a fade-in + blur effect,
/// and a live processing animation below while remaining parts run.
/// Shows nothing for short meetings (no chunked job).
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
    final active = job['active'] == true;
    final failed = job['status'] == 'failed';
    final analyzing = job['status'] == 'analyzing';
    final value = total == 0 ? null : ((done + (analyzing ? 0.5 : 0)) / (total + 0.5)).clamp(0.03, 1.0);
    final parts = (_data?['parts'] as List? ?? const []).whereType<Map>().toList();
    final segments = (_data?['segments'] as List? ?? const []).whereType<Map>().toList();
    final keyPoints = (_data?['keyPoints'] as List? ?? const []).whereType<String>().toList();
    final decisions = (_data?['decisions'] as List? ?? const []).whereType<String>().toList();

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
                child: Text(failed ? (job['quota'] == true ? 'AI quota reached' : 'Needs retry') : 'Live',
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
              for (var i = 0; i < keyPoints.length && i < 12; i++)
                Padding(
                  key: ValueKey('kp-$i'),
                  padding: const EdgeInsets.only(bottom: 5),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('• ', style: theme.textTheme.bodySmall),
                      Expanded(
                        child: _AiWordReveal(
                          text: keyPoints[i],
                          style: theme.textTheme.bodySmall,
                          initialDelayMs: (i % 4) * 80,
                        ),
                      ),
                    ],
                  ),
                ),
            ],
            if (decisions.isNotEmpty) ...[
              const SizedBox(height: 14),
              Text('Decisions so far', style: theme.textTheme.labelLarge),
              const SizedBox(height: 6),
              for (var i = 0; i < decisions.length && i < 8; i++)
                Padding(
                  key: ValueKey('dec-$i'),
                  padding: const EdgeInsets.only(bottom: 5),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('• ', style: theme.textTheme.bodySmall),
                      Expanded(
                        child: _AiWordReveal(
                          text: decisions[i],
                          style: theme.textTheme.bodySmall,
                          initialDelayMs: (i % 4) * 80,
                        ),
                      ),
                    ],
                  ),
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
                      key: ValueKey('seg-$i'),
                      padding: const EdgeInsets.only(bottom: 8),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Text('${s['start']}  ',
                                  style: theme.textTheme.labelSmall?.copyWith(color: AppPalette.muted)),
                              Text('${s['speaker']}:',
                                  style: theme.textTheme.bodySmall?.copyWith(fontWeight: FontWeight.w600)),
                            ],
                          ),
                          const SizedBox(height: 2),
                          _AiWordReveal(
                            text: '${s['text'] ?? ''}',
                            style: theme.textTheme.bodySmall,
                            initialDelayMs: (i % 3) * 60,
                          ),
                        ],
                      ),
                    );
                  },
                ),
              ),
            ],
            if (active && !failed) ...[
              const SizedBox(height: 14),
              _ProcessingMoreBanner(analyzing: analyzing),
            ],
          ],
        ),
      ),
    );
  }
}

/// Reveals text word-by-word with a fade-in + blur-to-sharp animation,
/// preserving completed state across polls via stable parent ValueKeys.
class _AiWordReveal extends StatefulWidget {
  const _AiWordReveal({
    required this.text,
    this.style,
    this.initialDelayMs = 0,
  });

  final String text;
  final TextStyle? style;
  final int initialDelayMs;

  @override
  State<_AiWordReveal> createState() => _AiWordRevealState();
}

class _AiWordRevealState extends State<_AiWordReveal> with SingleTickerProviderStateMixin {
  late final AnimationController _controller;
  late final List<String> _words;
  Timer? _delayTimer;

  @override
  void initState() {
    super.initState();
    _words = widget.text.trim().split(RegExp(r'\s+')).where((w) => w.isNotEmpty).toList();
    final totalMs = (420 + (_words.length * 26).clamp(0, 780)).toInt();
    _controller = AnimationController(vsync: this, duration: Duration(milliseconds: totalMs));
    if (widget.initialDelayMs > 0) {
      _delayTimer = Timer(Duration(milliseconds: widget.initialDelayMs), () {
        if (mounted) _controller.forward();
      });
    } else {
      _controller.forward();
    }
  }

  @override
  void dispose() {
    _delayTimer?.cancel();
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    if (_words.isEmpty) return const SizedBox.shrink();
    return AnimatedBuilder(
      animation: _controller,
      builder: (context, _) {
        final progress = _controller.value;
        final count = _words.length;
        return Wrap(
          spacing: 4,
          runSpacing: 2,
          children: [
            for (var i = 0; i < count; i++)
              _buildWord(_words[i], i, count, progress),
          ],
        );
      },
    );
  }

  Widget _buildWord(String word, int index, int count, double progress) {
    final start = count <= 1 ? 0.0 : (index / count) * 0.65;
    final end = (start + 0.35).clamp(0.0, 1.0);
    final raw = end <= start ? 1.0 : ((progress - start) / (end - start)).clamp(0.0, 1.0);
    final t = Curves.easeOutCubic.transform(raw);
    final blur = (1.0 - t) * 5.0;
    final dy = (1.0 - t) * 3.0;

    Widget child = Text(word, style: widget.style);
    if (blur > 0.15) {
      child = ImageFiltered(
        imageFilter: ImageFilter.blur(sigmaX: blur, sigmaY: blur),
        child: child,
      );
    }
    return Opacity(
      opacity: t,
      child: Transform.translate(offset: Offset(0, dy), child: child),
    );
  }
}

/// Animated footer shown below completed chunks while remaining data is still processing.
class _ProcessingMoreBanner extends StatefulWidget {
  const _ProcessingMoreBanner({required this.analyzing});

  final bool analyzing;

  @override
  State<_ProcessingMoreBanner> createState() => _ProcessingMoreBannerState();
}

class _ProcessingMoreBannerState extends State<_ProcessingMoreBanner> with SingleTickerProviderStateMixin {
  late final AnimationController _controller;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(vsync: this, duration: const Duration(milliseconds: 1200))..repeat();
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
      decoration: BoxDecoration(
        color: AppPalette.brand.withValues(alpha: 0.08),
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: AppPalette.brand.withValues(alpha: 0.22)),
      ),
      child: Row(
        children: [
          Icon(Icons.auto_awesome_rounded, size: 18, color: AppPalette.brand),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  widget.analyzing ? 'Generating final report…' : 'Processing other data…',
                  style: theme.textTheme.labelMedium?.copyWith(fontWeight: FontWeight.w600),
                ),
                const SizedBox(height: 2),
                Text(
                  'Please wait while we are processing the remaining data. New sections will appear automatically.',
                  style: theme.textTheme.bodySmall?.copyWith(color: AppPalette.muted),
                ),
              ],
            ),
          ),
          const SizedBox(width: 8),
          AnimatedBuilder(
            animation: _controller,
            builder: (context, _) {
              return Row(
                mainAxisSize: MainAxisSize.min,
                children: List.generate(3, (i) {
                  final phase = (_controller.value - i * 0.18) % 1.0;
                  final wave = phase < 0.5 ? (phase * 2.0) : ((1.0 - phase) * 2.0);
                  final opacity = 0.28 + 0.72 * wave;
                  final dy = -3.0 * wave;
                  return Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 2),
                    child: Transform.translate(
                      offset: Offset(0, dy),
                      child: Opacity(
                        opacity: opacity,
                        child: Container(
                          width: 6,
                          height: 6,
                          decoration: const BoxDecoration(
                            color: AppPalette.brand,
                            shape: BoxShape.circle,
                          ),
                        ),
                      ),
                    ),
                  );
                }),
              );
            },
          ),
        ],
      ),
    );
  }
}
