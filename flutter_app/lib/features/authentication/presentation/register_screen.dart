import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';

import '../../../app/app_stage.dart';
import '../../../core/utils/validators.dart';
import '../../../shared/widgets/common.dart';
import '../data/auth_repository.dart';
import 'auth_layout.dart';

class RegisterScreen extends StatefulWidget {
  const RegisterScreen({super.key});

  @override
  State<RegisterScreen> createState() => _RegisterScreenState();
}

class _RegisterScreenState extends State<RegisterScreen> {
  final _formKey = GlobalKey<FormState>();
  final _name = TextEditingController();
  final _email = TextEditingController();
  final _password = TextEditingController();
  final _confirm = TextEditingController();
  bool _obscure = true;

  @override
  void dispose() {
    for (final c in [_name, _email, _password, _confirm]) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) return;
    await runGuarded(
      context,
      () => context.read<AuthRepository>().register(name: _name.text, email: _email.text, password: _password.text),
    );
  }

  Future<void> _google() async {
    await runGuarded(context, () => context.read<AuthRepository>().signInWithGoogle());
  }

  @override
  Widget build(BuildContext context) {
    return AuthLayout(
      title: 'Create your account',
      subtitle: 'Record meetings and turn them into summaries and project plans.',
      footer: AuthFooter(
        prompt: 'Already have an account?',
        action: 'Sign in',
        onTap: () => context.go(AppRoutes.login),
      ),
      child: Form(
        key: _formKey,
        child: AutofillGroup(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              TextFormField(
                controller: _name,
                textCapitalization: TextCapitalization.words,
                autofillHints: const [AutofillHints.name],
                textInputAction: TextInputAction.next,
                decoration: authFieldDecoration(context, 'Full name', icon: Icons.person_outline_rounded),
                validator: (v) => Validators.required(v, field: 'Name') ?? Validators.maxLength(v, 100),
              ),
              const SizedBox(height: 16),
              TextFormField(
                controller: _email,
                keyboardType: TextInputType.emailAddress,
                autofillHints: const [AutofillHints.email],
                textInputAction: TextInputAction.next,
                decoration: authFieldDecoration(context, 'Work email', icon: Icons.mail_outline_rounded),
                validator: Validators.email,
              ),
              const SizedBox(height: 16),
              TextFormField(
                controller: _password,
                obscureText: _obscure,
                autofillHints: const [AutofillHints.newPassword],
                textInputAction: TextInputAction.next,
                decoration: authFieldDecoration(
                  context,
                  'Password',
                  icon: Icons.lock_outline_rounded,
                  helper: 'At least 8 characters',
                  suffix: authVisibilityToggle(
                    obscured: _obscure,
                    onPressed: () => setState(() => _obscure = !_obscure),
                  ),
                ),
                validator: Validators.password,
              ),
              const SizedBox(height: 16),
              TextFormField(
                controller: _confirm,
                obscureText: _obscure,
                textInputAction: TextInputAction.done,
                onFieldSubmitted: (_) => _submit(),
                decoration: authFieldDecoration(
                  context,
                  'Confirm password',
                  icon: Icons.lock_outline_rounded,
                  suffix: authVisibilityToggle(
                    obscured: _obscure,
                    onPressed: () => setState(() => _obscure = !_obscure),
                  ),
                ),
                validator: (v) => v != _password.text ? 'Passwords do not match' : null,
              ),
              const SizedBox(height: 28),
              AuthButton(label: 'Create account', onPressed: _submit),
              const SizedBox(height: 24),
              AuthGoogleSection(onPressed: _google),
            ],
          ),
        ),
      ),
    );
  }
}
