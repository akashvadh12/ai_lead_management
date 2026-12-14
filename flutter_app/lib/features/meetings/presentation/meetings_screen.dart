import 'package:flutter/material.dart';
import '../../../shared/widgets/motion.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import '../../../shared/widgets/scroll_padding.dart';

import '../../../app/app_stage.dart';
import '../../../core/permissions/app_permissions.dart';
import '../../../core/state/view_state.dart';
import '../../../shared/widgets/common.dart';
import '../../../shared/widgets/state_views.dart';
import '../../organizations/presentation/organization_cubit.dart';
import '../data/meeting_repository.dart';
import '../domain/meeting.dart';
import 'meeting_cubits.dart';
import 'widgets/meeting_actions.dart';
import 'widgets/meeting_ui.dart';

/// All meetings with their status and AI results.
class MeetingsScreen extends StatelessWidget {
  const MeetingsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final org = context.watch<OrganizationCubit>().state;
    final canViewAll = canViewAllMeetings(org);
    final canRecord = org.permissions.can(AppPermission.meetingsRecord);
    return BlocProvider(
      key: ValueKey('${org.activeOrganizationId}:$canViewAll'),
      create: (c) => MeetingListCubit(c.read<MeetingRepository>(), orgId: org.orgId, uid: org.uid!, canViewAll: canViewAll),
      child: Scaffold(
        appBar: AppBar(title: Text(canViewAll ? 'Meetings' : 'My meetings')),
        floatingActionButton: canRecord
            ? FloatingActionButton.extended(
              heroTag: null,
                onPressed: () => context.push(AppRoutes.startMeeting()),
                icon: const Icon(Icons.mic_rounded),
                label: const Text('New meeting'),
              )
            : null,
        body: BlocBuilder<MeetingListCubit, ViewState<List<Meeting>>>(
          builder: (context, state) => ViewStateView<List<Meeting>>(
            state: state,
            loading: const SkeletonList(),
            onRetry: context.read<MeetingListCubit>().retry,
            data: (meetings) => meetings.isEmpty
                ? EmptyState(
                    icon: Icons.graphic_eq,
                    title: 'No meetings yet',
                    message: canRecord
                        ? 'Give your meeting a name and start recording. AI writes the transcript, summary and next steps.'
                        : 'Meetings recorded by your team will appear here.',
                  )
                : ContentWidth(
                    child: ListView.separated(
                      padding: scrollPadding(context, const EdgeInsets.fromLTRB(16, 8, 16, 80)),
                      itemCount: meetings.length,
                      separatorBuilder: (_, _) => const SizedBox(height: 8),
                      itemBuilder: (_, i) {
                        final m = meetings[i];
                        final canDelete = m.createdBy == org.uid || org.permissions.can(AppPermission.projectsManage);
                        final tile = StaggerIn(index: i, child: MeetingTile(meeting: m));
                        if (!canDelete) return tile;
                        return Dismissible(
                          key: ValueKey('meeting-${m.id}'),
                          direction: DismissDirection.endToStart,
                          confirmDismiss: (_) => confirmDeleteMeeting(context, m),
                          background: const _SwipeDeleteBackground(),
                          child: tile,
                        );
                      },
                    ),
                  ),
          ),
        ),
      ),
    );
  }
}

class _SwipeDeleteBackground extends StatelessWidget {
  const _SwipeDeleteBackground();

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Container(
      alignment: Alignment.centerRight,
      padding: const EdgeInsets.symmetric(horizontal: 20),
      decoration: BoxDecoration(
        color: scheme.error,
        borderRadius: BorderRadius.circular(12),
      ),
      child: Icon(Icons.delete_outline, color: scheme.onError),
    );
  }
}
