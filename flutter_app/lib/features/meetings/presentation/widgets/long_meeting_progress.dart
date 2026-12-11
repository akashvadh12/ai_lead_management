import 'dart:async';
import 'dart:ui';

import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../../../app/theme/app_palette.dart';
import '../../../../core/utils/firestore_utils.dart';
import '../../../../shared/widgets/ai_stage_stepper.dart';
import '../../../../shared/widgets/common.dart';
import '../../data/meeting_repository.dart';

/// Live progress of a long meeting processed in parts: progress bar,
/// completed chunks streaming in sequentially with an optical fade-in + blur
/// focus reveal, and a sleek shimmer processing bar below while remaining parts run.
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
  Timer? _ticker;
  bool _retrying = false;
  bool _wasActive = false;

  Map<String, dynamic>? get _job => _data?['job'] is Map ? Map<String, dynamic>.from(_data!['job'] as Map) : null;
  Map<String, dynamic>? get _aiStage => _data?['aiStage'] is Map ? Map<String, dynamic>.from(_data!['aiStage'] as Map) : null;

  @override
  void initState() {
    super.initState();
    _load();
    // Re-draws the "retrying in m:ss" countdowns of queued parts once a second.
    _ticker = Timer.periodic(const Duration(seconds: 1), (_) {
      final queued = ((_job?['queued'] as num?) ?? 0) > 0;
      if (mounted && queued) setState(() {});
    });
  }

  @override
  void didUpdateWidget(covariant LongMeetingProgressCard old) {
    super.didUpdateWidget(old);
    if (old.status != widget.status) _load();
  }

  @override
  void dispose() {
    _timer?.cancel();
    _ticker?.cancel();
    super.dispose();
  }

  Future<void> _load() async {
    _timer?.cancel();
    try {
      final data = await context.read<MeetingRepository>().getProgress(orgId: widget.orgId, meetingId: widget.meetingId);
      if (!mounted) return;
      setState(() => _data = data);
      final active = _job?['active'] == true || _aiStage?['active'] == true;
      widget.onActiveChanged?.call(active);
      if (active) {
        _wasActive = true;
        _timer = Timer(const Duration(seconds: 2), _load);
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

  static String _countdown(Object? iso) {
    final at = iso is String ? DateTime.tryParse(iso) : null;
    if (at == null) return 'soon';
    final s = at.difference(DateTime.now()).inSeconds.clamp(0, 86400);
    return '${s ~/ 60}:${(s % 60).toString().padLeft(2, '0')}';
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
    final aiStage = _aiStage;
    if (job == null || job['status'] == 'completed') {
      if (aiStage == null || aiStage['active'] != true) return const SizedBox.shrink();
      return Padding(
        padding: const EdgeInsets.only(bottom: 16),
        child: AiStageStepper(stage: aiStage),
      );
    }
    final theme = Theme.of(context);
    final total = (job['total'] as num?)?.toInt() ?? 0;
    final done = (job['done'] as num?)?.toInt() ?? 0;
    final active = job['active'] == true;
    final failed = job['status'] == 'failed';
    final queued = active && ((job['queued'] as num?) ?? 0) > 0;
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
                child: Text(failed ? (job['quota'] == true ? 'AI quota reached' : 'Needs retry') : (queued ? 'Queued · AI limit' : 'Live'),
                    style: theme.textTheme.labelSmall?.copyWith(color: failed ? AppPalette.coral : AppPalette.gold)),
              ),
            ]),
            const SizedBox(height: 12),
            ClipRRect(
              borderRadius: const BorderRadius.all(Radius.circular(4)),
              child: LinearProgressIndicator(
                value: value?.toDouble(),
                color: failed ? AppPalette.coral : (queued ? AppPalette.gold : AppPalette.brand),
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
                      'queued' => AppPalette.gold.withValues(alpha: 0.2),
                      'running' => AppPalette.sky.withValues(alpha: 0.14),
                      _ => AppPalette.muted.withValues(alpha: 0.14),
                    },
                    borderRadius: BorderRadius.circular(6),
                  ),
                  child: Text(
                      'Part ${(p['index'] as num).toInt() + 1} · ${_mmss(p['startSec'] as num? ?? 0)}'
                      '${p['status'] == 'queued' ? ' · Queued · retrying in ${_countdown(p['nextAttemptAt'])}' : ''}',
                      style: theme.textTheme.labelSmall),
                ),
            ]),
            if (queued) ...[
              const SizedBox(height: 12),
              Container(
                width: double.infinity,
                padding: const EdgeInsets.all(10),
                decoration: BoxDecoration(
                  color: AppPalette.gold.withValues(alpha: 0.12),
                  borderRadius: BorderRadius.circular(8),
                ),
                child: Text('AI limit reached — parts are queued and will continue automatically',
                    style: theme.textTheme.bodySmall?.copyWith(color: AppPalette.gold)),
              ),
              const SizedBox(height: 8),
              AppButton.primary(
                onPressed: _retrying ? null : _retry,
                icon: Icons.refresh_rounded,
                label: _retrying ? 'Retrying…' : 'Retry now',
              ),
            ],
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
              const SizedBox(height: 16),
              Text('Key points so far', style: theme.textTheme.labelLarge),
              const SizedBox(height: 6),
              for (var i = 0; i < keyPoints.length && i < 12; i++)
                Padding(
                  key: ValueKey('kp-$i'),
                  padding: const EdgeInsets.only(bottom: 6),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('• ', style: theme.textTheme.bodySmall),
                      Expanded(
                        child: _AiStreamReveal(
                          text: keyPoints[i],
                          style: theme.textTheme.bodySmall,
                          initialDelayMs: (i * 180).clamp(0, 1200),
                        ),
                      ),
                    ],
                  ),
                ),
            ],
            if (decisions.isNotEmpty) ...[
              const SizedBox(height: 16),
              Text('Decisions so far', style: theme.textTheme.labelLarge),
              const SizedBox(height: 6),
              for (var i = 0; i < decisions.length && i < 8; i++)
                Padding(
                  key: ValueKey('dec-$i'),
                  padding: const EdgeInsets.only(bottom: 6),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('• ', style: theme.textTheme.bodySmall),
                      Expanded(
                        child: _AiStreamReveal(
                          text: decisions[i],
                          style: theme.textTheme.bodySmall,
                          initialDelayMs: (i * 180).clamp(0, 1000),
                        ),
                      ),
                    ],
                  ),
                ),
            ],
            if (segments.isNotEmpty) ...[
              const SizedBox(height: 16),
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
                      padding: const EdgeInsets.only(bottom: 10),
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
                          _AiStreamReveal(
                            text: '${s['text'] ?? ''}',
                            style: theme.textTheme.bodySmall,
                            initialDelayMs: ((i % 5) * 150).clamp(0, 750),
                          ),
                        ],
                      ),
                    );
                  },
                ),
              ),
            ],
            if (active && !failed) ...[
              const SizedBox(height: 16),
              _ProcessingMoreBanner(analyzing: analyzing, done: done, total: total),
            ],
          ],
        ),
      ),
    );
  }
}

/// Smooth 60fps AI stream reveal: combines a single bounded optical blur-to-sharp
/// focus pass on the container with progressive word-by-word opacity streaming.
/// Avoids per-word saveLayers for silky mobile performance and respects Reduce Motion.
class _AiStreamReveal extends StatefulWidget {
  const _AiStreamReveal({
    required this.text,
    this.style,
    this.initialDelayMs = 0,
  });

  final String text;
  final TextStyle? style;
  final int initialDelayMs;

  @override
  State<_AiStreamReveal> createState() => _AiStreamRevealState();
}

class _AiStreamRevealState extends State<_AiStreamReveal> with SingleTickerProviderStateMixin {
  late final AnimationController _controller;
  late final List<String> _words;
  Timer? _delayTimer;

  @override
  void initState() {
    super.initState();
    _words = widget.text.trim().split(RegExp(r'\s+')).where((w) => w.isNotEmpty).toList();
    final totalMs = (480 + (_words.length * 24).clamp(0, 760)).toInt();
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
    if (MediaQuery.disableAnimationsOf(context)) {
      return Text(widget.text, style: widget.style);
    }

    return AnimatedBuilder(
      animation: _controller,
      builder: (context, _) {
        final p = _controller.value;
        // Single bounded optical blur on the whole line as it comes into focus (0 -> 0.45)
        final focusT = Curves.easeOutExpo.transform((p / 0.48).clamp(0.0, 1.0));
        final blur = (1.0 - focusT) * 5.5;
        final dy = (1.0 - focusT) * 4.0;
        final count = _words.length;

        Widget content = Text.rich(
          TextSpan(
            style: widget.style,
            children: [
              for (var i = 0; i < count; i++)
                _wordSpan(_words[i], i, count, p),
            ],
          ),
        );

        if (blur > 0.15) {
          content = ImageFiltered(
            imageFilter: ImageFilter.blur(sigmaX: blur, sigmaY: blur),
            child: content,
          );
        }

        return Transform.translate(
          offset: Offset(0, dy),
          child: Opacity(opacity: focusT.clamp(0.0, 1.0), child: content),
        );
      },
    );
  }

  InlineSpan _wordSpan(String word, int index, int count, double progress) {
    final start = count <= 1 ? 0.0 : (index / count) * 0.62;
    final end = (start + 0.38).clamp(0.0, 1.0);
    final raw = end <= start ? 1.0 : ((progress - start) / (end - start)).clamp(0.0, 1.0);
    final alpha = Curves.easeOutCubic.transform(raw);
    final baseColor = widget.style?.color ?? DefaultTextStyle.of(context).style.color ?? Colors.black;
    return TextSpan(
      text: index == 0 ? word : ' $word',
      style: TextStyle(color: baseColor.withValues(alpha: baseColor.a * alpha)),
    );
  }
}

/// Sleek shimmer banner shown below completed chunks while remaining data processes.
class _ProcessingMoreBanner extends StatefulWidget {
  const _ProcessingMoreBanner({
    required this.analyzing,
    required this.done,
    required this.total,
  });

  final bool analyzing;
  final int done;
  final int total;

  @override
  State<_ProcessingMoreBanner> createState() => _ProcessingMoreBannerState();
}

class _ProcessingMoreBannerState extends State<_ProcessingMoreBanner> with SingleTickerProviderStateMixin {
  late final AnimationController _controller;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(vsync: this, duration: const Duration(milliseconds: 1800))..repeat();
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final reduceMotion = MediaQuery.disableAnimationsOf(context);
    return ClipRRect(
      borderRadius: BorderRadius.circular(10),
      child: Container(
        decoration: BoxDecoration(
          color: theme.colorScheme.surfaceContainerHighest.withValues(alpha: 0.45),
          borderRadius: BorderRadius.circular(10),
          border: Border.all(color: theme.dividerColor.withValues(alpha: 0.6)),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            // Thin sweeping shimmer track
            SizedBox(
              height: 2,
              child: reduceMotion
                  ? Container(color: AppPalette.brand.withValues(alpha: 0.5))
                  : AnimatedBuilder(
                      animation: _controller,
                      builder: (context, _) {
                        return FractionallySizedBox(
                          alignment: Alignment(-1.5 + _controller.value * 3.0, 0),
                          widthFactor: 0.45,
                          child: Container(
                            decoration: BoxDecoration(
                              gradient: LinearGradient(
                                colors: [
                                  AppPalette.brand.withValues(alpha: 0),
                                  AppPalette.brand,
                                  AppPalette.brand.withValues(alpha: 0),
                                ],
                              ),
                            ),
                          ),
                        );
                      },
                    ),
            ),
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
              child: Row(
                children: [
                  AnimatedBuilder(
                    animation: _controller,
                    builder: (context, _) {
                      final pulse = reduceMotion
                          ? 0.85
                          : 0.45 + 0.55 * (0.5 - (0.5 - _controller.value).abs()) * 2;
                      return Container(
                        width: 9,
                        height: 9,
                        decoration: BoxDecoration(
                          color: AppPalette.brand.withValues(alpha: pulse),
                          shape: BoxShape.circle,
                        ),
                      );
                    },
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          widget.analyzing
                              ? 'Synthesizing final report…'
                              : 'Processing other data (${widget.done}/${widget.total} parts ready)…',
                          style: theme.textTheme.labelMedium?.copyWith(fontWeight: FontWeight.w600),
                        ),
                        const SizedBox(height: 2),
                        Text(
                          'Please wait while we process the remaining data. Completed sections stream in automatically.',
                          style: theme.textTheme.bodySmall?.copyWith(color: AppPalette.muted),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
