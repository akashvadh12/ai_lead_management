import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';

import '../../../app/app_stage.dart';
import '../../../core/utils/validators.dart';
import '../../../shared/widgets/common.dart';
import '../data/auth_repository.dart';
import 'auth_layout.dart';

class ForgotPasswordScreen extends StatefulWidget {
  const ForgotPasswordScreen({super.key});

  @override
  State<ForgotPasswordScreen> createState() => _ForgotPasswordScreenState();
}

class _ForgotPasswordScreenState extends State<ForgotPasswordScreen> {
  final _formKey = GlobalKey<FormState>();
  final _email = TextEditingController();
  bool _sent = false;

  @override
  void dispose() {
    _email.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) return;
    final ok = await runGuarded(context, () => context.read<AuthRepository>().sendPasswordReset(_email.text));
    if (ok && mounted) setState(() => _sent = true);
  }

  @override
  Widget build(BuildContext context) {
    return AuthLayout(
      title: 'Reset password',
      subtitle: _sent
          ? 'If an account exists for ${_email.text.trim()}, a reset link is on its way. Check your inbox and spam folder.'
          : 'Enter your account email and we will send you a reset link.',
      showBack: true,
      child: Form(
        key: _formKey,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            if (!_sent) ...[
              TextFormField(
                controller: _email,
                keyboardType: TextInputType.emailAddress,
                decoration: authFieldDecoration(context, 'Email', icon: Icons.mail_outline_rounded),
                textInputAction: TextInputAction.done,
                autofillHints: const [AutofillHints.email],
                validator: Validators.email,
                onFieldSubmitted: (_) => _submit(),
              ),
              const SizedBox(height: 24),
              BusyButton(label: 'Send reset link', onPressed: _submit),
              const SizedBox(height: 8),
              AppButton.text(label: 'Back to sign in', onPressed: () => context.go(AppRoutes.login), expand: true),
            ] else ...[
              const InfoBanner(
                icon: Icons.mark_email_read_outlined,
                title: 'Check your inbox',
                message: 'The link expires after a while. If it does not arrive, check spam or try again.',
              ),
              const SizedBox(height: 24),
              AppButton.primary(label: 'Back to sign in', onPressed: () => context.go(AppRoutes.login)),
            ],
          ],
        ),
      ),
    );
  }
}
