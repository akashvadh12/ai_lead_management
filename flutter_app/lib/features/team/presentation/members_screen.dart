import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import '../../../shared/widgets/scroll_padding.dart';

import '../../../app/app_config.dart';
import '../../../app/app_stage.dart';
import '../../../core/permissions/app_permissions.dart';
import '../../../core/state/view_state.dart';
import '../../../core/utils/formatters.dart';
import '../../../shared/widgets/common.dart';
import '../../../shared/widgets/fade_in_list.dart';
import '../../../shared/widgets/state_views.dart';
import '../../organizations/domain/invitation.dart';
import '../../organizations/domain/org_member.dart';
import '../../organizations/presentation/organization_cubit.dart';
import '../data/team_repository.dart';
import 'invite_member_dialog.dart';
import 'team_cubits.dart';

class MembersScreen extends StatelessWidget {
  const MembersScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final orgState = context.watch<OrganizationCubit>().state;
    final canInvite = AppConfig.cloudFunctionsEnabled && orgState.permissions.can(AppPermission.membersInvite);
    final canView = orgState.permissions.can(AppPermission.membersView);
    final body = Scaffold(
      appBar: AppBar(
        title: const Text('Team'),
        actions: [
          if (canView)
            TextButton.icon(
              onPressed: () => context.push(AppRoutes.roles),
              icon: const Icon(Icons.admin_panel_settings_outlined, size: 20),
              label: const Text('Roles'),
            ),
        ],
      ),
      floatingActionButton: canInvite
          ? FloatingActionButton.extended(
              heroTag: null,
              onPressed: () => showInviteMemberDialog(context),
              icon: const Icon(Icons.person_add_alt_1),
              label: const Text('Invite'),
            )
          : null,
      body: !canView
          ? const EmptyState(
              icon: Icons.lock_outline,
              title: 'No access',
              message: 'Your role does not include viewing team members.',
            )
          : BlocBuilder<MembersCubit, ViewState<List<OrgMember>>>(
              builder: (context, state) => ViewStateView<List<OrgMember>>(
                state: state,
                onRetry: context.read<MembersCubit>().retry,
                data: (members) => ContentWidth(
                  child: FadeInListView(
                    padding: scrollPadding(context, const EdgeInsets.fromLTRB(16, 16, 16, 80)),
                    itemCount: members.length + 1,
                    itemBuilder: (context, i) {
                      if (i == 0) {
                        return Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            if (canInvite) const _PendingInvitations(),
                            if (!AppConfig.cloudFunctionsEnabled && orgState.permissions.can(AppPermission.membersInvite))
                              const Padding(
                                padding: EdgeInsets.only(bottom: 16),
                                child: InfoBanner(
                                  icon: Icons.info_outline,
                                  message: 'Inviting teammates and changing roles need Cloud Functions, which require the '
                                      'Firebase Blaze plan. They will appear here once the functions are deployed.',
                                ),
                              ),
                            Text(
                              '${members.length} member${members.length == 1 ? '' : 's'}',
                              style: Theme.of(context).textTheme.titleMedium,
                            ),
                            const SizedBox(height: 8),
                          ],
                        );
                      }
                      final m = members[i - 1];
                      return _MemberTile(member: m, isMe: m.userId == orgState.uid);
                    },
                  ),
                ),
              ),
            ),
    );
    if (!canInvite) return body;
    return BlocProvider(
      create: (context) => PendingInvitationsCubit(context.read<TeamRepository>(), orgState.orgId),
      child: body,
    );
  }
}

class _MemberTile extends StatelessWidget {
  const _MemberTile({required this.member, required this.isMe});
  final OrgMember member;
  final bool isMe;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: Card(
        child: ListTile(
          leading: NameAvatar(name: member.displayName),
          title: Text(isMe ? '${member.displayName} (you)' : member.displayName),
          subtitle: Text('${member.role.label} · ${member.email}', maxLines: 1, overflow: TextOverflow.ellipsis),
          trailing: member.isActive
              ? const Icon(Icons.chevron_right)
              : StatusChip(label: 'Inactive', color: scheme.error),
          onTap: () => context.push(AppRoutes.member(member.userId)),
        ),
      ),
    );
  }
}

class _PendingInvitations extends StatelessWidget {
  const _PendingInvitations();

  @override
  Widget build(BuildContext context) {
    return BlocBuilder<PendingInvitationsCubit, ViewState<List<Invitation>>>(
      builder: (context, state) {
        final invitations = state.dataOrNull ?? const <Invitation>[];
        if (state is ViewFailure<List<Invitation>>) {
          return Padding(
            padding: const EdgeInsets.only(bottom: 16),
            child: Text('Could not load invitations.', style: TextStyle(color: Theme.of(context).colorScheme.error)),
          );
        }
        if (invitations.isEmpty) return const SizedBox.shrink();
        final orgId = context.read<OrganizationCubit>().state.orgId;
        return Padding(
          padding: const EdgeInsets.only(bottom: 16),
          child: SectionCard(
            title: 'Pending invitations',
            child: Column(
              children: [
                for (final inv in invitations)
                  ListTile(
                    contentPadding: EdgeInsets.zero,
                    leading: const Icon(Icons.mail_outline),
                    title: Text(inv.email),
                    subtitle: Text(
                      inv.isExpired()
                          ? '${inv.role.label} · expired'
                          : '${inv.role.label} · expires ${Formatters.date(inv.expiresAt)}',
                    ),
                    trailing: IconButton(
                      tooltip: 'Revoke invitation',
                      icon: const Icon(Icons.close),
                      onPressed: () async {
                        final confirmed = await confirmDialog(
                          context,
                          title: 'Revoke invitation?',
                          message: '${inv.email} will no longer be able to join.',
                          confirmLabel: 'Revoke',
                          destructive: true,
                        );
                        if (!confirmed || !context.mounted) return;
                        await runGuarded(
                          context,
                          () => context.read<TeamRepository>().revokeInvitation(orgId: orgId, invitationId: inv.id),
                          successMessage: 'Invitation revoked',
                        );
                      },
                    ),
                  ),
              ],
            ),
          ),
        );
      },
    );
  }
}
