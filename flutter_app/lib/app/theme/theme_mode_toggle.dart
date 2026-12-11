import 'package:flutter/material.dart';

/// Three-position theme selector with a moving, particle-morphing pixel glyph.
class ThemeModeToggle extends StatefulWidget {
  const ThemeModeToggle({
    super.key,
    required this.value,
    required this.onChanged,
  });

  final ThemeMode value;
  final ValueChanged<ThemeMode> onChanged;

  static const modes = <ThemeMode>[
    ThemeMode.dark,
    ThemeMode.system,
    ThemeMode.light,
  ];
  static const labels = <String>['Dark', 'System', 'Light'];

  @override
  State<ThemeModeToggle> createState() => _ThemeModeToggleState();
}

class _ThemeModeToggleState extends State<ThemeModeToggle>
    with SingleTickerProviderStateMixin {
  late final AnimationController _motion = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 680),
  )..forward();

  @override
  void didUpdateWidget(covariant ThemeModeToggle oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.value != widget.value) _motion.forward(from: 0);
  }

  @override
  void dispose() {
    _motion.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final isDark = theme.brightness == Brightness.dark;
    final selectedIndex = ThemeModeToggle.modes.indexOf(widget.value);
    final activeIndex = selectedIndex < 0 ? 0 : selectedIndex;
    final thumbColor = isDark
        ? const Color(0xFF30313D)
        : const Color(0xFFFAF9F5);
    final trackColor = isDark
        ? const Color(0xFF050609)
        : const Color(0xFFE8E7E3);
    final label = ThemeModeToggle.labels[activeIndex];

    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        Center(
          child: SizedBox(
            width: 142,
            child: LayoutBuilder(
              builder: (context, constraints) {
                final segmentWidth = (constraints.maxWidth - 8) / 3;
                return Container(
                  height: 52,
                  padding: const EdgeInsets.all(3),
                  decoration: BoxDecoration(
                    color: trackColor,
                    borderRadius: BorderRadius.circular(28),
                    border: Border.all(color: theme.colorScheme.outlineVariant),
                    boxShadow: isDark
                        ? const [
                            BoxShadow(color: Color(0x22000000), blurRadius: 5),
                          ]
                        : null,
                  ),
                  child: Stack(
                    clipBehavior: Clip.none,
                    children: [
                      AnimatedPositioned(
                        duration: const Duration(milliseconds: 680),
                        curve: Curves.easeInOutCubicEmphasized,
                        left: segmentWidth * activeIndex,
                        top: 0,
                        bottom: 0,
                        width: segmentWidth,
                        child: Stack(
                          clipBehavior: Clip.none,
                          alignment: Alignment.center,
                          children: [
                            Container(
                              width: segmentWidth,
                              height: 44,
                              decoration: BoxDecoration(
                                color: thumbColor,
                                borderRadius: BorderRadius.circular(20),
                                border: Border.all(
                                  color: isDark
                                      ? Colors.white.withValues(alpha: 0.12)
                                      : Colors.white,
                                ),
                                boxShadow: [
                                  BoxShadow(
                                    color: Colors.black.withValues(
                                      alpha: isDark ? 0.35 : 0.09,
                                    ),
                                    blurRadius: 6,
                                    offset: const Offset(0, 2),
                                  ),
                                ],
                              ),
                              child: CustomPaint(
                                painter: _ThemePixelPainter(
                                  mode: widget.value,
                                  dark: isDark,
                                  animation: _motion,
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                      Row(
                        children: [
                          for (
                            var index = 0;
                            index < ThemeModeToggle.modes.length;
                            index++
                          )
                            Expanded(
                              child: Semantics(
                                button: true,
                                selected: activeIndex == index,
                                label: '${ThemeModeToggle.labels[index]} theme',
                                child: Tooltip(
                                  message:
                                      '${ThemeModeToggle.labels[index]} theme',
                                  child: InkWell(
                                    borderRadius: BorderRadius.circular(24),
                                    onTap: () => widget.onChanged(
                                      ThemeModeToggle.modes[index],
                                    ),
                                    child: const SizedBox(height: 44),
                                  ),
                                ),
                              ),
                            ),
                        ],
                      ),
                    ],
                  ),
                );
              },
            ),
          ),
        ),
        const SizedBox(height: 5),
        AnimatedSwitcher(
          duration: const Duration(milliseconds: 240),
          child: Text(
            label.toUpperCase(),
            key: ValueKey(label),
            style: theme.textTheme.labelSmall?.copyWith(
              color: theme.colorScheme.onSurfaceVariant,
              fontSize: 9,
              letterSpacing: 1.8,
            ),
          ),
        ),
      ],
    );
  }
}

class _ThemePixelPainter extends CustomPainter {
  _ThemePixelPainter({
    required this.mode,
    required this.dark,
    required this.animation,
  }) : super(repaint: animation);

  final ThemeMode mode;
  final bool dark;
  final Animation<double> animation;

  static const _glyphs = <ThemeMode, List<String>>{
    ThemeMode.system: [
      '..#####',
      '.#.....',
      '.#.....',
      '.#.....',
      '..####.',
      '....#..',
      '...###.',
    ],
    ThemeMode.light: [
      '...#...',
      '.#.#.#.',
      '..###..',
      '.#####.',
      '..###..',
      '.#.#.#.',
      '...#...',
    ],
    ThemeMode.dark: [
      '..####.',
      '.#####.',
      '#####..',
      '####...',
      '####...',
      '.###...',
      '..##...',
    ],
  };

  @override
  void paint(Canvas canvas, Size size) {
    final glyph = _glyphs[mode] ?? _glyphs[ThemeMode.system]!;
    final cell = 2.4;
    const gap = 0.8;
    final step = cell + gap;
    final gridSize = step * 7 - gap;
    final origin = Offset(
      (size.width - gridSize) / 2,
      (size.height - gridSize) / 2,
    );
    final paint = Paint()
      ..color = dark ? Colors.white : const Color(0xFF393832);

    for (var index = 0; index < 49; index++) {
      final row = index ~/ 7;
      final column = index % 7;
      final isLit = glyph[row][column] == '#';
      final start = (index / 49 * 0.52).clamp(0.0, 0.5);
      final progress = Curves.easeOutCubic.transform(
        ((animation.value - start) / (1 - start)).clamp(0.0, 1.0),
      );
      final dx = (((index * 17) % 11) - 5) * (1 - progress);
      final dy = (((index * 23) % 11) - 5) * (1 - progress);
      final opacity = isLit ? progress : 0.16 * (1 - animation.value);
      if (opacity < 0.015) continue;
      paint.color = (dark ? Colors.white : const Color(0xFF393832)).withValues(
        alpha: opacity,
      );
      canvas.drawRect(
        Rect.fromLTWH(
          origin.dx + column * step + dx,
          origin.dy + row * step + dy,
          cell,
          cell,
        ),
        paint,
      );
    }
  }

  @override
  bool shouldRepaint(covariant _ThemePixelPainter oldDelegate) =>
      mode != oldDelegate.mode || dark != oldDelegate.dark;
}
