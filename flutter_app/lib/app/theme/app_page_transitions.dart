import 'package:flutter/material.dart';

import 'app_motion.dart';

/// Page transition for Android and other non-Apple platforms: a short fade
/// with a small upward slide, using the web's tab curve. Only opacity and
/// transform change, and the outgoing page stays still, so it is cheap on
/// low-end devices. With reduced motion the page simply appears.
class AppPageTransitionsBuilder extends PageTransitionsBuilder {
  const AppPageTransitionsBuilder();

  @override
  Duration get transitionDuration => AppMotion.page;

  @override
  Duration get reverseTransitionDuration => const Duration(milliseconds: 250);

  static final Animatable<Offset> _slide = Tween(
    begin: const Offset(0, 0.03),
    end: Offset.zero,
  ).chain(CurveTween(curve: AppMotion.emphasized));
  static final Animatable<double> _fade = CurveTween(curve: AppMotion.emphasized);

  @override
  Widget buildTransitions<T>(
    PageRoute<T> route,
    BuildContext context,
    Animation<double> animation,
    Animation<double> secondaryAnimation,
    Widget child,
  ) {
    if (AppMotion.reduced(context)) return child;
    return FadeTransition(
      opacity: animation.drive(_fade),
      child: SlideTransition(position: animation.drive(_slide), child: child),
    );
  }
}
