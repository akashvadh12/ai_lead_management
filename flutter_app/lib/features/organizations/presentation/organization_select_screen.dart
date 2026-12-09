import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import '../../../shared/widgets/scroll_padding.dart';

import '../../../app/app_config.dart';
import '../../../app/app_stage.dart';
import '../../../shared/widgets/common.dart';
import '../../../shared/widgets/state_views.dart';
import '../../../core/state/view_state.dart';
import '../../authentication/presentation/session_cubit.dart';
import '../data/organization_repository.dart';
import '../domain/invitation.dart';
import '../domain/membership.dart';
import 'organization_cubit.dart';

/// Lists the user's organisations and pending invitations; lets them switch
/// workspace, accept/decline invitations or create a new organisation.
class OrganizationSelectScreen extends StatelessWidget {
  const OrganizationSelectScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final orgState = context.watch<OrganizationCubit>().state;
    final activeId = orgState.activeOrganizationId;
    final canGoBack = activeId != null;
    final email = context.select<SessionCubit, String?>((c) => c.state.email);

    return Scaffold(
      appBar: AppBar(
        title: const Text('Organizations'),
        automaticallyImplyLeading: false,
        leading: canGoBack
            ? IconButton(
                icon: const Icon(Icons.close),
                tooltip: 'Close',
                onPressed: () => context.go(AppRoutes.home),
              )
            : null,
        actions: [
          TextButton.icon(
            onPressed: () => context.read<SessionCubit>().signOut(),
            icon: const Icon(Icons.logout),
            label: const Text('Sign out'),
          ),
        ],
      ),
      body: ViewStateView<List<Membership>>(
        state: !orgState.membershipsLoaded
            ? const ViewLoading()
            : orgState.error != null && orgState.memberships.isEmpty
            ? ViewFailure(orgState.error!)
            : ViewData(orgState.memberships),
        onRetry: () => context.read<OrganizationCubit>().retry(),
        data: (list) {
          final pending = orgState.invitations;
          final active = list.where((m) => m.isActive).toList();
          final inactive = list.where((m) => !m.isActive).toList();
          if (active.isEmpty && inactive.isEmpty && pending.isEmpty) {
            return EmptyState(
              icon: Icons.apartment_outlined,
              title: 'Welcome to ${AppConfig.appName}',
              message:
                  'Create an organization for your company, or ask your admin to invite '
                  '${email ?? 'you'}.',
              action: FilledButton.icon(
                onPressed: () => context.push(AppRoutes.createOrganization),
                icon: const Icon(Icons.add),
                label: const Text('Create organization'),
              ),
            );
          }
          return ContentWidth(
            child: ListView(
              padding: scrollPadding(context, const EdgeInsets.all(16)),
              children: [
                if (pending.isNotEmpty) ...[
                  Text(
                    'Invitations',
                    style: Theme.of(context).textTheme.titleMedium,
                  ),
                  const SizedBox(height: 8),
                  for (final invitation in pending)
                    _InvitationCard(invitation: invitation),
                  const SizedBox(height: 16),
                ],
                if (active.isNotEmpty) ...[
                  Text(
                    'Your organizations',
                    style: Theme.of(context).textTheme.titleMedium,
                  ),
                  const SizedBox(height: 8),
                  for (final m in active)
                    Padding(
                      padding: const EdgeInsets.only(bottom: 8),
                      child: Card(
                        child: ListTile(
                          leading: NameAvatar(name: m.organizationName),
                          title: Text(m.organizationName),
                          subtitle: Text(m.role.label),
                          trailing: m.organizationId == activeId
                              ? const StatusChip(label: 'Current')
                              : const Icon(Icons.chevron_right),
                          onTap: () async {
                            await context.read<OrganizationCubit>().select(
                              m.organizationId,
                            );
                            if (context.mounted) context.go(AppRoutes.home);
                          },
                        ),
                      ),
                    ),
                ],
                if (inactive.isNotEmpty) ...[
                  const SizedBox(height: 8),
                  for (final m in inactive)
                    Card(
                      child: ListTile(
                        enabled: false,
                        leading: NameAvatar(name: m.organizationName),
                        title: Text(m.organizationName),
                        subtitle: const Text(
                          'Your access has been deactivated',
                        ),
                      ),
                    ),
                ],
                const SizedBox(height: 16),
                OutlinedButton.icon(
                  onPressed: () => context.push(AppRoutes.createOrganization),
                  icon: const Icon(Icons.add),
                  label: const Text('Create new organization'),
                ),
              ],
            ),
          );
        },
      ),
    );
  }
}

class _InvitationCard extends StatelessWidget {
  const _InvitationCard({required this.invitation});
  final Invitation invitation;

  @override
  Widget build(BuildContext context) {
    final repo = context.read<OrganizationRepository>();
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: Card(
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                invitation.organizationName,
                style: Theme.of(context).textTheme.titleMedium,
              ),
              const SizedBox(height: 4),
              Text(
                'Invited as ${invitation.role.label}'
                '${invitation.invitedByName.isNotEmpty ? ' by ${invitation.invitedByName}' : ''}',
              ),
              const SizedBox(height: 12),
              Row(
                mainAxisAlignment: MainAxisAlignment.end,
                children: [
                  BusyButton(
                    label: 'Decline',
                    outlined: true,
                    onPressed: () => runGuarded(
                      context,
                      () => repo.declineInvitation(invitation),
                    ),
                  ),
                  const SizedBox(width: 8),
                  BusyButton(
                    label: 'Accept',
                    onPressed: () async {
                      final ok = await runGuarded(
                        context,
                        () => repo.acceptInvitation(invitation),
                        successMessage: 'Joined ${invitation.organizationName}',
                      );
                      if (ok) {
                        if (!context.mounted) return;
                        final organizations = context.read<OrganizationCubit>();
                        await organizations.select(invitation.organizationId);
                        await organizations.waitUntilActive(
                          invitation.organizationId,
                        );
                        if (context.mounted) context.go(AppRoutes.home);
                      }
                    },
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}
