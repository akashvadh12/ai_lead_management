import 'package:flutter/material.dart';

import '../../app/theme/app_palette.dart';

/// Compact inline AI stage stepper for Flutter.
///
/// Mirrors the web `AiStageStepper`: minimal horizontal stage pills + crisp
/// human-readable narration of what the AI is doing right now and what it will do next.
class AiStageStepper extends StatelessWidget {
  const AiStageStepper({super.key, required this.stage});

  final Map<String, dynamic>? stage;

  @override
  Widget build(BuildContext context) {
    final s = stage;
    if (s == null || s.isEmpty) return const SizedBox.shrink();

    final theme = Theme.of(context);
    final stages = (s['stages'] as List? ?? const []).whereType<Map>().toList();
    final headline = (s['headline'] ?? '').toString().trim();
    final detail = (s['detail'] ?? '').toString().trim();
    final nextUp = (s['nextUp'] ?? '').toString().trim();
    final hasError = (s['error'] ?? '').toString().isNotEmpty ||
        stages.any((st) => st['status'] == 'failed');

    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
      decoration: BoxDecoration(
        color: hasError
            ? AppPalette.coral.withValues(alpha: 0.06)
            : theme.colorScheme.surfaceContainerLow,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(
          color: hasError
              ? AppPalette.coral.withValues(alpha: 0.35)
              : theme.dividerColor.withValues(alpha: 0.6),
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Wrap(
            spacing: 6,
            runSpacing: 6,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Icon(Icons.auto_awesome, size: 13, color: theme.colorScheme.primary),
                  const SizedBox(width: 4),
                  Text(
                    'AI',
                    style: theme.textTheme.labelSmall?.copyWith(fontWeight: FontWeight.w700),
                  ),
                ],
              ),
              for (int i = 0; i < stages.length; i++) ...[
                if (i > 0)
                  Text(
                    '→',
                    style: theme.textTheme.labelSmall?.copyWith(
                      color: theme.textTheme.bodySmall?.color?.withValues(alpha: 0.45),
                    ),
                  ),
                _StagePill(step: stages[i]),
              ],
            ],
          ),
          if (headline.isNotEmpty) ...[
            const SizedBox(height: 8),
            RichText(
              text: TextSpan(
                style: theme.textTheme.bodySmall?.copyWith(height: 1.35),
                children: [
                  TextSpan(
                    text: headline,
                    style: TextStyle(
                      fontWeight: FontWeight.w600,
                      color: theme.colorScheme.onSurface,
                    ),
                  ),
                  if (detail.isNotEmpty)
                    TextSpan(
                      text: ' · $detail',
                      style: TextStyle(
                        color: theme.textTheme.bodySmall?.color?.withValues(alpha: 0.8),
                      ),
                    ),
                ],
              ),
            ),
          ],
          if (nextUp.isNotEmpty) ...[
            const SizedBox(height: 4),
            Row(
              children: [
                Icon(
                  Icons.arrow_forward_rounded,
                  size: 12,
                  color: theme.textTheme.bodySmall?.color?.withValues(alpha: 0.65),
                ),
                const SizedBox(width: 4),
                Expanded(
                  child: Text(
                    'Next: $nextUp',
                    style: theme.textTheme.labelSmall?.copyWith(
                      color: theme.textTheme.bodySmall?.color?.withValues(alpha: 0.72),
                    ),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                  ),
                ),
              ],
            ),
          ],
        ],
      ),
    );
  }
}

class _StagePill extends StatelessWidget {
  const _StagePill({required this.step});

  final Map step;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final label = (step['label'] ?? '').toString();
    final status = (step['status'] ?? 'pending').toString();

    final isRunning = status == 'running';
    final isDone = status == 'done';
    final isFailed = status == 'failed';
    final isSkipped = status == 'skipped';

    Color bg;
    Color fg;
    if (isRunning) {
      bg = theme.colorScheme.primary.withValues(alpha: 0.14);
      fg = theme.colorScheme.primary;
    } else if (isDone) {
      bg = AppPalette.green.withValues(alpha: 0.12);
      fg = AppPalette.green;
    } else if (isFailed) {
      bg = AppPalette.coral.withValues(alpha: 0.14);
      fg = AppPalette.coral;
    } else {
      bg = Colors.transparent;
      fg = theme.textTheme.bodySmall?.color?.withValues(alpha: isSkipped ? 0.4 : 0.7) ??
          Colors.grey;
    }

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(999),
        border: isRunning
            ? Border.all(color: theme.colorScheme.primary.withValues(alpha: 0.35))
            : null,
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (isRunning) ...[
            SizedBox(
              width: 10,
              height: 10,
              child: CircularProgressIndicator(strokeWidth: 1.6, color: fg),
            ),
            const SizedBox(width: 4),
          ] else if (isDone) ...[
            Icon(Icons.check_rounded, size: 11, color: fg),
            const SizedBox(width: 3),
          ] else if (isFailed) ...[
            Icon(Icons.close_rounded, size: 11, color: fg),
            const SizedBox(width: 3),
          ],
          Text(
            label,
            style: theme.textTheme.labelSmall?.copyWith(
              color: fg,
              fontWeight: isRunning ? FontWeight.w600 : FontWeight.w500,
              decoration: isSkipped ? TextDecoration.lineThrough : null,
            ),
          ),
        ],
      ),
    );
  }
}
