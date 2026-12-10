import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../../core/permissions/app_permissions.dart';
import '../../../core/utils/validators.dart';
import '../../../shared/widgets/common.dart';
import '../../organizations/presentation/organization_cubit.dart';
import '../data/team_repository.dart';

/// Invite by email. The invitee sees the invitation after signing in with that
/// (verified) email address. Returns true if an invitation was created.
Future<bool> showInviteMemberDialog(BuildContext context) async {
  final result = await showDialog<bool>(context: context, builder: (_) => const _InviteMemberDialog());
  return result ?? false;
}

class _InviteMemberDialog extends StatefulWidget {
  const _InviteMemberDialog();

  @override
  State<_InviteMemberDialog> createState() => _InviteMemberDialogState();
}

class _InviteMemberDialogState extends State<_InviteMemberDialog> {
  final _formKey = GlobalKey<FormState>();
  final _email = TextEditingController();
  OrgRole? _role;

  @override
  void dispose() {
    _email.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final orgState = context.read<OrganizationCubit>().state;
    final roles = orgState.permissions.assignableRoles;
    _role ??= roles.contains(OrgRole.sales) ? OrgRole.sales : (roles.isNotEmpty ? roles.last : null);
    return AlertDialog(
      title: const Text('Invite member'),
      content: Form(
        key: _formKey,
        child: SizedBox(
          width: 400,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextFormField(
                controller: _email,
                autofocus: true,
                keyboardType: TextInputType.emailAddress,
                decoration: const InputDecoration(labelText: 'Email address', prefixIcon: Icon(Icons.mail_outline, size: 20)),
                validator: Validators.email,
              ),
              const SizedBox(height: 16),
              DropdownButtonFormField<OrgRole>(
                initialValue: _role,
                decoration: const InputDecoration(labelText: 'Role'),
                items: [for (final r in roles) DropdownMenuItem(value: r, child: Text(r.label))],
                onChanged: (r) => setState(() => _role = r),
                validator: (r) => r == null ? 'Choose a role' : null,
              ),
              const SizedBox(height: 12),
              Text(
                'They will see the invitation after signing in with this email. '
                'Invitations expire after 7 days.',
                style: Theme.of(context).textTheme.bodySmall,
              ),
            ],
          ),
        ),
      ),
      actions: [
        TextButton(onPressed: () => Navigator.of(context).pop(false), child: const Text('Cancel')),
        BusyButton(
          compact: true,
          label: 'Send invite',
          onPressed: roles.isEmpty
              ? null
              : () async {
                  if (!_formKey.currentState!.validate()) return;
                  final ok = await runGuarded(
                    context,
                    () => context.read<TeamRepository>().inviteMember(
                          orgId: orgState.orgId,
                          email: _email.text,
                          role: _role!,
                        ),
                    successMessage: 'Invitation created for ${_email.text.trim()}',
                  );
                  if (ok && context.mounted) Navigator.of(context).pop(true);
                },
        ),
      ],
    );
  }
}
