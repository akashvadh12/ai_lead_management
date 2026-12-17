import 'package:flutter/material.dart';

import '../../app/theme/app_motion.dart';

/// Fades a list row in when [ListView.builder] first builds it (including
/// rows that appear only after the user scrolls). Plays once per mount.
class FadeInListItem extends StatefulWidget {
  const FadeInListItem({super.key, required this.child, this.index = 0});

  final Widget child;
  final int index;

  @override
  State<FadeInListItem> createState() => _FadeInListItemState();
}

class _FadeInListItemState extends State<FadeInListItem> with SingleTickerProviderStateMixin {
  AnimationController? _controller;
  late Animation<double> _t;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_controller != null) return;
    if (AppMotion.reduced(context)) return;
    final delay = AppMotion.staggerStep * (widget.index % AppMotion.maxStagger);
    final total = AppMotion.reveal + delay;
    final c = AnimationController(vsync: this, duration: total);
    _t = CurvedAnimation(
      parent: c,
      curve: Interval(
        delay.inMilliseconds / total.inMilliseconds,
        1,
        curve: AppMotion.decelerate,
      ),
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
          child: Transform.translate(offset: Offset(0, 8 * (1 - _t.value)), child: child),
        ),
      ),
    );
  }
}

/// Lazy [ListView.builder] that wraps every row in [FadeInListItem].
class FadeInListView extends StatelessWidget {
  const FadeInListView({
    super.key,
    required this.itemCount,
    required this.itemBuilder,
    this.padding,
    this.controller,
    this.physics,
    this.shrinkWrap = false,
    this.itemExtent,
    this.separatorHeight,
    this.scrollDirection = Axis.vertical,
    this.primary,
  });

  final int itemCount;
  final NullableIndexedWidgetBuilder itemBuilder;
  final EdgeInsetsGeometry? padding;
  final ScrollController? controller;
  final ScrollPhysics? physics;
  final bool shrinkWrap;
  final double? itemExtent;
  final double? separatorHeight;
  final Axis scrollDirection;
  final bool? primary;

  @override
  Widget build(BuildContext context) {
    final gap = separatorHeight;
    final count = gap == null ? itemCount : (itemCount == 0 ? 0 : itemCount * 2 - 1);
    return ListView.builder(
      controller: controller,
      padding: padding,
      physics: physics,
      shrinkWrap: shrinkWrap,
      itemExtent: gap == null ? itemExtent : null,
      scrollDirection: scrollDirection,
      primary: primary,
      itemCount: count,
      itemBuilder: (context, index) {
        if (gap != null) {
          if (index.isOdd) {
            return scrollDirection == Axis.vertical
                ? SizedBox(height: gap)
                : SizedBox(width: gap);
          }
          final i = index ~/ 2;
          return FadeInListItem(index: i, child: itemBuilder(context, i)!);
        }
        return FadeInListItem(index: index, child: itemBuilder(context, index)!);
      },
    );
  }
}

/// Vertical sliver list with the same fade-in-on-build behaviour.
class FadeInSliverList extends StatelessWidget {
  const FadeInSliverList({
    super.key,
    required this.itemCount,
    required this.itemBuilder,
    this.separatorHeight = 8,
  });

  final int itemCount;
  final NullableIndexedWidgetBuilder itemBuilder;
  final double separatorHeight;

  @override
  Widget build(BuildContext context) {
    if (itemCount == 0) return const SliverToBoxAdapter(child: SizedBox.shrink());
    final count = separatorHeight <= 0 ? itemCount : itemCount * 2 - 1;
    return SliverList(
      delegate: SliverChildBuilderDelegate(
        (context, index) {
          if (separatorHeight > 0 && index.isOdd) {
            return SizedBox(height: separatorHeight);
          }
          final i = separatorHeight > 0 ? index ~/ 2 : index;
          return FadeInListItem(index: i, child: itemBuilder(context, i)!);
        },
        childCount: count,
      ),
    );
  }
}
