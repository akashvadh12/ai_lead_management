import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';

import '../../../app/app_stage.dart';
import '../../../shared/widgets/common.dart';
import '../data/organization_repository.dart';
import 'organization_form.dart';
import 'organization_cubit.dart';

class CreateOrganizationScreen extends StatefulWidget {
  const CreateOrganizationScreen({super.key});

  @override
  State<CreateOrganizationScreen> createState() => _CreateOrganizationScreenState();
}

class _CreateOrganizationScreenState extends State<CreateOrganizationScreen> {
  final _formKey = GlobalKey<FormState>();
  final _controllers = OrganizationFormControllers();

  @override
  void dispose() {
    _controllers.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) return;
    String? orgId;
    final ok = await runGuarded(context, () async {
      orgId = await context.read<OrganizationRepository>().createOrganization(
            name: _controllers.name.text,
            industry: _controllers.industry.text,
            website: _controllers.website.text,
            phone: _controllers.phone.text,
            address: _controllers.address.text,
            description: _controllers.description.text,
          );
    });
    if (!ok || orgId == null) return;
    if (!mounted) return;
    final organizations = context.read<OrganizationCubit>();
    await organizations.select(orgId);
    await organizations.waitUntilActive(orgId!);
    if (mounted) context.go(AppRoutes.home);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Create organization')),
      body: Form(
        key: _formKey,
        child: ContentWidth(
          child: ListView(
            padding: const EdgeInsets.all(16),
            children: [
              Text(
                'You will be the owner of this workspace. You can invite your team after it is created.',
                style: Theme.of(context).textTheme.bodyMedium,
              ),
              const SizedBox(height: 20),
              OrganizationFormFields(controllers: _controllers),
              const SizedBox(height: 24),
              BusyButton(label: 'Create organization', icon: Icons.check, onPressed: _submit),
            ],
          ),
        ),
      ),
    );
  }
}
