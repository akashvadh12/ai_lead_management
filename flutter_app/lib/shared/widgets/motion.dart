import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../../app/theme/app_motion.dart';

/// Scales its child down slightly while [pressed] (web active:scale-[0.99],
/// a touch stronger on touch screens). Opacity-free, transform only.
class PressScale extends StatelessWidget {
  const PressScale({super.key, required this.pressed, required this.child, this.scale = 0.98});

  final bool pressed;
  final double scale;
  final Widget child;

  @override
  Widget build(BuildContext context) => AnimatedScale(
    scale: pressed && !AppMotion.reduced(context) ? scale : 1,
    duration: AppMotion.fast,
    curve: AppMotion.emphasized,
    child: child,
  );
}

/// Fade + slide-up entrance (web ai-section-in, without the blur). The delay
/// grows by one step per [index] and is capped at [AppMotion.maxStagger] - 1
/// steps. Rows scrolled in later and reduced-motion users get the child
/// immediately. Plays once.
class StaggerIn extends StatefulWidget {
  const StaggerIn({super.key, required this.child, this.index = 0});

  final Widget child;
  final int index;

  @override
  State<StaggerIn> createState() => _StaggerInState();
}

class _StaggerInState extends State<StaggerIn> with SingleTickerProviderStateMixin {
  AnimationController? _controller;
  late Animation<double> _t;
  bool _started = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_started) return;
    _started = true;
    if (AppMotion.reduced(context)) return;
    // Rows that scroll into view later appear instantly; only the first screenful animates.
    final position = Scrollable.maybeOf(context)?.position;
    if (position != null && position.hasPixels && position.pixels > 1) return;
    final delay = AppMotion.staggerStep * math.min(widget.index, AppMotion.maxStagger - 1);
    final total = AppMotion.reveal + delay;
    final c = AnimationController(vsync: this, duration: total);
    _t = CurvedAnimation(
      parent: c,
      curve: Interval(delay.inMilliseconds / total.inMilliseconds, 1, curve: AppMotion.decelerate),
    );
    _controller = c..forward();
  }

  @override
  void dispose() {
    _controller?.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    if (_controller == null) return widget.child;
    return RepaintBoundary(
      child: AnimatedBuilder(
        animation: _t,
        child: widget.child,
        builder: (context, child) => Opacity(
          opacity: _t.value,
          child: Transform.translate(offset: Offset(0, 10 * (1 - _t.value)), child: child),
        ),
      ),
    );
  }
}

/// Fades its child in once (used for loaders so quick loads don't flash).
class FadeIn extends StatelessWidget {
  const FadeIn({super.key, required this.child, this.delay = Duration.zero});

  final Widget child;
  final Duration delay;

  @override
  Widget build(BuildContext context) {
    if (AppMotion.reduced(context)) return child;
    return TweenAnimationBuilder<double>(
      tween: Tween(begin: 0, end: 1),
      duration: AppMotion.base + delay,
      curve: Interval(delay.inMilliseconds / (AppMotion.base + delay).inMilliseconds, 1),
      child: child,
      builder: (context, v, child) => Opacity(opacity: v, child: child),
    );
  }
}

/// Placeholder rows that pulse while a list loads (web animate-pulse on
/// bg-elevated blocks). One controller, opacity only.
class SkeletonList extends StatefulWidget {
  const SkeletonList({super.key, this.count = 5, this.itemHeight = 68});

  final int count;
  final double itemHeight;

  @override
  State<SkeletonList> createState() => _SkeletonListState();
}

class _SkeletonListState extends State<SkeletonList> with SingleTickerProviderStateMixin {
  late final AnimationController _c = AnimationController(vsync: this, duration: AppMotion.pulse);
  late final Animation<double> _opacity = TweenSequence<double>([
    TweenSequenceItem(
      tween: Tween<double>(begin: 1, end: 0.5).chain(CurveTween(curve: AppMotion.pulseCurve)),
      weight: 1,
    ),
    TweenSequenceItem(
      tween: Tween<double>(begin: 0.5, end: 1).chain(CurveTween(curve: AppMotion.pulseCurve)),
      weight: 1,
    ),
  ]).animate(_c);
  bool _started = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_started) return;
    _started = true;
    if (!AppMotion.reduced(context)) _c.repeat();
  }

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final block = scheme.surfaceContainer;
    Widget bar(double w, double h) => Container(
      width: w,
      height: h,
      decoration: BoxDecoration(color: block, borderRadius: BorderRadius.circular(6)),
    );
    return ExcludeSemantics(
      child: FadeTransition(
        opacity: _opacity,
        child: ListView.separated(
          physics: const NeverScrollableScrollPhysics(),
          padding: const EdgeInsets.fromLTRB(16, 8, 16, 16),
          itemCount: widget.count,
          separatorBuilder: (_, _) => const SizedBox(height: 8),
          itemBuilder: (_, i) => Container(
            height: widget.itemHeight,
            padding: const EdgeInsets.symmetric(horizontal: 14),
            decoration: BoxDecoration(
              color: scheme.surfaceContainerLow,
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: scheme.outlineVariant),
            ),
            child: Row(
              children: [
                Container(
                  width: 36,
                  height: 36,
                  decoration: BoxDecoration(color: block, shape: BoxShape.circle),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    mainAxisAlignment: MainAxisAlignment.center,
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [bar(140 + (i % 3) * 30, 12), const SizedBox(height: 8), bar(90 + (i % 2) * 40, 10)],
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
