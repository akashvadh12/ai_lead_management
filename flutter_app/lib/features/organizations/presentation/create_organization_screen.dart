import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';

import '../../../app/app_stage.dart';
import '../../../shared/widgets/common.dart';
import '../data/organization_repository.dart';
import '../../../core/utils/validators.dart';
import 'organization_cubit.dart';

class CreateOrganizationScreen extends StatefulWidget {
  const CreateOrganizationScreen({super.key});

  @override
  State<CreateOrganizationScreen> createState() => _CreateOrganizationScreenState();
}

class _CreateOrganizationScreenState extends State<CreateOrganizationScreen> {
  final _formKey = GlobalKey<FormState>();
  final _name = TextEditingController();
  bool _submitting = false;

  @override
  void dispose() {
    _name.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (_submitting) return;
    if (!_formKey.currentState!.validate()) return;
    setState(() => _submitting = true);
    try {
      String? orgId;
      final ok = await runGuarded(context, () async {
        orgId = await context.read<OrganizationRepository>().createOrganization(
          name: _name.text,
        );
      });
      if (!ok || orgId == null) return;
      if (!mounted) return;
      final organizations = context.read<OrganizationCubit>();
      await organizations.select(orgId);
      await organizations.waitUntilActive(orgId!);
      if (mounted) context.go(AppRoutes.home);
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Create organization')),
      body: Form(
        key: _formKey,
        child: AppFormBody(
          children: [
            const PageHeader(
              title: 'Name your workspace',
              subtitle: 'This is how your team will see it. You can add more details later in settings.',
            ),
            const SizedBox(height: 8),
            TextFormField(
              controller: _name,
              autofocus: true,
              enabled: !_submitting,
              textCapitalization: TextCapitalization.words,
              textInputAction: TextInputAction.done,
              onFieldSubmitted: (_) => _submit(),
              decoration: const InputDecoration(labelText: 'Organization name', prefixIcon: Icon(Icons.apartment, size: 20)),
              validator: (v) => Validators.required(v, field: 'Organization name'),
            ),
            const SizedBox(height: 24),
            AppButton.primary(
              label: 'Create organization',
              icon: Icons.check_rounded,
              loading: _submitting,
              onPressed: _submitting ? null : _submit,
            ),
          ],
        ),
      ),
    );
  }
}
