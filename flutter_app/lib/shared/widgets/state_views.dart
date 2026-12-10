import 'package:flutter/material.dart';

import '../../core/errors/app_exception.dart';
import '../../core/state/view_state.dart';
import 'common.dart';

class LoadingView extends StatelessWidget {
  const LoadingView({super.key, this.message});
  final String? message;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          const SizedBox(width: 28, height: 28, child: CircularProgressIndicator(strokeWidth: 2.6)),
          if (message != null) ...[
            const SizedBox(height: 16),
            Text(
              message!,
              style: Theme.of(context).textTheme.bodyMedium?.copyWith(color: Theme.of(context).colorScheme.onSurfaceVariant),
            ),
          ],
        ],
      ),
    );
  }
}

class EmptyState extends StatelessWidget {
  const EmptyState({
    super.key,
    required this.icon,
    required this.title,
    this.message,
    this.action,
    this.color,
    this.compact = false,
  });

  final IconData icon;
  final String title;
  final String? message;
  final Widget? action;
  final Color? color;

  /// Smaller paddings and icon, for use inside cards.
  final bool compact;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;
    final tint = color ?? scheme.primary;
    final isDark = theme.brightness == Brightness.dark;
    final box = compact ? 48.0 : 64.0;
    return Center(
      child: SingleChildScrollView(
        padding: EdgeInsets.all(compact ? 16 : 32),
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 380),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(
                width: box,
                height: box,
                decoration: BoxDecoration(
                  color: tint.withValues(alpha: isDark ? 0.16 : 0.07),
                  shape: BoxShape.circle,
                  border: Border.all(color: tint.withValues(alpha: isDark ? 0.3 : 0.14), width: 6, strokeAlign: BorderSide.strokeAlignOutside),
                ),
                child: Icon(icon, size: box * 0.46, color: readableOn(tint, isDark)),
              ),
              SizedBox(height: compact ? 14 : 20),
              Text(title, style: compact ? theme.textTheme.titleSmall : theme.textTheme.titleMedium, textAlign: TextAlign.center),
              if (message != null) ...[
                const SizedBox(height: 6),
                Text(
                  message!,
                  style: theme.textTheme.bodyMedium?.copyWith(color: scheme.onSurfaceVariant),
                  textAlign: TextAlign.center,
                  maxLines: compact ? 4 : 8,
                  overflow: TextOverflow.ellipsis,
                ),
              ],
              if (action != null) ...[SizedBox(height: compact ? 14 : 22), action!],
            ],
          ),
        ),
      ),
    );
  }
}

class ErrorView extends StatelessWidget {
  const ErrorView({super.key, required this.error, this.onRetry});
  final Object error;
  final VoidCallback? onRetry;

  @override
  Widget build(BuildContext context) {
    return EmptyState(
      icon: Icons.cloud_off_rounded,
      color: Theme.of(context).colorScheme.error,
      title: "Couldn't load this",
      message: describeError(error),
      action: onRetry == null
          ? null
          : AppButton.secondary(onPressed: onRetry, icon: Icons.refresh_rounded, label: 'Try again', expand: false),
    );
  }
}

/// Renders loading / error / data states of a [ViewState] consistently.
class ViewStateView<T> extends StatelessWidget {
  const ViewStateView({super.key, required this.state, required this.data, this.onRetry, this.loadingMessage});

  final ViewState<T> state;
  final Widget Function(T data) data;
  final VoidCallback? onRetry;
  final String? loadingMessage;

  @override
  Widget build(BuildContext context) {
    return switch (state) {
      ViewLoading<T>() => LoadingView(message: loadingMessage),
      ViewData<T>(data: final value) => data(value),
      ViewFailure<T>(:final error) => ErrorView(error: error, onRetry: onRetry),
    };
  }
}
