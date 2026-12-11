import 'dart:math' as math;

import 'package:flutter/material.dart';

/// Tap-to-cycle theme selector (dark -> system -> light) drawn as a sharp
/// dot-matrix icon with no surrounding box. On change the old icon's pixels
/// fall like sand while switching off, then the new icon's pixels drop in from
/// the top edge of the drop zone (clipped to it, never the whole screen).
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

  /// 34px icon (16x16 grid) inside a 44x48 drop zone.
  static const double zoneWidth = 44;
  static const double zoneHeight = 48;

  @override
  State<ThemeModeToggle> createState() => _ThemeModeToggleState();
}

class _ThemeModeToggleState extends State<ThemeModeToggle>
    with SingleTickerProviderStateMixin {
  late final AnimationController _motion = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: _SandPainter.totalMs),
  );
  late ThemeMode _previous = widget.value;

  @override
  void didUpdateWidget(covariant ThemeModeToggle oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.value != widget.value) {
      _previous = oldWidget.value;
      if (MediaQuery.disableAnimationsOf(context)) {
        _motion.value = 1;
      } else {
        _motion.forward(from: 0);
      }
    }
  }

  @override
  void dispose() {
    _motion.dispose();
    super.dispose();
  }

  ThemeMode get _next {
    final index = ThemeModeToggle.modes.indexOf(widget.value);
    return ThemeModeToggle.modes[(index + 1) % ThemeModeToggle.modes.length];
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final isDark = theme.brightness == Brightness.dark;
    final index = ThemeModeToggle.modes.indexOf(widget.value);
    final label = ThemeModeToggle.labels[index < 0 ? 1 : index];
    final nextLabel =
        ThemeModeToggle.labels[ThemeModeToggle.modes.indexOf(_next)];

    return Semantics(
      button: true,
      label: 'Current theme: $label. Switch to $nextLabel.',
      excludeSemantics: true,
      child: Tooltip(
        message: 'Current theme: $label. Switch to $nextLabel.',
        child: InkWell(
          borderRadius: BorderRadius.circular(8),
          onTap: () => widget.onChanged(_next),
          child: Row(
            children: [
              Expanded(
                child: Text(
                  label,
                  style: theme.textTheme.bodyMedium?.copyWith(
                    color: theme.colorScheme.onSurface,
                  ),
                ),
              ),
              ClipRect(
                child: SizedBox(
                  width: ThemeModeToggle.zoneWidth,
                  height: ThemeModeToggle.zoneHeight,
                  child: RepaintBoundary(
                    child: CustomPaint(
                      painter: _SandPainter(
                        mode: widget.value,
                        previous: _previous,
                        dark: isDark,
                        animation: _motion,
                      ),
                    ),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _SandPainter extends CustomPainter {
  _SandPainter({
    required this.mode,
    required this.previous,
    required this.dark,
    required this.animation,
  }) : super(repaint: animation);

  final ThemeMode mode;
  final ThemeMode previous;
  final bool dark;
  final Animation<double> animation;

  // Timings (ms), identical to the web toggle.
  static const int totalMs = 660;
  static const double _outRowStagger = 13;
  static const double _outFade = 300;
  static const double _outGravity = 1800; // px/s^2
  static const double _inBase = 330;
  static const double _inRowStagger = 13;
  static const double _inGravity = 2200;

  static const int _grid = 16;
  static const double _step = 2.125;
  static const double _cell = _step * 0.8;

  static const _glyphs = <ThemeMode, List<String>>{
    ThemeMode.dark: [
      '................',
      '................',
      '....#####.......',
      '...#######...#..',
      '..#####.....###.',
      '..####.......#..',
      '.#####..........',
      '.#####..........',
      '.#####.......#..',
      '.#####..........',
      '..#####.........',
      '..#######...#...',
      '...#########....',
      '....#######.....',
      '................',
      '................',
    ],
    ThemeMode.system: [
      '................',
      '................',
      '.##############.',
      '.#............#.',
      '.#............#.',
      '.#............#.',
      '.#............#.',
      '.#............#.',
      '.#............#.',
      '.#............#.',
      '.##############.',
      '.......##.......',
      '.......##.......',
      '....########....',
      '................',
      '................',
    ],
    ThemeMode.light: [
      '.......##.......',
      '.......##.......',
      '..#....##....#..',
      '...#........#...',
      '.....######.....',
      '.....######.....',
      '....########....',
      '##..########..##',
      '##..########..##',
      '....########....',
      '.....######.....',
      '.....######.....',
      '...#........#...',
      '..#....##....#..',
      '.......##.......',
      '.......##.......',
    ],
  };

  /// Stable pseudo-random value in [0, 1) per pixel so frames don't flicker.
  static double _rand(int seed) {
    final v = math.sin(seed * 12.9898 + 78.233) * 43758.5453;
    return v - v.floorToDouble();
  }

  List<({int row, int col, int id})> _pixels(ThemeMode m) {
    final glyph = _glyphs[m] ?? _glyphs[ThemeMode.system]!;
    final out = <({int row, int col, int id})>[];
    for (var r = 0; r < _grid; r++) {
      for (var c = 0; c < _grid; c++) {
        if (glyph[r][c] == '#') out.add((row: r, col: c, id: r * _grid + c));
      }
    }
    return out;
  }

  @override
  void paint(Canvas canvas, Size size) {
    final lightInk = dark;
    final color = lightInk ? Colors.white : const Color(0xFF15130E);
    final glow = lightInk && mode != ThemeMode.light;
    final originX = (size.width - _step * _grid) / 2;
    final originY = (size.height - _step * _grid) / 2;
    final elapsed = animation.value * totalMs;
    final animating =
        previous != mode && animation.value > 0 && animation.value < 1;

    final paint = Paint()..isAntiAlias = false;
    final glowPaint = Paint()
      ..maskFilter = const MaskFilter.blur(BlurStyle.normal, 2);

    void draw(double x, double y, double alpha) {
      if (alpha <= 0.01) return;
      final a = alpha.clamp(0.0, 1.0);
      final rect = Rect.fromLTWH(x, y, _cell, _cell);
      if (glow) {
        glowPaint.color = Colors.white.withValues(alpha: 0.45 * a);
        canvas.drawRect(rect.inflate(0.4), glowPaint);
      }
      paint.color = color.withValues(alpha: a);
      canvas.drawRect(rect, paint);
    }

    final incoming = _pixels(mode);
    if (!animating) {
      for (final p in incoming) {
        draw(originX + p.col * _step, originY + p.row * _step, 1);
      }
      return;
    }

    // Phase 1: old pixels let go bottom-first, fall like sand and switch off.
    for (final p in _pixels(previous)) {
      final jitter = _rand(p.id);
      final drift = (_rand(p.id + 977) - 0.5) * 7;
      final x0 = originX + p.col * _step;
      final y0 = originY + p.row * _step;
      final delay = (_grid - 1 - p.row) * _outRowStagger + jitter * 50;
      final tMs = elapsed - delay;
      if (tMs < 0) {
        draw(x0, y0, 1);
        continue;
      }
      final t = tMs / 1000;
      final y = y0 + 0.5 * _outGravity * t * t;
      if (y > size.height) continue;
      draw(x0 + drift * t, y, 1 - tMs / _outFade);
    }

    // Phase 2: new pixels drop in from the top edge of the drop zone only.
    for (final p in incoming) {
      final jitter = _rand(p.id + 31);
      final x = originX + p.col * _step;
      final y0 = originY + p.row * _step;
      final startY = -(_cell + 2);
      final fallMs = math.sqrt(2 * (y0 - startY) / _inGravity) * 1000;
      final land = _inBase + p.row * _inRowStagger + jitter * 45;
      final tMs = elapsed - (land - fallMs);
      if (tMs < 0) continue;
      if (tMs >= fallMs) {
        draw(x, y0, 1);
        continue;
      }
      final t = tMs / 1000;
      draw(x, startY + 0.5 * _inGravity * t * t, tMs / (fallMs * 0.4));
    }
  }

  @override
  bool shouldRepaint(covariant _SandPainter old) =>
      mode != old.mode || previous != old.previous || dark != old.dark;
}
