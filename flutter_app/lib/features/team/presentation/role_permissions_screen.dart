import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../../shared/widgets/scroll_padding.dart';

import '../../../app/app_config.dart';
import '../../../core/permissions/app_permissions.dart';
import '../../../shared/widgets/common.dart';
import '../../../shared/widgets/state_views.dart';
import '../../organizations/domain/organization.dart';
import '../../organizations/presentation/organization_cubit.dart';
import '../data/team_repository.dart';

/// Shows each role's permission set and lets members with `roles.manage`
/// configure roles below their own. Saving calls `updateRolePermissions`,
/// which also recomputes the permissions of every member with that role.
class RolePermissionsScreen extends StatelessWidget {
  const RolePermissionsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final orgState = context.watch<OrganizationCubit>().state;
    final org = orgState.organization;
    return Scaffold(
      appBar: AppBar(title: const Text('Roles & permissions')),
      body: org == null
          ? const LoadingView()
          : ContentWidth(
              child: ListView(
                padding: scrollPadding(context, const EdgeInsets.all(16)),
                children: [
                  Text(
                    AppConfig.cloudFunctionsEnabled
                        ? 'Permissions are enforced by the server. The owner always has every permission.'
                        : 'Permissions are enforced by the server. The owner always has every permission. '
                              'Editing roles needs Cloud Functions (Firebase Blaze plan), so roles are read-only for now.',
                    style: Theme.of(context).textTheme.bodySmall,
                  ),
                  const SizedBox(height: 12),
                  for (final role in OrgRole.values)
                    Padding(
                      padding: const EdgeInsets.only(bottom: 8),
                      child: Card(
                        child: ListTile(
                          title: Text(role.label),
                          subtitle: Text(
                            role == OrgRole.owner
                                ? 'All permissions (fixed)'
                                : '${_permissionsFor(org, role).length} of ${AppPermission.all.length} permissions',
                          ),
                          trailing: Icon(
                            AppConfig.cloudFunctionsEnabled &&
                                    orgState.permissions.can(
                                      AppPermission.rolesManage,
                                    ) &&
                                    orgState.permissions.canAssignRole(role)
                                ? Icons.edit_outlined
                                : Icons.visibility_outlined,
                          ),
                          onTap: () => Navigator.of(context).push(
                            MaterialPageRoute<void>(
                              builder: (_) => BlocProvider.value(
                                value: context.read<OrganizationCubit>(),
                                child: RepositoryProvider.value(
                                  value: context.read<TeamRepository>(),
                                  child: _RoleEditor(role: role),
                                ),
                              ),
                            ),
                          ),
                        ),
                      ),
                    ),
                ],
              ),
            ),
    );
  }
}

List<String> _permissionsFor(Organization org, OrgRole role) {
  if (role == OrgRole.owner) return AppPermission.all;
  return org.rolePermissions[role.key] ?? role.defaultPermissions;
}

class _RoleEditor extends StatefulWidget {
  const _RoleEditor({required this.role});
  final OrgRole role;

  @override
  State<_RoleEditor> createState() => _RoleEditorState();
}

class _RoleEditorState extends State<_RoleEditor> {
  Set<String>? _selected;

  @override
  Widget build(BuildContext context) {
    final orgState = context.watch<OrganizationCubit>().state;
    final org = orgState.organization;
    if (org == null) return const Scaffold(body: LoadingView());
    final current = _permissionsFor(org, widget.role).toSet();
    final selected = _selected ??= {...current};
    final editable =
        widget.role != OrgRole.owner &&
        AppConfig.cloudFunctionsEnabled &&
        orgState.permissions.can(AppPermission.rolesManage) &&
        orgState.permissions.canAssignRole(widget.role);
    final groups = <String, List<String>>{};
    AppPermission.catalogue.forEach(
      (key, meta) => groups.putIfAbsent(meta.group, () => []).add(key),
    );

    return Scaffold(
      appBar: AppBar(
        title: Text(widget.role.label),
        actions: [
          if (editable)
            TextButton(
              onPressed: () => setState(
                () => _selected = {...widget.role.defaultPermissions},
              ),
              child: const Text('Reset to default'),
            ),
        ],
      ),
      bottomNavigationBar: editable
          ? AppBottomActionBar(
              maxWidth: 720,
              child: AppButton.primary(
                label: 'Save permissions',
                icon: Icons.save_outlined,
                onPressed: () async {
                  final ok = await runGuarded(
                    context,
                    () => context.read<TeamRepository>().updateRolePermissions(
                      orgId: org.id,
                      role: widget.role,
                      permissions: AppPermission.all
                          .where(selected.contains)
                          .toList(),
                    ),
                    successMessage: '${widget.role.label} permissions updated',
                  );
                  if (ok && context.mounted) Navigator.of(context).pop();
                },
              ),
            )
          : null,
      body: ListView(
        padding: const EdgeInsets.only(bottom: 24),
        children: [
          if (!editable)
            Padding(
              padding: const EdgeInsets.all(16),
              child: Text(
                widget.role == OrgRole.owner
                    ? 'The owner always has every permission.'
                    : 'You can view but not change this role.',
                style: Theme.of(context).textTheme.bodySmall,
              ),
            ),
          for (final entry in groups.entries) ...[
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 16, 16, 4),
              child: Text(
                entry.key,
                style: Theme.of(context).textTheme.titleSmall,
              ),
            ),
            for (final key in entry.value)
              SwitchListTile(
                value: selected.contains(key),
                title: Text(AppPermission.catalogue[key]!.label),
                subtitle: Text(key),
                onChanged: editable
                    ? (v) => setState(
                        () => v == true
                            ? selected.add(key)
                            : selected.remove(key),
                      )
                    : null,
              ),
          ],
        ],
      ),
    );
  }
}
