import 'dart:async';

import 'package:flutter/material.dart';

import '../../app/theme/app_motion.dart';
import '../../app/theme/app_tokens.dart';
import 'motion.dart';

enum AppButtonVariant { primary, secondary, tonal, text, danger }

/// The one button used across the app: fixed height, consistent radius,
/// optional leading icon and a built-in loading state.
///
/// When [onPressed] returns a [Future] the button shows a spinner and ignores
/// taps until it completes. [loading] forces the spinner from outside.
class AppButton extends StatefulWidget {
  const AppButton({
    super.key,
    required this.label,
    required this.onPressed,
    this.icon,
    this.variant = AppButtonVariant.primary,
    this.expand = true,
    this.loading = false,
    this.compact = false,
  });

  const AppButton.primary({
    Key? key,
    required String label,
    required FutureOr<void> Function()? onPressed,
    IconData? icon,
    bool expand = true,
    bool loading = false,
    bool compact = false,
  }) : this(
         key: key,
         label: label,
         onPressed: onPressed,
         icon: icon,
         expand: expand,
         loading: loading,
         compact: compact,
       );

  const AppButton.secondary({
    Key? key,
    required String label,
    required FutureOr<void> Function()? onPressed,
    IconData? icon,
    bool expand = true,
    bool loading = false,
    bool compact = false,
  }) : this(
         key: key,
         label: label,
         onPressed: onPressed,
         icon: icon,
         variant: AppButtonVariant.secondary,
         expand: expand,
         loading: loading,
         compact: compact,
       );

  const AppButton.text({
    Key? key,
    required String label,
    required FutureOr<void> Function()? onPressed,
    IconData? icon,
    bool expand = false,
    bool compact = false,
  }) : this(
         key: key,
         label: label,
         onPressed: onPressed,
         icon: icon,
         variant: AppButtonVariant.text,
         expand: expand,
         compact: compact,
       );

  final String label;
  final FutureOr<void> Function()? onPressed;
  final IconData? icon;
  final AppButtonVariant variant;

  /// Stretch to the available width (default for form actions).
  final bool expand;
  final bool loading;

  /// 40dp instead of 50dp, for inline / dialog actions.
  final bool compact;

  @override
  State<AppButton> createState() => _AppButtonState();
}

class _AppButtonState extends State<AppButton> {
  bool _busy = false;
  bool _pressed = false;
  final WidgetStatesController _states = WidgetStatesController();

  @override
  void initState() {
    super.initState();
    _states.addListener(_onStates);
  }

  void _onStates() {
    final pressed = _states.value.contains(WidgetState.pressed);
    if (pressed != _pressed && mounted) setState(() => _pressed = pressed);
  }

  @override
  void dispose() {
    _states
      ..removeListener(_onStates)
      ..dispose();
    super.dispose();
  }

  bool get _isBusy => _busy || widget.loading;

  Future<void> _handle() async {
    final action = widget.onPressed;
    if (_isBusy || action == null) return;
    final result = action();
    if (result is! Future) return;
    setState(() => _busy = true);
    try {
      await result;
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final height = widget.compact ? AppSizes.buttonHeightSm : AppSizes.buttonHeight;
    final enabled = widget.onPressed != null && !_isBusy;
    final onPressed = enabled ? _handle : (_isBusy ? () {} : null);

    final spinnerColor = switch (widget.variant) {
      AppButtonVariant.primary => scheme.onPrimary,
      AppButtonVariant.danger => scheme.onError,
      _ => scheme.primary,
    };
    final content = _isBusy
        ? SizedBox(
            key: const ValueKey('busy'),
            width: 20,
            height: 20,
            child: CircularProgressIndicator(strokeWidth: 2.2, color: spinnerColor),
          )
        : Row(
            key: const ValueKey('label'),
            mainAxisSize: MainAxisSize.min,
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              if (widget.icon != null) ...[
                Icon(widget.icon, size: AppSizes.icon),
                const SizedBox(width: AppSpacing.xs),
              ],
              Flexible(child: Text(widget.label, overflow: TextOverflow.ellipsis, maxLines: 1)),
            ],
          );

    // Label <-> spinner cross-fade (web duration-150).
    final animated = AnimatedSwitcher(
      duration: AppMotion.reduced(context) ? Duration.zero : AppMotion.fast,
      child: content,
    );
    final size = Size(widget.expand ? double.infinity : 64, height);
    final padding = EdgeInsets.symmetric(horizontal: widget.compact ? AppSpacing.md : AppSpacing.lg);
    final button = switch (widget.variant) {
      AppButtonVariant.primary => FilledButton(
        style: FilledButton.styleFrom(minimumSize: size, padding: padding),
        onPressed: onPressed,
        statesController: _states,
        child: animated,
      ),
      AppButtonVariant.danger => FilledButton(
        style: FilledButton.styleFrom(
          minimumSize: size,
          padding: padding,
          backgroundColor: scheme.error,
          foregroundColor: scheme.onError,
        ),
        onPressed: onPressed,
        statesController: _states,
        child: animated,
      ),
      AppButtonVariant.tonal => FilledButton.tonal(
        style: FilledButton.styleFrom(
          minimumSize: size,
          padding: padding,
          backgroundColor: scheme.primaryContainer,
          foregroundColor: scheme.onPrimaryContainer,
        ),
        onPressed: onPressed,
        statesController: _states,
        child: animated,
      ),
      AppButtonVariant.secondary => OutlinedButton(
        style: OutlinedButton.styleFrom(minimumSize: size, padding: padding),
        onPressed: onPressed,
        statesController: _states,
        child: animated,
      ),
      AppButtonVariant.text => TextButton(
        style: TextButton.styleFrom(minimumSize: Size(widget.expand ? double.infinity : 48, height)),
        onPressed: onPressed,
        statesController: _states,
        child: animated,
      ),
    };
    return Semantics(
      button: true,
      enabled: enabled,
      label: _isBusy ? '${widget.label}, in progress' : null,
      child: PressScale(pressed: _pressed, child: button),
    );
  }
}
