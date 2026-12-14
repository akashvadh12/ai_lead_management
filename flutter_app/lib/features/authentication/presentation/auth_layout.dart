import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../../app/app_config.dart';
import '../../../app/theme/app_tokens.dart';
import '../../../app/theme/system_bars.dart';
import '../../../shared/widgets/app_button.dart';

/// Shared scaffold for the authentication screens.
///
/// Classic, centred layout: brand mark, title and subtitle, then the form and
/// a footer link. On phones it fills a white page; on tablets / web the form
/// sits in a bordered card on the grey page background. Scrolls with the
/// keyboard and respects the safe area.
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
    final scheme = theme.colorScheme;
    final wide = MediaQuery.sizeOf(context).width >= 600;
    final pageColor = wide ? theme.scaffoldBackgroundColor : (theme.cardTheme.color ?? scheme.surface);

    final content = Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        const Align(alignment: Alignment.centerLeft, child: AuthLogo(size: 56)),
        const SizedBox(height: AppSpacing.xl),
        Text(title, style: theme.textTheme.headlineMedium),
        if (subtitle != null) ...[
          const SizedBox(height: AppSpacing.xs),
          Text(subtitle!, style: theme.textTheme.bodyMedium?.copyWith(color: scheme.onSurfaceVariant, fontSize: 15)),
        ],
        const SizedBox(height: AppSpacing.xxl),
        child,
        if (footer != null) ...[const SizedBox(height: AppSpacing.lg), footer!],
      ],
    );

    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: systemBarsFor(scheme, background: pageColor),
      child: Scaffold(
        backgroundColor: pageColor,
        appBar: showBack
            ? AppBar(
                backgroundColor: pageColor,
                shape: const Border(),
                leading: IconButton(
                  tooltip: 'Back',
                  icon: const Icon(Icons.arrow_back_rounded),
                  onPressed: () => Navigator.of(context).maybePop(),
                ),
              )
            : null,
        body: SafeArea(
          child: LayoutBuilder(
            builder: (context, constraints) => SingleChildScrollView(
              keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
              padding: EdgeInsets.symmetric(
                horizontal: AppSpacing.xl,
                vertical: showBack ? AppSpacing.xs : AppSpacing.xxl,
              ),
              child: ConstrainedBox(
                constraints: BoxConstraints(
                  minHeight: (constraints.maxHeight - (showBack ? AppSpacing.md : AppSpacing.xxl * 2)).clamp(
                    0,
                    double.infinity,
                  ),
                ),
                child: Align(
                  alignment: wide ? Alignment.center : Alignment.topCenter,
                  child: ConstrainedBox(
                    constraints: const BoxConstraints(maxWidth: AppSizes.authMaxWidth),
                    child: wide
                        ? Card(
                            child: Padding(padding: const EdgeInsets.all(AppSpacing.xxl), child: content),
                          )
                        : content,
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

/// The Resiliencesoft mark on a bordered white tile, like the app icon.
class AuthLogo extends StatelessWidget {
  const AuthLogo({super.key, this.size = 56});
  final double size;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final px = (size * MediaQuery.devicePixelRatioOf(context)).round().clamp(1, 512);
    return Semantics(
      label: AppConfig.appName,
      image: true,
      child: Container(
        width: size,
        height: size,
        padding: EdgeInsets.all(size * 0.16),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(size * 0.26),
          border: Border.all(color: scheme.outlineVariant),
        ),
        child: Image.asset(
          'assets/logo.png',
          cacheWidth: px,
          cacheHeight: px,
          filterQuality: FilterQuality.medium,
          fit: BoxFit.contain,
        ),
      ),
    );
  }
}

/// Standard outlined field decoration for the auth forms (same look as every
/// other form in the app, from the theme).
InputDecoration authFieldDecoration(
  BuildContext context,
  String label, {
  Widget? suffix,
  String? helper,
  IconData? icon,
}) {
  return InputDecoration(
    labelText: label,
    helperText: helper,
    prefixIcon: icon == null ? null : Icon(icon, size: AppSizes.icon),
    suffixIcon: suffix,
  );
}

/// Show/hide toggle for password fields.
Widget authVisibilityToggle({required bool obscured, required VoidCallback onPressed}) => IconButton(
  tooltip: obscured ? 'Show password' : 'Hide password',
  icon: Icon(obscured ? Icons.visibility_off_outlined : Icons.visibility_outlined, size: AppSizes.icon),
  onPressed: onPressed,
);

/// Full-width primary button with a busy spinner.
class AuthButton extends StatelessWidget {
  const AuthButton({super.key, required this.label, required this.onPressed});

  final String label;
  final Future<void> Function() onPressed;

  @override
  Widget build(BuildContext context) => AppButton.primary(label: label, onPressed: onPressed);
}

/// "Don't have an account? **Sign up**" as one centred row with a 48dp tap target.
class AuthFooter extends StatelessWidget {
  const AuthFooter({super.key, required this.prompt, required this.action, required this.onTap});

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
          Text(prompt, style: theme.textTheme.bodyMedium?.copyWith(color: theme.colorScheme.onSurfaceVariant)),
          TextButton(
            onPressed: onTap,
            style: TextButton.styleFrom(
              minimumSize: const Size(48, 48),
              padding: const EdgeInsets.symmetric(horizontal: AppSpacing.xs),
            ),
            child: Text(action),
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
              padding: const EdgeInsets.symmetric(horizontal: AppSpacing.sm),
              child: Text('or', style: theme.textTheme.bodySmall),
            ),
            const Expanded(child: Divider()),
          ],
        ),
        const SizedBox(height: AppSpacing.lg),
        OutlinedButton(
          key: const Key('google-sign-in'),
          onPressed: _busy ? () {} : _handle,
          child: _busy
              ? SizedBox(
                  width: 20,
                  height: 20,
                  child: CircularProgressIndicator(strokeWidth: 2.2, color: theme.colorScheme.primary),
                )
              : const Row(
                  mainAxisSize: MainAxisSize.min,
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    Text(
                      'G',
                      style: TextStyle(color: Color(0xFF4285F4), fontWeight: FontWeight.w800, fontSize: 18, height: 1),
                    ),
                    SizedBox(width: AppSpacing.sm),
                    Flexible(child: Text('Continue with Google', overflow: TextOverflow.ellipsis)),
                  ],
                ),
        ),
      ],
    );
  }
}
