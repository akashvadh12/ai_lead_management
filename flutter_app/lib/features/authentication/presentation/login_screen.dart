import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';

import '../../../app/app_config.dart';
import '../../../app/app_stage.dart';
import '../../../core/utils/validators.dart';
import '../../../shared/widgets/common.dart';
import '../data/auth_repository.dart';
import 'auth_layout.dart';

class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key});

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _formKey = GlobalKey<FormState>();
  final _email = TextEditingController();
  final _password = TextEditingController();
  bool _obscure = true;

  @override
  void dispose() {
    _email.dispose();
    _password.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) return;
    await runGuarded(
      context,
      () => context.read<AuthRepository>().signIn(email: _email.text, password: _password.text),
    );
    // Navigation happens automatically through the router redirect.
  }

  Future<void> _google() async {
    await runGuarded(context, () => context.read<AuthRepository>().signInWithGoogle());
  }

  @override
  Widget build(BuildContext context) {
    return AuthLayout(
      title: 'Welcome back',
      subtitle: 'Sign in to your ${AppConfig.appName} workspace.',
      footer: AuthFooter(
        prompt: "Don't have an account?",
        action: 'Sign up',
        onTap: () => context.go(AppRoutes.register),
      ),
      child: Form(
        key: _formKey,
        child: AutofillGroup(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              TextFormField(
                key: const Key('login-email'),
                controller: _email,
                keyboardType: TextInputType.emailAddress,
                autofillHints: const [AutofillHints.email],
                textInputAction: TextInputAction.next,
                decoration: authFieldDecoration(context, 'Email', icon: Icons.mail_outline_rounded),
                validator: Validators.email,
              ),
              const SizedBox(height: 16),
              TextFormField(
                key: const Key('login-password'),
                controller: _password,
                obscureText: _obscure,
                autofillHints: const [AutofillHints.password],
                textInputAction: TextInputAction.done,
                onFieldSubmitted: (_) => _submit(),
                decoration: authFieldDecoration(
                  context,
                  'Password',
                  icon: Icons.lock_outline_rounded,
                  suffix: authVisibilityToggle(
                    obscured: _obscure,
                    onPressed: () => setState(() => _obscure = !_obscure),
                  ),
                ),
                validator: (v) => Validators.required(v, field: 'Password'),
              ),
              Align(
                alignment: Alignment.centerRight,
                child: TextButton(
                  style: TextButton.styleFrom(padding: const EdgeInsets.symmetric(horizontal: 4)),
                  onPressed: () => context.push(AppRoutes.forgotPassword),
                  child: const Text('Forgot password?'),
                ),
              ),
              const SizedBox(height: 8),
              AuthButton(key: const Key('login-submit'), label: 'Sign in', onPressed: _submit),
              const SizedBox(height: 24),
              AuthGoogleSection(onPressed: _google),
            ],
          ),
        ),
      ),
    );
  }
}
