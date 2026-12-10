import 'package:flutter/material.dart';
import 'package:flutter/scheduler.dart';

import '../../app/theme/app_palette.dart';
import '../../app/theme/neo.dart';
import '../../core/errors/app_exception.dart';
import '../../core/utils/formatters.dart';

/// Foreground for an accent [base] on the current surface: lifted towards
/// white on dark surfaces, darkened when a light accent (gold, grey) sits on
/// a light surface, so labels stay readable.
Color readableOn(Color base, bool isDark) {
  if (isDark) return Color.lerp(base, Colors.white, 0.38)!;
  return base.computeLuminance() > 0.25 ? Color.lerp(base, Colors.black, 0.35)! : base;
}

enum SnackType { success, error, warning, info }

OverlayEntry? _activeSnackEntry;

void _removeActiveSnack() {
  final current = _activeSnackEntry;
  _activeSnackEntry = null;
  if (current != null && current.mounted) {
    current.remove();
  }
}

void showSnack(
  BuildContext context,
  String message, {
  bool isError = false,
  SnackType? type,
  Duration duration = const Duration(seconds: 3),
}) {
  final resolved = type ?? (isError ? SnackType.error : SnackType.success);
  final overlay = Overlay.maybeOf(context, rootOverlay: true);
  if (overlay == null) {
    final messenger = ScaffoldMessenger.maybeOf(context);
    if (messenger == null) return;
    messenger
      ..hideCurrentSnackBar()
      ..showSnackBar(
        SnackBar(
          content: Text(message),
          backgroundColor: resolved == SnackType.error
              ? AppPalette.danger
              : resolved == SnackType.warning
                  ? AppPalette.warning
                  : AppPalette.success,
          behavior: SnackBarBehavior.floating,
          duration: duration,
        ),
      );
    return;
  }

  void insert() {
    if (!overlay.mounted) return;
    _removeActiveSnack();
    late OverlayEntry entry;
    entry = OverlayEntry(
      builder: (ctx) => _TopSnackOverlay(
        message: message,
        type: resolved,
        duration: duration,
        onDismissed: () {
          if (_activeSnackEntry == entry) {
            _removeActiveSnack();
          } else if (entry.mounted) {
            entry.remove();
          }
        },
      ),
    );
    _activeSnackEntry = entry;
    overlay.insert(entry);
  }

  if (SchedulerBinding.instance.schedulerPhase == SchedulerPhase.persistentCallbacks) {
    WidgetsBinding.instance.addPostFrameCallback((_) => insert());
  } else {
    insert();
  }
}

class _TopSnackOverlay extends StatefulWidget {
  const _TopSnackOverlay({
    required this.message,
    required this.type,
    required this.duration,
    required this.onDismissed,
  });

  final String message;
  final SnackType type;
  final Duration duration;
  final VoidCallback onDismissed;

  @override
  State<_TopSnackOverlay> createState() => _TopSnackOverlayState();
}

class _TopSnackOverlayState extends State<_TopSnackOverlay> with SingleTickerProviderStateMixin {
  late final AnimationController _controller = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 240),
    reverseDuration: const Duration(milliseconds: 180),
  );
  late final Animation<Offset> _slide = Tween<Offset>(
    begin: const Offset(0, -1),
    end: Offset.zero,
  ).animate(CurvedAnimation(parent: _controller, curve: Curves.easeOutCubic, reverseCurve: Curves.easeInCubic));
  bool _dismissing = false;

  @override
  void initState() {
    super.initState();
    _controller.forward();
    Future<void>.delayed(widget.duration, _dismiss);
  }

  Future<void> _dismiss() async {
    if (_dismissing || !mounted) return;
    _dismissing = true;
    await _controller.reverse();
    if (mounted) widget.onDismissed();
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final (bg, fg, icon) = switch (widget.type) {
      SnackType.success => (AppPalette.success, Colors.white, Icons.check_circle_outline_rounded),
      SnackType.error => (AppPalette.danger, Colors.white, Icons.error_outline_rounded),
      SnackType.warning => (AppPalette.warning, const Color(0xFF1F1600), Icons.warning_amber_rounded),
      SnackType.info => (AppPalette.info, Colors.white, Icons.info_outline_rounded),
    };

    return Positioned(
      top: 0,
      left: 0,
      right: 0,
      child: SafeArea(
        bottom: false,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
          child: Center(
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 560),
              child: SlideTransition(
                position: _slide,
                child: FadeTransition(
                  opacity: _controller,
                  child: Dismissible(
                    key: ValueKey('${widget.type.name}:${widget.message}'),
                    direction: DismissDirection.up,
                    onDismissed: (_) => widget.onDismissed(),
                    child: Material(
                      color: bg,
                      elevation: 6,
                      shadowColor: Colors.black38,
                      borderRadius: BorderRadius.circular(14),
                      child: InkWell(
                        borderRadius: BorderRadius.circular(14),
                        onTap: _dismiss,
                        child: Padding(
                          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                          child: Row(
                            children: [
                              Icon(icon, color: fg, size: 20),
                              const SizedBox(width: 10),
                              Expanded(
                                child: Text(
                                  widget.message,
                                  style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                                        color: fg,
                                        fontWeight: FontWeight.w600,
                                      ),
                                ),
                              ),
                              const SizedBox(width: 6),
                              Icon(Icons.close_rounded, color: fg.withValues(alpha: 0.8), size: 18),
                            ],
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// Runs [action], showing an error snackbar on failure. Returns true on success.
Future<bool> runGuarded(BuildContext context, Future<void> Function() action, {String? successMessage}) async {
  try {
    await action();
    if (successMessage != null && context.mounted) showSnack(context, successMessage);
    return true;
  } catch (error) {
    if (context.mounted) showSnack(context, describeError(error), isError: true);
    return false;
  }
}

Future<bool> confirmDialog(
  BuildContext context, {
  required String title,
  required String message,
  String confirmLabel = 'Confirm',
  bool destructive = false,
}) async {
  final result = await showDialog<bool>(
    context: context,
    builder: (context) {
      final scheme = Theme.of(context).colorScheme;
      return AlertDialog(
        title: Text(title),
        content: Text(message),
        actions: [
          TextButton(onPressed: () => Navigator.of(context).pop(false), child: const Text('Cancel')),
          FilledButton(
            style: destructive ? FilledButton.styleFrom(backgroundColor: scheme.error, foregroundColor: scheme.onError) : null,
            onPressed: () => Navigator.of(context).pop(true),
            child: Text(confirmLabel),
          ),
        ],
      );
    },
  );
  return result ?? false;
}

class SectionCard extends StatelessWidget {
  const SectionCard({
    super.key,
    this.title,
    this.trailing,
    required this.child,
    this.padding = const EdgeInsets.all(16),
    this.icon,
  });

  final String? title;
  final Widget? trailing;
  final Widget child;
  final EdgeInsets padding;
  final IconData? icon;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return NeoCard(
      padding: padding,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (title != null || trailing != null)
            Padding(
              padding: const EdgeInsets.only(bottom: 12),
              child: Row(
                children: [
                  if (icon != null) ...[
                    Icon(icon, size: 18, color: theme.colorScheme.primary),
                    const SizedBox(width: 8),
                  ],
                  if (title != null) Expanded(child: Text(title!, style: theme.textTheme.titleMedium)),
                  ?trailing,
                ],
              ),
            ),
          child,
        ],
      ),
    );
  }
}

class InfoRow extends StatelessWidget {
  const InfoRow({super.key, required this.icon, required this.label, required this.value});
  final IconData icon;
  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 7),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            width: 34,
            height: 34,
            decoration: BoxDecoration(
              color: theme.colorScheme.surfaceContainer,
              borderRadius: BorderRadius.circular(10),
            ),
            child: Icon(icon, size: 18, color: theme.colorScheme.onSurfaceVariant),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(label, style: theme.textTheme.labelSmall),
                const SizedBox(height: 2),
                Text(value.isEmpty ? '—' : value, style: theme.textTheme.bodyMedium),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// Small rounded status pill. [color] is a mid-tone accent; it is lightened
/// automatically on dark surfaces so the label keeps enough contrast.
class StatusChip extends StatelessWidget {
  const StatusChip({super.key, required this.label, this.color, this.icon});
  final String label;
  final Color? color;
  final IconData? icon;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final isDark = theme.brightness == Brightness.dark;
    final base = color ?? theme.colorScheme.primary;
    final fg = readableOn(base, isDark);
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 3),
      decoration: BoxDecoration(
        color: base.withValues(alpha: isDark ? 0.2 : 0.1),
        borderRadius: BorderRadius.circular(8),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (icon != null) ...[Icon(icon, size: 13, color: fg), const SizedBox(width: 4)],
          Flexible(
            child: Text(
              label,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: theme.textTheme.labelSmall?.copyWith(color: fg, fontWeight: FontWeight.w700),
            ),
          ),
        ],
      ),
    );
  }
}

/// Initials avatar with a stable, softly tinted colour per name.
class NameAvatar extends StatelessWidget {
  const NameAvatar({super.key, required this.name, this.radius = 20});
  final String name;
  final double radius;

  static const _tints = [
    AppPalette.brand,
    AppPalette.accent,
    AppPalette.gold,
    AppPalette.blue,
    AppPalette.teal,
    Color(0xFF9C7BE0), // lavender, deepened
  ];

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final key = name.trim().toLowerCase();
    final tint = _tints[key.codeUnits.fold<int>(0, (a, b) => a + b) % _tints.length];
    final fg = readableOn(tint, isDark);
    return CircleAvatar(
      radius: radius,
      backgroundColor: tint.withValues(alpha: isDark ? 0.24 : 0.12),
      child: Text(
        Formatters.initials(name),
        style: TextStyle(color: fg, fontWeight: FontWeight.w700, fontSize: radius * 0.72),
      ),
    );
  }
}

/// Rounded square icon badge used in list rows and headers.
class IconBadge extends StatelessWidget {
  const IconBadge({super.key, required this.icon, this.color, this.size = 40});
  final IconData icon;
  final Color? color;
  final double size;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final isDark = theme.brightness == Brightness.dark;
    final base = color ?? theme.colorScheme.primary;
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        color: base.withValues(alpha: isDark ? 0.22 : 0.1),
        borderRadius: BorderRadius.circular(size * 0.3),
      ),
      child: Icon(icon, size: size * 0.5, color: readableOn(base, isDark)),
    );
  }
}

/// App mark: gradient rounded square with a sound-wave glyph.
class AppLogo extends StatelessWidget {
  const AppLogo({super.key, this.size = 44});
  final double size;

  @override
  Widget build(BuildContext context) {
    final px = (size * MediaQuery.devicePixelRatioOf(context)).round().clamp(1, 512);
    return Image.asset(
      'assets/logo.png',
      width: size,
      height: size,
      cacheWidth: px,
      cacheHeight: px,
      filterQuality: FilterQuality.medium,
      fit: BoxFit.contain,
      semanticLabel: 'resiliencesoft-briefly-ai logo',
    );
  }
}

/// Small uppercase section label used above groups of cards.
class SectionLabel extends StatelessWidget {
  const SectionLabel(this.text, {super.key, this.trailing});
  final String text;
  final Widget? trailing;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Padding(
      padding: const EdgeInsets.fromLTRB(4, 8, 0, 8),
      child: Row(
        children: [
          Expanded(child: Text(text, style: theme.textTheme.titleMedium)),
          ?trailing,
        ],
      ),
    );
  }
}

/// Button that shows a spinner while [onPressed] runs.
class BusyButton extends StatefulWidget {
  const BusyButton({super.key, required this.label, required this.onPressed, this.icon, this.outlined = false});

  final String label;
  final Future<void> Function()? onPressed;
  final IconData? icon;
  final bool outlined;

  @override
  State<BusyButton> createState() => _BusyButtonState();
}

class _BusyButtonState extends State<BusyButton> {
  bool _busy = false;

  Future<void> _handle() async {
    if (_busy || widget.onPressed == null) return;
    setState(() => _busy = true);
    try {
      await widget.onPressed!();
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final child = _busy
        ? const SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2.4))
        : Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              if (widget.icon != null) ...[Icon(widget.icon, size: 20), const SizedBox(width: 8)],
              Flexible(child: Text(widget.label, overflow: TextOverflow.ellipsis)),
            ],
          );
    final onPressed = widget.onPressed == null || _busy ? null : _handle;
    return widget.outlined
        ? OutlinedButton(onPressed: onPressed, child: child)
        : FilledButton(onPressed: onPressed, child: child);
  }
}

/// Constrains content width on tablets / web for readability.
class ContentWidth extends StatelessWidget {
  const ContentWidth({super.key, required this.child, this.maxWidth = 720});
  final Widget child;
  final double maxWidth;

  @override
  Widget build(BuildContext context) {
    return Align(
      alignment: Alignment.topCenter,
      child: ConstrainedBox(constraints: BoxConstraints(maxWidth: maxWidth), child: child),
    );
  }
}

/// Calm, inline notice (info / warning) used for plan limitations and hints.
class InfoBanner extends StatelessWidget {
  const InfoBanner({super.key, required this.message, this.icon = Icons.info_outline, this.title, this.action, this.color});
  final String message;
  final IconData icon;
  final String? title;
  final Widget? action;

  /// Accent colour (defaults to the primary colour); e.g. the error colour
  /// for failures.
  final Color? color;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;
    final accent = color ?? scheme.primary;
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: color == null
            ? scheme.primaryContainer.withValues(alpha: 0.45)
            : accent.withValues(alpha: theme.brightness == Brightness.dark ? 0.16 : 0.08),
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: accent.withValues(alpha: 0.22)),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon, size: 20, color: accent),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                if (title != null) ...[
                  Text(title!, style: theme.textTheme.titleSmall),
                  const SizedBox(height: 2),
                ],
                Text(message, style: theme.textTheme.bodySmall?.copyWith(color: scheme.onSurfaceVariant, height: 1.4)),
                if (action != null) ...[const SizedBox(height: 8), action!],
              ],
            ),
          ),
        ],
      ),
    );
  }
}
