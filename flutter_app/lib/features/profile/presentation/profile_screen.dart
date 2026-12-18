import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import '../../../shared/widgets/scroll_padding.dart';

import '../../../app/app_config.dart';
import '../../../app/app_stage.dart';
import '../../../app/theme/app_tokens.dart';
import '../../../app/theme/theme_mode_toggle.dart';
import '../../../app/theme/theme_cubit.dart';
import '../../../core/permissions/app_permissions.dart';
import '../../../core/utils/validators.dart';
import '../../../shared/widgets/common.dart';
import '../../app_version/data/app_version_service.dart';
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

    final phone = session.profile?.phone ?? '';
    Widget nav(IconData icon, String title, VoidCallback onTap, {String? subtitle}) => ListTile(
          leading: Icon(icon, size: 22),
          title: Text(title),
          subtitle: subtitle == null ? null : Text(subtitle),
          trailing: const Icon(Icons.chevron_right_rounded),
          onTap: onTap,
        );

    return Scaffold(
      appBar: AppBar(title: const Text('Profile')),
      body: ContentWidth(
        child: ListView(
          padding: scrollPadding(context, AppSpacing.pagePadding),
          children: [
            SectionCard(
              child: Row(children: [
                NameAvatar(name: session.displayName, radius: 28),
                const SizedBox(width: 16),
                Expanded(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text(session.displayName, style: theme.textTheme.titleLarge, maxLines: 1, overflow: TextOverflow.ellipsis),
                    const SizedBox(height: 2),
                    Text(session.email ?? '', style: theme.textTheme.bodyMedium?.copyWith(color: theme.colorScheme.onSurfaceVariant), maxLines: 1, overflow: TextOverflow.ellipsis),
                    if (phone.isNotEmpty) Text(phone, style: theme.textTheme.bodySmall),
                  ]),
                ),
                IconButton.outlined(
                  tooltip: 'Edit profile',
                  icon: const Icon(Icons.edit_outlined, size: 20),
                  onPressed: () => _editProfile(context, session),
                ),
              ]),
            ),
            const SizedBox(height: 24),
            AppListGroup(
              title: 'Organization',
              children: [
                ListTile(
                  leading: NameAvatar(name: orgState.organization?.name ?? '?', radius: 18),
                  title: Text(orgState.organization?.name ?? ''),
                  subtitle: Text(p.role.label),
                  trailing: TextButton(onPressed: () => context.go(AppRoutes.organizations), child: const Text('Switch')),
                ),
                nav(Icons.apartment_outlined, 'Organization settings', () => context.push(AppRoutes.organizationSettings)),
                if (p.can(AppPermission.membersView))
                  nav(Icons.group_outlined, 'Team members', () => context.push(AppRoutes.team)),
                if (AppConfig.cloudFunctionsEnabled && p.can(AppPermission.activityView))
                  nav(Icons.history_rounded, 'Activity log', () => context.push(AppRoutes.activity)),
              ],
            ),
            const SizedBox(height: 24),
            AppListGroup(
              title: 'Settings',
              children: [
                nav(
                  Icons.auto_awesome_outlined,
                  'AI management',
                  () => context.push(AppRoutes.aiSettings),
                  subtitle: 'Gemini API key and models',
                ),
              ],
            ),
            const SizedBox(height: 24),
            AppListGroup(
              children: [
                Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                  child: ThemeModeToggle(
                    value: themeMode,
                    onChanged: (mode) => context.read<ThemeCubit>().setMode(mode),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 32),
            OutlinedButton.icon(
              style: OutlinedButton.styleFrom(
                foregroundColor: theme.colorScheme.error,
                side: BorderSide(color: theme.colorScheme.error.withValues(alpha: 0.5)),
              ),
              onPressed: () async {
                final ok = await confirmDialog(context, title: 'Sign out?', message: 'You can sign in again any time.', confirmLabel: 'Sign out');
                if (ok && context.mounted) await context.read<SessionCubit>().signOut();
              },
              icon: const Icon(Icons.logout_rounded, size: 20),
              label: const Text('Sign out'),
            ),
            const SizedBox(height: 16),
            _AppVersionTile(onTap: () => context.push(AppRoutes.appVersion)),
            const SizedBox(height: 12),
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
        content: SizedBox(
          width: 420,
          child: Form(
            key: formKey,
            child: Column(mainAxisSize: MainAxisSize.min, children: [
              AppTextField(
                controller: name,
                label: 'Full name',
                icon: Icons.person_outline_rounded,
                textCapitalization: TextCapitalization.words,
                textInputAction: TextInputAction.next,
                validator: (v) => Validators.required(v, field: 'Name') ?? Validators.maxLength(v, 100),
              ),
              const SizedBox(height: 16),
              AppTextField(
                controller: phone,
                label: 'Phone',
                icon: Icons.phone_outlined,
                keyboardType: TextInputType.phone,
                validator: Validators.phone,
              ),
            ]),
          ),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.of(dialogContext).pop(), child: const Text('Cancel')),
          BusyButton(
            compact: true,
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

class _AppVersionTile extends StatelessWidget {
  const _AppVersionTile({required this.onTap});

  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final service = context.read<AppVersionService>();
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;
    final hasUpdate = service.cachedInfo?.updateAvailable == true;

    return FutureBuilder<String>(
      future: service.getInstalledVersion(),
      builder: (context, snapshot) {
        final version = snapshot.data;
        return AppListGroup(
          children: [
            ListTile(
              leading: const Icon(Icons.system_update_outlined, size: 22),
              title: const Text('App version'),
              subtitle: Text(version != null ? 'v$version' : 'Loading…'),
              trailing: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  if (hasUpdate)
                    Container(
                      margin: const EdgeInsets.only(right: 8),
                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                      decoration: BoxDecoration(
                        color: scheme.primary.withValues(alpha: 0.12),
                        borderRadius: BorderRadius.circular(999),
                      ),
                      child: Text(
                        'Update',
                        style: theme.textTheme.labelSmall?.copyWith(
                          color: scheme.primary,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                  const Icon(Icons.chevron_right_rounded),
                ],
              ),
              onTap: onTap,
            ),
          ],
        );
      },
    );
  }
}
