import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';

import '../../../app/app_config.dart';
import '../../../app/app_stage.dart';
import '../../../app/theme/theme_cubit.dart';
import '../../../core/permissions/app_permissions.dart';
import '../../../core/utils/validators.dart';
import '../../../shared/widgets/common.dart';
import '../../authentication/data/auth_repository.dart';
import '../../authentication/presentation/session_cubit.dart';
import '../../organizations/presentation/organization_cubit.dart';

class ProfileScreen extends StatelessWidget {
  const ProfileScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final session = context.watch<SessionCubit>().state;
    final orgState = context.watch<OrganizationCubit>().state;
    final p = orgState.permissions;
    final themeMode = context.watch<ThemeCubit>().state;
    final theme = Theme.of(context);

    return Scaffold(
      appBar: AppBar(title: const Text('Profile')),
      body: ContentWidth(
        child: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            Card(
              child: ListTile(
                contentPadding: const EdgeInsets.all(16),
                leading: NameAvatar(name: session.displayName, radius: 26),
                title: Text(session.displayName, style: theme.textTheme.titleMedium),
                subtitle: Text([session.email ?? '', if ((session.profile?.phone ?? '').isNotEmpty) session.profile!.phone].join('\n')),
                trailing: IconButton(
                  tooltip: 'Edit profile',
                  icon: const Icon(Icons.edit_outlined),
                  onPressed: () => _editProfile(context, session),
                ),
              ),
            ),
            const SizedBox(height: 16),
            SectionCard(
              title: 'Organization',
              padding: const EdgeInsets.fromLTRB(16, 16, 16, 8),
              child: Column(children: [
                ListTile(
                  contentPadding: EdgeInsets.zero,
                  leading: NameAvatar(name: orgState.organization?.name ?? '?'),
                  title: Text(orgState.organization?.name ?? ''),
                  subtitle: Text(p.role.label),
                  trailing: TextButton(onPressed: () => context.go(AppRoutes.organizations), child: const Text('Switch')),
                ),
                const Divider(),
                ListTile(
                  contentPadding: EdgeInsets.zero,
                  leading: const Icon(Icons.apartment_outlined),
                  title: const Text('Organization settings'),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () => context.push(AppRoutes.organizationSettings),
                ),
                if (p.can(AppPermission.membersView))
                  ListTile(
                    contentPadding: EdgeInsets.zero,
                    leading: const Icon(Icons.group_outlined),
                    title: const Text('Team members'),
                    trailing: const Icon(Icons.chevron_right),
                    onTap: () => context.push(AppRoutes.team),
                  ),
                if (p.can(AppPermission.membersView))
                  ListTile(
                    contentPadding: EdgeInsets.zero,
                    leading: const Icon(Icons.admin_panel_settings_outlined),
                    title: const Text('Roles & permissions'),
                    trailing: const Icon(Icons.chevron_right),
                    onTap: () => context.push(AppRoutes.roles),
                  ),
                if (p.can(AppPermission.activityView))
                  ListTile(
                    contentPadding: EdgeInsets.zero,
                    leading: const Icon(Icons.history),
                    title: const Text('Activity log'),
                    trailing: const Icon(Icons.chevron_right),
                    onTap: () => context.push(AppRoutes.activity),
                  ),
              ]),
            ),
            const SizedBox(height: 16),
            SectionCard(
              title: 'Settings',
              padding: const EdgeInsets.fromLTRB(16, 16, 16, 8),
              child: ListTile(
                contentPadding: EdgeInsets.zero,
                leading: const Icon(Icons.auto_awesome_outlined),
                title: const Text('AI management'),
                subtitle: const Text('AI provider, models and your own API key'),
                trailing: const Icon(Icons.chevron_right),
                onTap: () => context.push(AppRoutes.aiSettings),
              ),
            ),
            const SizedBox(height: 16),
            SectionCard(
              title: 'Appearance',
              child: SegmentedButton<ThemeMode>(
                segments: const [
                  ButtonSegment(value: ThemeMode.system, label: Text('System'), icon: Icon(Icons.brightness_auto)),
                  ButtonSegment(value: ThemeMode.light, label: Text('Light'), icon: Icon(Icons.light_mode_outlined)),
                  ButtonSegment(value: ThemeMode.dark, label: Text('Dark'), icon: Icon(Icons.dark_mode_outlined)),
                ],
                selected: {themeMode},
                onSelectionChanged: (s) => context.read<ThemeCubit>().setMode(s.first),
              ),
            ),
            const SizedBox(height: 24),
            OutlinedButton.icon(
              onPressed: () async {
                final ok = await confirmDialog(context, title: 'Sign out?', message: 'You can sign in again any time.', confirmLabel: 'Sign out');
                if (ok && context.mounted) await context.read<SessionCubit>().signOut();
              },
              icon: const Icon(Icons.logout),
              label: const Text('Sign out'),
            ),
            const SizedBox(height: 16),
            Text(AppConfig.appName, textAlign: TextAlign.center, style: theme.textTheme.bodySmall),
          ],
        ),
      ),
    );
  }

  Future<void> _editProfile(BuildContext context, SessionState session) async {
    final formKey = GlobalKey<FormState>();
    final name = TextEditingController(text: session.displayName);
    final phone = TextEditingController(text: session.profile?.phone ?? '');
    final repo = context.read<AuthRepository>();
    await showDialog<void>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: const Text('Edit profile'),
        content: Form(
          key: formKey,
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            TextFormField(
              controller: name,
              decoration: const InputDecoration(labelText: 'Full name'),
              validator: (v) => Validators.required(v, field: 'Name') ?? Validators.maxLength(v, 100),
            ),
            const SizedBox(height: 12),
            TextFormField(
              controller: phone,
              keyboardType: TextInputType.phone,
              decoration: const InputDecoration(labelText: 'Phone'),
              validator: Validators.phone,
            ),
          ]),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.of(dialogContext).pop(), child: const Text('Cancel')),
          BusyButton(
            label: 'Save',
            onPressed: () async {
              if (!formKey.currentState!.validate()) return;
              final ok = await runGuarded(
                dialogContext,
                () => repo.updateProfile(uid: session.uid!, name: name.text, phone: phone.text),
                successMessage: 'Profile updated',
              );
              if (ok && dialogContext.mounted) Navigator.of(dialogContext).pop();
            },
          ),
        ],
      ),
    );
  }
}
