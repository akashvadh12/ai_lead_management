import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';

import '../../../shared/widgets/scroll_padding.dart';

import '../../../app/app_config.dart';
import '../../../app/theme/app_palette.dart';
import '../../../core/permissions/app_permissions.dart';
import '../../../core/state/view_state.dart';
import '../../../core/utils/formatters.dart';
import '../../../shared/widgets/common.dart';
import '../../../shared/widgets/state_views.dart';
import '../../organizations/domain/org_member.dart';
import '../../organizations/presentation/organization_cubit.dart';
import '../data/team_repository.dart';
import 'team_cubits.dart';

class MemberDetailsScreen extends StatelessWidget {
  const MemberDetailsScreen({super.key, required this.userId});
  final String userId;

  @override
  Widget build(BuildContext context) {
    return BlocBuilder<MembersCubit, ViewState<List<OrgMember>>>(
      builder: (context, state) {
        final member = context.read<MembersCubit>().byId(userId);
        return Scaffold(
          appBar: AppBar(title: Text(member?.displayName ?? 'Member')),
          body: ViewStateView<List<OrgMember>>(
            state: state,
            onRetry: context.read<MembersCubit>().retry,
            data: (_) => member == null
                ? const EmptyState(
                    icon: Icons.person_off_outlined,
                    title: 'Member not found',
                    message: 'They may have been removed.',
                  )
                : _MemberDetails(member: member),
          ),
        );
      },
    );
  }
}

class _MemberDetails extends StatelessWidget {
  const _MemberDetails({required this.member});
  final OrgMember member;

  @override
  Widget build(BuildContext context) {
    final orgState = context.watch<OrganizationCubit>().state;
    final me = orgState.permissions;
    final isMe = member.userId == orgState.uid;
    final canManage =
        AppConfig.cloudFunctionsEnabled &&
        !isMe &&
        me.canManageMemberWithRole(member.role);
    final repo = context.read<TeamRepository>();
    final orgId = orgState.orgId;
    final theme = Theme.of(context);

    return ContentWidth(
      child: ListView(
        padding: scrollPadding(context, const EdgeInsets.all(16)),
        children: [
          Row(
            children: [
              NameAvatar(name: member.displayName, radius: 32),
              const SizedBox(width: 16),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(member.displayName, style: theme.textTheme.titleLarge),
                    Text(member.email, style: theme.textTheme.bodyMedium),
                    const SizedBox(height: 6),
                    Wrap(
                      spacing: 8,
                      children: [
                        StatusChip(label: member.role.label),
                        StatusChip(
                          label: member.isActive ? 'Active' : 'Inactive',
                          color: member.isActive
                              ? AppPalette.green
                              : theme.colorScheme.error,
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),
          SectionCard(
            title: 'Details',
            child: InfoRow(
              icon: Icons.event_outlined,
              label: 'Joined',
              value: Formatters.date(member.joinedAt),
            ),
          ),
          const SizedBox(height: 16),
          SectionCard(
            title: 'Permissions (${member.permissions.length})',
            child: Wrap(
              spacing: 6,
              runSpacing: 6,
              children: [
                for (final p in member.permissions)
                  Chip(
                    label: Text(AppPermission.catalogue[p]?.label ?? p),
                    visualDensity: VisualDensity.compact,
                  ),
              ],
            ),
          ),
          const SizedBox(height: 16),
          if (canManage) ...[
            SectionCard(
              title: 'Manage',
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  DropdownButtonFormField<OrgRole>(
                    initialValue: me.assignableRoles.contains(member.role)
                        ? member.role
                        : null,
                    decoration: const InputDecoration(labelText: 'Role'),
                    items: [
                      for (final r in me.assignableRoles)
                        DropdownMenuItem(value: r, child: Text(r.label)),
                    ],
                    onChanged: (role) async {
                      if (role == null || role == member.role) return;
                      await runGuarded(
                        context,
                        () => repo.updateMemberRole(
                          orgId: orgId,
                          userId: member.userId,
                          role: role,
                        ),
                        successMessage: 'Role changed to ${role.label}',
                      );
                    },
                  ),
                  const SizedBox(height: 12),
                  SwitchListTile.adaptive(
                    contentPadding: EdgeInsets.zero,
                    title: const Text('Member access'),
                    subtitle: Text(
                      member.isActive
                          ? 'Active in this organization'
                          : 'Inactive in this organization',
                    ),
                    value: member.isActive,
                    onChanged: (active) async {
                      if (!active) {
                        final ok = await confirmDialog(
                          context,
                          title: 'Deactivate ${member.displayName}?',
                          message: 'They will immediately lose access to this organization until reactivated.',
                          confirmLabel: 'Deactivate',
                          destructive: true,
                        );
                        if (!ok || !context.mounted) return;
                      }
                      await runGuarded(
                        context,
                        () => repo.setMemberStatus(
                          orgId: orgId,
                          userId: member.userId,
                          active: active,
                        ),
                        successMessage: active
                            ? 'Member activated'
                            : 'Member deactivated',
                      );
                    },
                  ),
                  BusyButton(
                    outlined: true,
                    icon: Icons.person_remove_outlined,
                    label: 'Remove from organization',
                    onPressed: () async {
                      final ok = await confirmDialog(
                        context,
                        title: 'Remove ${member.displayName}?',
                        message:
                            'They will lose access and be unassigned from leads and projects. '
                            'You can invite them again later.',
                        confirmLabel: 'Remove',
                        destructive: true,
                      );
                      if (!ok || !context.mounted) return;
                      final removed = await runGuarded(
                        context,
                        () => repo.removeMember(
                          orgId: orgId,
                          userId: member.userId,
                        ),
                        successMessage: 'Member removed',
                      );
                      if (removed && context.mounted) context.pop();
                    },
                  ),
                ],
              ),
            ),
          ] else if (!isMe && me.can(AppPermission.membersManage))
            Text(
              !AppConfig.cloudFunctionsEnabled
                  ? 'Changing roles or removing members needs Cloud Functions (Firebase Blaze plan), '
                        'which are not enabled for this workspace yet.'
                  : member.role == OrgRole.owner
                  ? 'The organization owner cannot be changed or removed.'
                  : 'You can only manage members whose role is below yours.',
              style: theme.textTheme.bodySmall,
            ),
        ],
      ),
    );
  }
}
