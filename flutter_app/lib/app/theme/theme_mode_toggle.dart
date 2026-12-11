import 'dart:math' as math;

import 'package:flutter/material.dart';

/// Tap-to-cycle theme selector (dark -> system -> light). A shaded dot-matrix
/// icon sits above a dot-matrix mode label (DARK / SYSTEM / LIGHT), with no
/// surrounding box. On tap the old pixels fall like sand while switching off,
/// then the new pixels drop in from the top edge of the drop zone, which clips
/// the motion (never the whole screen).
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

  /// 25px icon (16x16 grid) + dot-matrix label inside a 38x40 drop zone.
  static const double zoneWidth = 58;
  static const double zoneHeight = 46;

  @override
  State<ThemeModeToggle> createState() => _ThemeModeToggleState();
}

class _ThemeModeToggleState extends State<ThemeModeToggle>
    with TickerProviderStateMixin {
  late final AnimationController _motion = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: _SandPainter.totalMs),
    value: 1,
  );
  late final AnimationController _colorFade = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: _SandPainter.colorEaseMs),
    value: 1,
  );
  late ThemeMode _previous = widget.value;
  final math.Random _random = math.Random();
  double _seed = 1;
  Color? _fromColor;
  Brightness? _brightness;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final brightness = Theme.of(context).brightness;
    if (_brightness != null && _brightness != brightness) {
      // Theme flipped underneath (e.g. system theme change): ease the ink color.
      _fromColor = _inkFor(_brightness == Brightness.dark);
      _colorFade.forward(from: 0);
    }
    _brightness = brightness;
  }

  static Color _inkFor(bool dark) =>
      dark ? Colors.white : const Color(0xFF15130E);

  @override
  void didUpdateWidget(covariant ThemeModeToggle oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.value != widget.value) {
      _previous = oldWidget.value;
      _seed = _random.nextDouble() * 1000 + 1; // fresh randomness on every tap
      _fromColor = _inkFor(Theme.of(context).brightness == Brightness.dark);
      if (MediaQuery.disableAnimationsOf(context)) {
        _motion.value = 1;
        _colorFade.value = 1;
      } else {
        _motion.forward(from: 0);
        _colorFade.forward(from: 0);
      }
    }
  }

  @override
  void dispose() {
    _motion.dispose();
    _colorFade.dispose();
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
              const Spacer(),
              ClipRect(
                child: SizedBox(
                  width: ThemeModeToggle.zoneWidth,
                  height: ThemeModeToggle.zoneHeight,
                  child: RepaintBoundary(
                    child: CustomPaint(
                      painter: _SandPainter(
                        mode: widget.value,
                        previous: _previous,
                        seed: _seed,
                        dark: isDark,
                        fromColor: _fromColor,
                        animation: _motion,
                        colorFade: _colorFade,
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

class _Pixel {
  _Pixel(this.row, this.x, this.y, this.size, this.shade, this.outDelay,
      this.outSpeed, this.drift, this.inDelay, this.inSpeed, this.inLift);

  final int row;
  final double x;
  final double y;
  final double size;
  final double shade;
  final double outDelay;
  final double outSpeed;
  final double drift;
  final double inDelay;
  final double inSpeed;
  final double inLift;
}

class _SandPainter extends CustomPainter {
  _SandPainter({
    required this.mode,
    required this.previous,
    required this.seed,
    required this.dark,
    required this.fromColor,
    required this.animation,
    required this.colorFade,
  }) : super(repaint: Listenable.merge([animation, colorFade]));

  final ThemeMode mode;
  final ThemeMode previous;
  final double seed;
  final bool dark;
  final Color? fromColor;
  final Animation<double> animation;
  final Animation<double> colorFade;

  // Timings (ms), identical to the web toggle.
  static const int totalMs = 700;
  static const int colorEaseMs = 350;
  static const double _outRandomDelay = 160;
  static const double _outBottomBias = 25;
  static const double _outDuration = 300;
  static const double _outGravity = 1500; // px/s^2
  static const double _inStart = 150;
  static const double _inRandomDelay = 220;
  static const double _inDuration = 260;
  static const double _inMinDistance = 20;

  static const int _grid = 16;
  static const double _step = 1.5625; // 25px icon
  static const double _labelStep = 1.8; // 1.45px label dots
  static const double _iconTop = 1.5;
  static const double _labelTop = 33;
  static const double _labelShade = 1;
  static const int _lastRow = _grid + 4;

  /// 16x16 shaded dot-matrix glyphs: each value is the pixel's base shade [0, 1].
  static const _glyphs = <ThemeMode, List<List<double>>>{
    ThemeMode.dark: [
      [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
      [0,0,0,0,0,0,0,0,0,0,0,0,0.4,0,0,0],
      [0,0,0,0,0,0,0,0,0,0,0,0.4,1,0.4,0,0],
      [0,0,0,0,0,0.13,0.18,0,0,0,0,0,0.4,0,0,0],
      [0,0,0,0.08,0.59,0.64,0.19,0,0,0,0,0,0,0,0,0],
      [0,0,0.03,0.81,0.8,0.59,0.04,0,0,0,0,0,0,0,0,0],
      [0,0,0.5,0.98,0.8,0.59,0.03,0,0,0,0,0,0,0,0.4,0],
      [0,0,0.86,0.99,0.83,0.63,0.14,0,0,0,0,0,0,0.4,1,0.4],
      [0,0,1,1,0.89,0.7,0.42,0,0,0,0,0,0,0,0.4,0],
      [0,0,1,1,0.96,0.8,0.64,0.32,0.01,0,0,0,0,0,0,0],
      [0,0,0.81,1,1,0.93,0.78,0.65,0.5,0.31,0.26,0.31,0.27,0,0,0],
      [0,0,0.39,1,1,1,0.94,0.83,0.74,0.69,0.67,0.69,0.11,0,0,0],
      [0,0,0,0.69,1,1,1,0.98,0.94,0.89,0.88,0.43,0,0,0,0],
      [0,0,0,0.03,0.5,0.94,1,1,1,0.89,0.36,0,0,0,0,0],
      [0,0,0,0,0,0.06,0.28,0.33,0.25,0.03,0,0,0,0,0,0],
      [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
    ],
    ThemeMode.system: [
      [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
      [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
      [0,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
      [0,1,0.26,0.26,0.26,0.37,0.37,0.26,0.26,0.26,0.26,0.26,0.26,0.26,0.26,1],
      [0,1,0.26,0.26,0.26,0.26,0.37,0.37,0.26,0.26,0.26,0.26,0.26,0.26,0.26,1],
      [0,1,0.26,0.26,0.26,0.26,0.26,0.37,0.37,0.26,0.26,0.26,0.26,0.26,0.26,1],
      [0,1,0.26,0.26,0.26,0.26,0.26,0.26,0.37,0.37,0.26,0.26,0.26,0.26,0.26,1],
      [0,1,0.26,0.26,0.26,0.26,0.26,0.26,0.26,0.37,0.37,0.26,0.26,0.26,0.26,1],
      [0,1,0.26,0.26,0.26,0.26,0.26,0.26,0.26,0.26,0.37,0.37,0.26,0.26,0.26,1],
      [0,1,0.26,0.26,0.26,0.26,0.26,0.26,0.26,0.26,0.26,0.37,0.37,0.26,0.26,1],
      [0,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
      [0,0,0,0,0,0,0,1,1,1,0,0,0,0,0,0],
      [0,0,0,0,0,0,0,1,1,1,0,0,0,0,0,0],
      [0,0,0,0,0,1,1,1,1,1,1,1,0,0,0,0],
      [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
      [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
    ],
    ThemeMode.light: [
      [0,0,0,0,0,0,0,0.06,0.06,0,0,0,0,0,0,0],
      [0,0,0,0,0,0,0,0.26,0.26,0,0,0,0,0,0,0],
      [0,0,0.04,0.09,0,0,0,0.35,0.35,0,0,0,0.09,0.04,0,0],
      [0,0,0.09,0.52,0.19,0,0,0.44,0.44,0,0,0.19,0.52,0.09,0,0],
      [0,0,0,0.19,0.76,0.23,0.06,0.37,0.37,0.06,0.23,0.76,0.19,0,0,0],
      [0,0,0,0,0.23,0.41,0.74,0.9,0.9,0.74,0.41,0.23,0,0,0,0],
      [0,0,0,0,0.06,0.74,0.99,1,1,0.99,0.74,0.06,0,0,0,0],
      [0.06,0.26,0.35,0.44,0.37,0.9,1,1,1,1,0.9,0.37,0.44,0.35,0.26,0.06],
      [0.06,0.26,0.35,0.44,0.37,0.9,1,1,1,1,0.9,0.37,0.44,0.35,0.26,0.06],
      [0,0,0,0,0.06,0.74,0.99,1,1,0.99,0.74,0.06,0,0,0,0],
      [0,0,0,0,0.23,0.41,0.74,0.9,0.9,0.74,0.41,0.23,0,0,0,0],
      [0,0,0,0.19,0.76,0.23,0.06,0.37,0.37,0.06,0.23,0.76,0.19,0,0,0],
      [0,0,0.09,0.52,0.19,0,0,0.44,0.44,0,0,0.19,0.52,0.09,0,0],
      [0,0,0.04,0.09,0,0,0,0.35,0.35,0,0,0,0.09,0.04,0,0],
      [0,0,0,0,0,0,0,0.26,0.26,0,0,0,0,0,0,0],
      [0,0,0,0,0,0,0,0.06,0.06,0,0,0,0,0,0,0],
    ],
  };

  /// Dot-matrix mode labels (mostly 3x5 letters, 1 column gap).
  /// Bold dot-matrix mode labels: 4x5 letters (I is 3, M is 5 wide), 1 column gap.
  static const _labelFont = <ThemeMode, List<String>>{
    ThemeMode.dark: [
      '###...##..###..#..#',
      '#..#.#..#.#..#.#.#.',
      '#..#.####.###..##..',
      '#..#.#..#.#.#..#.#.',
      '###..#..#.#..#.#..#',
    ],
    ThemeMode.system: [
      '.###.#..#..###.####.####.#...#',
      '#....#..#.#.....##..#....##.##',
      '.##...##...##...##..###..#.#.#',
      '...#...#.....#..##..#....#...#',
      '###....#..###...##..####.#...#',
    ],
    ThemeMode.light: [
      '#....###..###.#..#.####',
      '#.....#..#....#..#..##.',
      '#.....#..#.##.####..##.',
      '#.....#..#..#.#..#..##.',
      '####.###..###.#..#..##.',
    ],
  };

  /// Seeded pseudo-random in [0, 1): stable across frames, fresh per tap.
  static double _rand(int id, int salt, double seed) => _frac(
      math.sin((id + 1) * 12.9898 + salt * 78.233 + seed * 37.719) * 43758.5453);

  static double _frac(double v) => v - v.floorToDouble();

  List<_Pixel> _pixels(ThemeMode m, Size size, double seed) {
    final glyph = _glyphs[m] ?? _glyphs[ThemeMode.system]!;
    final dot = _step * 0.8;
    final labelDot = _labelStep * 0.8;
    final originX = (size.width - _step * _grid) / 2;
    final pixels = <_Pixel>[];
    var id = 0;
    void add(int row, double x, double y, double s, double shade) {
      id += 1;
      final depth = row / _lastRow; // 0 at the top, 1 at the bottom
      pixels.add(_Pixel(
        row,
        x,
        y,
        s,
        shade,
        _rand(id, 1, seed) * _outRandomDelay + (1 - depth) * _outBottomBias,
        0.75 + _rand(id, 2, seed) * 0.6,
        (_rand(id, 3, seed) - 0.5) * 3,
        _inStart + _rand(id, 4, seed) * _inRandomDelay,
        0.8 + _rand(id, 5, seed) * 0.45,
        _rand(id, 6, seed) * 8,
      ));
    }

    for (var r = 0; r < _grid; r++) {
      for (var c = 0; c < _grid; c++) {
        final shade = glyph[r][c];
        if (shade <= 0.02) continue;
        add(r, originX + c * _step, _iconTop + r * _step, dot, shade);
      }
    }
    final font = _labelFont[m] ?? _labelFont[ThemeMode.system]!;
    final labelX = (size.width - font[0].length * _labelStep) / 2;
    for (var r = 0; r < font.length; r++) {
      for (var c = 0; c < font[r].length; c++) {
        if (font[r][c] != '#') continue;
        add(_grid + r, labelX + c * _labelStep + _labelStep * 0.1, _labelTop + r * _labelStep,
            labelDot, _labelShade);
      }
    }
    return pixels;
  }

  static double _clamp01(double v) => v.clamp(0.0, 1.0);
  static double _easeOutCubic(double p) => 1 - math.pow(1 - p, 3).toDouble();
  static double _easeOutQuad(double p) => 1 - (1 - p) * (1 - p);

  @override
  void paint(Canvas canvas, Size size) {
    final lightInk = dark;
    final target = lightInk ? Colors.white : const Color(0xFF15130E);
    final colorT = _easeOutCubic(_clamp01(colorFade.value));
    final color = Color.lerp(fromColor ?? target, target, colorT)!;
    final glow = lightInk && mode != ThemeMode.light;
    final elapsed = animation.value * totalMs;
    final animating =
        previous != mode && animation.value > 0 && animation.value < 1;

    final paint = Paint()..isAntiAlias = false;
    final glowPaint = Paint()
      ..maskFilter = const MaskFilter.blur(BlurStyle.normal, 1.6);

    void draw(_Pixel p, double x, double y, double alpha) {
      // Keep each pixel's base shade while resting and while falling.
      final a = (p.shade * alpha).clamp(0.0, 1.0);
      if (a <= 0.01) return;
      final rect = Rect.fromLTWH(x, y, p.size, p.size);
      if (glow) {
        glowPaint.color = color.withValues(alpha: 0.4 * a);
        canvas.drawRect(rect.inflate(0.3), glowPaint);
      }
      paint.color = color.withValues(alpha: a);
      canvas.drawRect(rect, paint);
    }

    final incoming = _pixels(mode, size, seed);
    if (!animating) {
      for (final p in incoming) {
        draw(p, p.x, p.y, 1);
      }
      return;
    }

    // Phase 1: old pixels (icon + label) let go bottom-first, fall and switch off.
    for (final p in _pixels(previous, size, seed + 17)) {
      final t = (elapsed - p.outDelay) / _outDuration;
      if (t < 0) {
        draw(p, p.x, p.y, 1);
        continue;
      }
      if (t >= 1) continue;
      final seconds = t * _outDuration / 1000;
      final y = p.y + 0.5 * _outGravity * p.outSpeed * seconds * seconds * 1.6;
      if (y > size.height) continue;
      draw(p, p.x + p.drift * t,
          y, 1 - _easeOutQuad(t) * 0.35 - t * t * 0.65);
    }

    // Phase 2: new pixels drop in from the top edge and settle with ease-out.
    for (final p in incoming) {
      final t = (elapsed - p.inDelay) / (_inDuration / p.inSpeed);
      if (t < 0) continue;
      if (t >= 1) {
        draw(p, p.x, p.y, 1);
        continue;
      }
      final distance =
          math.max(_inMinDistance, p.y + p.size + 2) + p.inLift;
      final y = p.y - distance * (1 - _easeOutCubic(t));
      draw(p, p.x, y, _easeOutQuad(_clamp01(t / 0.45)));
    }
  }

  @override
  bool shouldRepaint(covariant _SandPainter old) =>
      mode != old.mode ||
      previous != old.previous ||
      seed != old.seed ||
      dark != old.dark ||
      fromColor != old.fromColor;
}
