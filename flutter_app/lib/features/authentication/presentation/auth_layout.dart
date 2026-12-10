import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../../app/app_config.dart';
import '../../../app/theme/app_palette.dart';
import '../../../app/theme/system_bars.dart';

const _authGradient = AppPalette.logoGradient;

/// Shared scaffold for the authentication screens: a logo-gradient header with
/// the brand mark and title, and a rounded sheet below holding the form and a
/// footer link.
class AuthLayout extends StatelessWidget {
  const AuthLayout({
    super.key,
    required this.title,
    this.subtitle,
    required this.child,
    this.footer,
    this.showBack = false,
  });

  final String title;
  final String? subtitle;
  final Widget child;
  final Widget? footer;
  final bool showBack;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final sheetColor = theme.colorScheme.surface;
    final screenHeight = MediaQuery.sizeOf(context).height;
    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: systemBarsFor(theme.colorScheme, background: sheetColor, lightStatusIcons: true),
      child: Scaffold(
        backgroundColor: sheetColor,
        body: Stack(
          children: [
            // Fixed gradient backdrop; the sheet's rounded corners reveal it.
            Positioned(
              top: 0,
              left: 0,
              right: 0,
              height: screenHeight * 0.56,
              child: const DecoratedBox(
                decoration: BoxDecoration(gradient: _authGradient),
                child: Stack(
                  children: [
                    Positioned(
                      right: -60,
                      top: -50,
                      child: _Circle(size: 190, alpha: 0.10),
                    ),
                    Positioned(
                      left: -70,
                      top: 150,
                      child: _Circle(size: 150, alpha: 0.07),
                    ),
                  ],
                ),
              ),
            ),
            CustomScrollView(
              slivers: [
                SliverToBoxAdapter(
                  child: SafeArea(
                    bottom: false,
                    child: Center(
                      child: ConstrainedBox(
                        constraints: const BoxConstraints(maxWidth: 440),
                        child: Padding(
                          padding: const EdgeInsets.fromLTRB(32, 40, 32, 64),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              if (showBack)
                                IconButton(
                                  tooltip: 'Back',
                                  padding: EdgeInsets.zero,
                                  alignment: Alignment.centerLeft,
                                  color: Colors.white,
                                  icon: const Icon(Icons.arrow_back_rounded),
                                  onPressed: () =>
                                      Navigator.of(context).maybePop(),
                                )
                              else
                                const SizedBox(height: 8),
                              const SizedBox(height: 8),
                              Row(
                                crossAxisAlignment: CrossAxisAlignment.center,
                                children: [
                                  const AuthLogo(),
                                  const SizedBox(width: 18),
                                  Expanded(
                                    child: Text(
                                      title,
                                      style: theme.textTheme.headlineLarge
                                          ?.copyWith(
                                            color: Colors.white,
                                            fontWeight: FontWeight.w700,
                                            height: 1.15,
                                          ),
                                    ),
                                  ),
                                ],
                              ),
                              if (subtitle != null) ...[
                                const SizedBox(height: 14),
                                Text(
                                  subtitle!,
                                  style: theme.textTheme.bodyMedium?.copyWith(
                                    color: Colors.white.withValues(alpha: 0.9),
                                  ),
                                ),
                              ],
                            ],
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
                SliverLayoutBuilder(
                  builder: (context, constraints) => SliverToBoxAdapter(
                    child: ConstrainedBox(
                      constraints: BoxConstraints(
                        minHeight: constraints.remainingPaintExtent,
                      ),
                      child: DecoratedBox(
                        decoration: BoxDecoration(
                          color: sheetColor,
                          borderRadius: const BorderRadius.vertical(
                            top: Radius.circular(36),
                          ),
                        ),
                        child: Center(
                          child: ConstrainedBox(
                            constraints: const BoxConstraints(maxWidth: 440),
                            child: Padding(
                              padding: EdgeInsets.fromLTRB(
                                32,
                                28,
                                32,
                                28 + MediaQuery.paddingOf(context).bottom,
                              ),
                              child: Column(
                                mainAxisSize: MainAxisSize.min,
                                crossAxisAlignment: CrossAxisAlignment.stretch,
                                children: [
                                  child,
                                  if (footer != null) ...[
                                    const SizedBox(height: 20),
                                    footer!,
                                  ],
                                ],
                              ),
                            ),
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

/// The Resiliencesoft mark on its own black tile, like the app icon.
class AuthLogo extends StatelessWidget {
  const AuthLogo({super.key, this.size = 84});
  final double size;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      label: AppConfig.appName,
      image: true,
      child: Container(
        width: size,
        height: size,
        padding: EdgeInsets.all(size * 0.14),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(size * 0.28),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withValues(alpha: 0.22),
              blurRadius: 18,
              offset: const Offset(0, 8),
            ),
          ],
        ),
        child: Image.asset(
          'assets/logo.png',
          cacheWidth: (size * MediaQuery.devicePixelRatioOf(context)).round().clamp(1, 512),
          cacheHeight: (size * MediaQuery.devicePixelRatioOf(context)).round().clamp(1, 512),
          filterQuality: FilterQuality.medium,
          fit: BoxFit.contain,
        ),
      ),
    );
  }
}

class _Circle extends StatelessWidget {
  const _Circle({required this.size, required this.alpha});
  final double size;
  final double alpha;

  @override
  Widget build(BuildContext context) => Container(
    width: size,
    height: size,
    decoration: BoxDecoration(
      shape: BoxShape.circle,
      color: Colors.white.withValues(alpha: alpha),
    ),
  );
}

/// Underline-style field: coloured label above the value, no box or icon.
InputDecoration authFieldDecoration(
  BuildContext context,
  String label, {
  Widget? suffix,
  String? helper,
}) {
  final scheme = Theme.of(context).colorScheme;
  final line = UnderlineInputBorder(
    borderSide: BorderSide(color: scheme.outline),
  );
  return InputDecoration(
    labelText: label,
    helperText: helper,
    suffixIcon: suffix,
    filled: false,
    floatingLabelBehavior: FloatingLabelBehavior.always,
    labelStyle: TextStyle(
      color: scheme.primary,
      fontWeight: FontWeight.w500,
      fontSize: 16,
    ),
    floatingLabelStyle: TextStyle(
      color: scheme.primary,
      fontWeight: FontWeight.w500,
    ),
    isDense: true,
    contentPadding: const EdgeInsets.fromLTRB(0, 8, 0, 8),
    border: line,
    enabledBorder: line,
    focusedBorder: UnderlineInputBorder(
      borderSide: BorderSide(color: scheme.primary, width: 2),
    ),
    errorBorder: UnderlineInputBorder(
      borderSide: BorderSide(color: scheme.error),
    ),
    focusedErrorBorder: UnderlineInputBorder(
      borderSide: BorderSide(color: scheme.error, width: 2),
    ),
  );
}

/// Show/hide toggle for password fields.
Widget authVisibilityToggle({
  required bool obscured,
  required VoidCallback onPressed,
}) => IconButton(
  tooltip: obscured ? 'Show password' : 'Hide password',
  icon: Icon(
    obscured ? Icons.visibility_off_outlined : Icons.visibility_outlined,
  ),
  onPressed: onPressed,
);

/// Full-width gradient pill button with a busy spinner.
class AuthButton extends StatefulWidget {
  const AuthButton({super.key, required this.label, required this.onPressed});

  final String label;
  final Future<void> Function() onPressed;

  @override
  State<AuthButton> createState() => _AuthButtonState();
}

class _AuthButtonState extends State<AuthButton> {
  bool _busy = false;

  Future<void> _handle() async {
    if (_busy) return;
    setState(() => _busy = true);
    try {
      await widget.onPressed();
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Semantics(
      button: true,
      label: widget.label,
      child: Material(
        color: Colors.transparent,
        child: Ink(
          height: 56,
          decoration: const BoxDecoration(
            gradient: AppPalette.actionGradient,
            borderRadius: BorderRadius.all(Radius.circular(28)),
          ),
          child: InkWell(
            borderRadius: BorderRadius.circular(28),
            onTap: _busy ? null : _handle,
            child: Center(
              child: _busy
                  ? const SizedBox(
                      width: 22,
                      height: 22,
                      child: CircularProgressIndicator(
                        strokeWidth: 2.4,
                        color: Colors.white,
                      ),
                    )
                  : Text(
                      widget.label.toUpperCase(),
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 17,
                        fontWeight: FontWeight.w600,
                        letterSpacing: 0.8,
                      ),
                    ),
            ),
          ),
        ),
      ),
    );
  }
}

/// "Don't have account? **Sign up**" as one centred row with a 48dp tap target.
class AuthFooter extends StatelessWidget {
  const AuthFooter({
    super.key,
    required this.prompt,
    required this.action,
    required this.onTap,
  });

  final String prompt;
  final String action;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Center(
      child: Wrap(
        alignment: WrapAlignment.center,
        crossAxisAlignment: WrapCrossAlignment.center,
        children: [
          Text(
            prompt,
            style: theme.textTheme.bodyMedium?.copyWith(
              color: theme.colorScheme.onSurfaceVariant,
            ),
          ),
          TextButton(
            onPressed: onTap,
            style: TextButton.styleFrom(
              minimumSize: const Size(48, 48),
              padding: const EdgeInsets.symmetric(horizontal: 8),
            ),
            child: Text(
              action,
              style: theme.textTheme.titleMedium?.copyWith(
                fontWeight: FontWeight.w700,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// "or" divider followed by a Google sign-in button.
class AuthGoogleSection extends StatefulWidget {
  const AuthGoogleSection({super.key, required this.onPressed});

  final Future<void> Function() onPressed;

  @override
  State<AuthGoogleSection> createState() => _AuthGoogleSectionState();
}

class _AuthGoogleSectionState extends State<AuthGoogleSection> {
  bool _busy = false;

  Future<void> _handle() async {
    if (_busy) return;
    setState(() => _busy = true);
    try {
      await widget.onPressed();
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          children: [
            const Expanded(child: Divider()),
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 14),
              child: Text('or', style: theme.textTheme.bodySmall),
            ),
            const Expanded(child: Divider()),
          ],
        ),
        const SizedBox(height: 16),
        OutlinedButton(
          key: const Key('google-sign-in'),
          onPressed: _busy ? null : _handle,
          style: OutlinedButton.styleFrom(
            minimumSize: const Size(0, 54),
            shape: const StadiumBorder(),
          ),
          child: _busy
              ? const SizedBox(
                  width: 20,
                  height: 20,
                  child: CircularProgressIndicator(strokeWidth: 2.4),
                )
              : Row(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    Container(
                      width: 24,
                      height: 24,
                      alignment: Alignment.center,
                      decoration: const BoxDecoration(
                        color: Colors.white,
                        shape: BoxShape.circle,
                      ),
                      child: const Text(
                        'G',
                        style: TextStyle(
                          color: Color(0xFF4285F4),
                          fontWeight: FontWeight.w800,
                          fontSize: 16,
                          height: 1,
                        ),
                      ),
                    ),
                    const SizedBox(width: 12),
                    const Text('Continue with Google'),
                  ],
                ),
        ),
      ],
    );
  }
}
