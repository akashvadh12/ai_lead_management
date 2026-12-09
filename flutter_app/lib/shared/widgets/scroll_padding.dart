import 'package:flutter/widgets.dart';

/// Padding for a scrollable that adds the bottom inset the shell reserves for
/// the floating nav bar (and the system gesture area). A list with its own
/// explicit padding ignores that inset, so its last items end up under the bar.
EdgeInsets scrollPadding(BuildContext context, [EdgeInsets base = const EdgeInsets.all(16)]) =>
    base + EdgeInsets.only(bottom: MediaQuery.paddingOf(context).bottom);
