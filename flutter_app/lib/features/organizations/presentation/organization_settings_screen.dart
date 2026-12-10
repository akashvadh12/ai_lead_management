import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import '../../../shared/widgets/scroll_padding.dart';

import '../../../core/permissions/app_permissions.dart';
import '../../../core/utils/formatters.dart';
import '../../../shared/widgets/common.dart';
import '../../../shared/widgets/state_views.dart';
import '../data/organization_repository.dart';
import '../domain/organization.dart';
import 'organization_form.dart';
import 'organization_cubit.dart';

class OrganizationSettingsScreen extends StatelessWidget {
  const OrganizationSettingsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final org = context.select<OrganizationCubit, Organization?>(
      (c) => c.state.organization,
    );
    return Scaffold(
      appBar: AppBar(title: const Text('Organization settings')),
      body: org == null
          ? const LoadingView()
          : _OrganizationSettingsForm(key: ValueKey(org.id), organization: org),
    );
  }
}

class _OrganizationSettingsForm extends StatefulWidget {
  const _OrganizationSettingsForm({super.key, required this.organization});
  final Organization organization;

  @override
  State<_OrganizationSettingsForm> createState() =>
      _OrganizationSettingsFormState();
}

class _OrganizationSettingsFormState extends State<_OrganizationSettingsForm> {
  final _formKey = GlobalKey<FormState>();
  late final OrganizationFormControllers _controllers;

  @override
  void initState() {
    super.initState();
    final o = widget.organization;
    _controllers = OrganizationFormControllers(
      name: o.name,
      industry: o.industry,
      website: o.website,
      phone: o.phone,
      address: o.address,
      description: o.description,
    );
  }

  @override
  void dispose() {
    _controllers.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    if (!_formKey.currentState!.validate()) return;
    final uid = context.read<OrganizationCubit>().state.uid;
    if (uid == null) return;
    await runGuarded(
      context,
      () => context.read<OrganizationRepository>().updateProfile(
        orgId: widget.organization.id,
        uid: uid,
        name: _controllers.name.text,
        industry: _controllers.industry.text,
        website: _controllers.website.text,
        phone: _controllers.phone.text,
        address: _controllers.address.text,
        description: _controllers.description.text,
      ),
      successMessage: 'Organization updated',
    );
  }

  @override
  Widget build(BuildContext context) {
    final canEdit = context.select<OrganizationCubit, bool>(
      (c) => c.state.permissions.can(AppPermission.organizationManage),
    );
    final org = widget.organization;
    return Form(
      key: _formKey,
      child: ContentWidth(
        child: ListView(
          padding: scrollPadding(context, const EdgeInsets.all(16)),
          children: [
            SectionCard(
              title: 'Workspace',
              child: Column(
                children: [
                  InfoRow(
                    icon: Icons.tag,
                    label: 'Workspace ID',
                    value: org.slug,
                  ),
                  InfoRow(
                    icon: Icons.workspace_premium_outlined,
                    label: 'Plan',
                    value: org.plan.toUpperCase(),
                  ),
                  InfoRow(
                    icon: Icons.group_outlined,
                    label: 'Members (usage limit)',
                    value:
                        '${org.memberCount}${org.maxMembers != null ? ' / ${org.maxMembers}' : ''}',
                  ),
                  InfoRow(
                    icon: Icons.event_outlined,
                    label: 'Created',
                    value: Formatters.date(org.createdAt),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 16),
            if (!canEdit)
              Padding(
                padding: const EdgeInsets.only(bottom: 12),
                child: Text(
                  'Only members with the "Edit organization profile" permission can change these details.',
                  style: Theme.of(context).textTheme.bodySmall,
                ),
              ),
            OrganizationFormFields(controllers: _controllers, enabled: canEdit),
            const SizedBox(height: 24),
            if (canEdit)
              BusyButton(
                label: 'Save changes',
                icon: Icons.save_outlined,
                onPressed: _save,
              ),
            const SizedBox(height: 16),
            Text(
              'Logo upload, workspace settings and billing arrive in a later phase.',
              style: Theme.of(context).textTheme.bodySmall,
              textAlign: TextAlign.center,
            ),
          ],
        ),
      ),
    );
  }
}
