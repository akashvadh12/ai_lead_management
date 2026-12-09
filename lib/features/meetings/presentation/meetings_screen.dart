import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import '../../../shared/widgets/scroll_padding.dart';

import '../../../app/app_stage.dart';
import '../../../core/permissions/app_permissions.dart';
import '../../../core/state/view_state.dart';
import '../../../shared/widgets/common.dart';
import '../../../shared/widgets/state_views.dart';
import '../../organizations/presentation/organization_cubit.dart';
import '../data/meeting_audio_store.dart';
import '../data/meeting_repository.dart';
import '../domain/meeting.dart';
import 'meeting_cubits.dart';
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
                onPressed: () => context.push(AppRoutes.startMeeting()),
                icon: const Icon(Icons.mic),
                label: const Text('New meeting'),
              )
            : null,
        body: BlocBuilder<MeetingListCubit, ViewState<List<Meeting>>>(
          builder: (context, state) => ViewStateView<List<Meeting>>(
            state: state,
            onRetry: context.read<MeetingListCubit>().retry,
            data: (meetings) => meetings.isEmpty
                ? EmptyState(
                    icon: Icons.graphic_eq,
                    title: 'No meetings yet',
                    message: canRecord
                        ? 'Give your meeting a name and start recording. AI writes the transcript, summary and next steps.'
                        : 'Meetings recorded by your team will appear here.',
                    action: canRecord
                        ? FilledButton.icon(
                            onPressed: () => context.push(AppRoutes.startMeeting()),
                            icon: const Icon(Icons.mic),
                            label: const Text('Start a meeting'),
                          )
                        : null,
                  )
                : ContentWidth(
                    child: ListView.separated(
                      padding: scrollPadding(context, const EdgeInsets.fromLTRB(16, 8, 16, 80)),
                      itemCount: meetings.length,
                      separatorBuilder: (_, _) => const SizedBox(height: 8),
                      itemBuilder: (_, i) {
                        final m = meetings[i];
                        final canDelete = m.createdBy == org.uid || org.permissions.can(AppPermission.projectsManage);
                        final tile = MeetingTile(meeting: m);
                        if (!canDelete) return tile;
                        return Dismissible(
                          key: ValueKey('meeting-${m.id}'),
                          direction: DismissDirection.endToStart,
                          confirmDismiss: (_) => _confirmDeleteMeeting(context, m),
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

  Future<bool> _confirmDeleteMeeting(BuildContext context, Meeting m) async {
    final ok = await confirmDialog(
      context,
      title: 'Delete this meeting?',
      message: m.analysisId != null
          ? 'The meeting and its recording on this device are deleted. The copy saved in ${m.link.projectName} stays.'
          : 'The meeting, its transcript and its recording on this device are deleted permanently.',
      confirmLabel: 'Delete',
      destructive: true,
    );
    if (!ok || !context.mounted) return false;
    final orgId = context.read<OrganizationCubit>().state.orgId;
    final repo = context.read<MeetingRepository>();
    final audio = context.read<MeetingAudioStore>();
    final deleted = await runGuarded(context, () async {
      await repo.delete(orgId, m.id);
      await audio.forget(m.id);
    }, successMessage: 'Meeting deleted');
    return deleted;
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
        borderRadius: BorderRadius.circular(16),
      ),
      child: Icon(Icons.delete_outline, color: scheme.onError),
    );
  }
}
