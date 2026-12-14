import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../../shared/widgets/common.dart';
import '../data/auth_repository.dart';
import 'auth_layout.dart';
import 'session_cubit.dart';

class VerifyEmailScreen extends StatefulWidget {
  const VerifyEmailScreen({super.key});

  @override
  State<VerifyEmailScreen> createState() => _VerifyEmailScreenState();
}

class _VerifyEmailScreenState extends State<VerifyEmailScreen> {
  Timer? _poll;
  DateTime? _lastSent;

  @override
  void initState() {
    super.initState();
    // Check periodically so the user moves on as soon as they click the link.
    _poll = Timer.periodic(const Duration(seconds: 5), (_) => _check(silent: true));
  }

  @override
  void dispose() {
    _poll?.cancel();
    super.dispose();
  }

  Future<void> _check({bool silent = false}) async {
    try {
      final verified = await context.read<SessionCubit>().refreshVerification();
      if (!verified && !silent && mounted) {
        showSnack(context, 'Email not verified yet. Open the link we sent you.');
      }
    } catch (error) {
      if (!silent && mounted) showSnack(context, 'Could not check verification status.', isError: true);
    }
  }

  Future<void> _resend() async {
    if (_lastSent != null && DateTime.now().difference(_lastSent!) < const Duration(seconds: 60)) {
      showSnack(context, 'Please wait a minute before requesting another email.');
      return;
    }
    final ok = await runGuarded(
      context,
      () => context.read<AuthRepository>().resendVerification(),
      successMessage: 'Verification email sent.',
    );
    if (ok) _lastSent = DateTime.now();
  }

  @override
  Widget build(BuildContext context) {
    final email = context.select<SessionCubit, String?>((c) => c.state.email) ?? 'your email';
    return AuthLayout(
      title: 'Verify your email',
      subtitle: 'We sent a verification link to $email. Check your spam or promotions folder if it is missing. Open the link, then come back here.',
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          const InfoBanner(
            icon: Icons.mark_email_unread_outlined,
            title: 'Check your inbox',
            message:
                'This page updates automatically once your email is verified. Check spam if you cannot find the email.',
          ),
          const SizedBox(height: 24),
          BusyButton(label: "I've verified my email", icon: Icons.check_circle_outline, onPressed: _check),
          const SizedBox(height: 12),
          BusyButton(label: 'Resend email', icon: Icons.refresh, outlined: true, onPressed: _resend),
          const SizedBox(height: 12),
          AppButton.text(
            label: 'Use a different account',
            expand: true,
            onPressed: () => context.read<SessionCubit>().signOut(),
          ),
        ],
      ),
    );
  }
}
