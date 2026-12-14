import 'package:flutter/material.dart';

import '../../app/theme/app_palette.dart';

/// Compact single-line inline AI status strip for Flutter.
///
/// Shows minimal stage dots, active stage pill, human-readable live action /
/// thinking text, and what comes next — matching the web `AiStageStepper`.
class AiStageStepper extends StatelessWidget {
  const AiStageStepper({super.key, required this.stage});

  final Map<String, dynamic>? stage;

  @override
  Widget build(BuildContext context) {
    final s = stage;
    if (s == null || s.isEmpty) return const SizedBox.shrink();

    final theme = Theme.of(context);
    final stages = (s['stages'] as List? ?? const []).whereType<Map>().toList();
    final active = s['active'] == true;
    final headline = (s['headline'] ?? '').toString().trim();
    final thinking = (s['thinking'] ?? '').toString().trim();
    final detail = (s['detail'] ?? '').toString().trim();
    final nextUp = (s['nextUp'] ?? '').toString().trim();
    final hasError = (s['error'] ?? '').toString().isNotEmpty ||
        stages.any((st) => st['status'] == 'failed');

    Map? activeStep;
    for (final st in stages) {
      if (st['status'] == 'running') {
        activeStep = st;
        break;
      }
    }

    final subText = thinking.isNotEmpty ? thinking : detail;
    final lineText = [
      headline,
      if (subText.isNotEmpty) subText,
      if (nextUp.isNotEmpty) '→ $nextUp',
    ].where((t) => t.isNotEmpty).join(' · ');

    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 7),
      decoration: BoxDecoration(
        color: hasError
            ? AppPalette.coral.withValues(alpha: 0.06)
            : theme.colorScheme.surfaceContainerLow,
        borderRadius: BorderRadius.circular(10),
        border: Border.all(
          color: hasError
              ? AppPalette.coral.withValues(alpha: 0.35)
              : theme.dividerColor.withValues(alpha: 0.6),
        ),
      ),
      child: Row(
        children: [
          if (active)
            SizedBox(
              width: 12,
              height: 12,
              child: CircularProgressIndicator(
                strokeWidth: 1.8,
                color: theme.colorScheme.primary,
              ),
            )
          else
            Icon(Icons.auto_awesome, size: 13, color: theme.colorScheme.primary),
          const SizedBox(width: 6),
          for (final st in stages) ...[
            Container(
              width: st['status'] == 'running' ? 7 : 5,
              height: st['status'] == 'running' ? 7 : 5,
              margin: const EdgeInsets.only(right: 3),
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: st['status'] == 'running'
                    ? theme.colorScheme.primary
                    : st['status'] == 'done'
                        ? AppPalette.green
                        : st['status'] == 'failed'
                            ? AppPalette.coral
                            : theme.dividerColor,
              ),
            ),
          ],
          if (activeStep != null) ...[
            const SizedBox(width: 4),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
              decoration: BoxDecoration(
                color: theme.colorScheme.primary.withValues(alpha: 0.12),
                borderRadius: BorderRadius.circular(999),
              ),
              child: Text(
                (activeStep['label'] ?? '').toString(),
                style: theme.textTheme.labelSmall?.copyWith(
                  color: theme.colorScheme.primary,
                  fontWeight: FontWeight.w700,
                  fontSize: 10,
                ),
              ),
            ),
          ],
          const SizedBox(width: 8),
          Expanded(
            child: Text(
              lineText.isEmpty ? 'AI is processing…' : lineText,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: theme.textTheme.labelSmall?.copyWith(
                color: theme.colorScheme.onSurface,
                fontWeight: FontWeight.w500,
              ),
            ),
          ),
        ],
      ),
    );
  }
}
