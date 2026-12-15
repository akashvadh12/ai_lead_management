import 'dart:math' as math;
import '../../../../shared/widgets/scroll_padding.dart';

import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';

import '../../../../app/app_stage.dart';
import '../../../../app/theme/app_palette.dart';
import '../../../../app/theme/app_tokens.dart';
import '../../../../app/theme/neo.dart';
import '../../../../core/permissions/app_permissions.dart';
import '../../../../core/utils/formatters.dart';
import '../../../../shared/widgets/common.dart';
import '../../../../shared/widgets/state_views.dart';
import '../../../organizations/presentation/organization_cubit.dart';
import '../../../projects/data/project_repository.dart';
import '../../../projects/domain/project.dart';
import '../../domain/meeting.dart';
import 'move_to_project_sheet.dart';

/// mm:ss, or h:mm:ss for long meetings.
String formatDuration(Duration d) {
  String two(int n) => n.toString().padLeft(2, '0');
  final h = d.inHours;
  final m = d.inMinutes.remainder(60);
  final s = d.inSeconds.remainder(60);
  return h > 0 ? '$h:${two(m)}:${two(s)}' : '${two(m)}:${two(s)}';
}

/// Whether the current member may read every meeting (not just their own).
bool canViewAllMeetings(OrganizationState org) =>
    org.permissions.can(AppPermission.meetingsView) && org.permissions.can(AppPermission.projectsView);

IconData meetingSourceIcon(MeetingSource s) => switch (s) {
      MeetingSource.recording => Icons.mic_rounded,
      MeetingSource.audio => Icons.audio_file_outlined,
      MeetingSource.text => Icons.notes_rounded,
    };

/// Status chip: Processing / Ready / Needs attention / Interrupted.
class MeetingStatusChip extends StatelessWidget {
  const MeetingStatusChip({super.key, required this.meeting});
  final Meeting meeting;

  @override
  Widget build(BuildContext context) {
    if (meeting.isStale()) {
      return const StatusChip(label: 'Interrupted', color: AppPalette.warning, icon: Icons.pause_circle_outline);
    }
    return switch (meeting.status) {
      MeetingStatus.recorded => const StatusChip(label: 'Audio only', color: AppPalette.gold, icon: Icons.mic_none_rounded),
      MeetingStatus.processing =>
        const StatusChip(label: 'Processing', color: AppPalette.info, icon: Icons.hourglass_top_rounded),
      MeetingStatus.completed => const StatusChip(label: 'Ready', color: AppPalette.success, icon: Icons.check_circle_outline),
      MeetingStatus.failed => const StatusChip(label: 'Failed', color: AppPalette.danger, icon: Icons.error_outline),
    };
  }
}

/// One meeting in a list: name, link, when, duration, status and summary.
class MeetingTile extends StatelessWidget {
  const MeetingTile({super.key, required this.meeting});
  final Meeting meeting;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final m = meeting;
    final canMove = context.select<OrganizationCubit, bool>((c) => canMoveMeeting(c.state, m));
    final details = [
      if (m.link.projectName.isNotEmpty) m.link.projectName else if (m.link.leadName.isNotEmpty) m.link.leadName,
      Formatters.relative(m.createdAt),
      if (m.durationSeconds > 0) formatDuration(Duration(seconds: m.durationSeconds)),
    ].join(' · ');
    return NeoCard(
      onTap: () => context.push(AppRoutes.meeting(m.id)),
      padding: const EdgeInsets.all(16),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          IconBadge(icon: meetingSourceIcon(m.source), color: AppPalette.brand),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Expanded(
                      child: Text(m.title,
                          style: theme.textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w600),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis),
                    ),
                    const SizedBox(width: 8),
                    MeetingStatusChip(meeting: m),
                    if (canMove)
                      PopupMenuButton<String>(
                        tooltip: 'More',
                        padding: EdgeInsets.zero,
                        iconSize: 20,
                        icon: const Icon(Icons.more_vert),
                        onSelected: (_) => moveMeetingFlow(context, m),
                        itemBuilder: (_) => const [
                          PopupMenuItem(
                            value: 'move',
                            child: ListTile(leading: Icon(Icons.drive_file_move_outlined), title: Text('Move to project')),
                          ),
                        ],
                      ),
                  ],
                ),
                const SizedBox(height: 2),
                Text(details, style: theme.textTheme.bodySmall, maxLines: 1, overflow: TextOverflow.ellipsis),
                if (m.summary.isNotEmpty) ...[
                  const SizedBox(height: 6),
                  Text(m.summary, style: theme.textTheme.bodyMedium, maxLines: 2, overflow: TextOverflow.ellipsis),
                ] else if (m.status == MeetingStatus.failed && m.errorMessage.isNotEmpty) ...[
                  const SizedBox(height: 6),
                  Text(m.errorMessage,
                      style: theme.textTheme.bodySmall?.copyWith(color: theme.colorScheme.error),
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// Live microphone level as a row of bars (dBFS -60 … 0).
class LevelMeter extends StatelessWidget {
  const LevelMeter({super.key, required this.level, required this.active, this.color});
  final double level;
  final bool active;
  final Color? color;

  @override
  Widget build(BuildContext context) {
    final c = color ?? Theme.of(context).colorScheme.primary;
    final norm = active ? ((level + 60) / 60).clamp(0.0, 1.0) : 0.0;
    const bars = 21;
    return SizedBox(
      height: 56,
      child: Row(
        mainAxisAlignment: MainAxisAlignment.center,
        crossAxisAlignment: CrossAxisAlignment.center,
        children: [
          for (var i = 0; i < bars; i++)
            AnimatedContainer(
              duration: const Duration(milliseconds: 180),
              margin: const EdgeInsets.symmetric(horizontal: 2),
              width: 5,
              height: 6 + 50 * norm * (0.35 + 0.65 * math.sin(math.pi * (i + 1) / (bars + 1))),
              decoration: BoxDecoration(
                color: c.withValues(alpha: active ? 0.85 : 0.3),
                borderRadius: BorderRadius.circular(3),
              ),
            ),
        ],
      ),
    );
  }
}

/// Bottom sheet to pick a project to link a meeting to. Returns null when
/// dismissed.
Future<Project?> pickProject(BuildContext context) => showModalBottomSheet<Project>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (_) => const _ProjectPicker(),
    );

class _ProjectPicker extends StatefulWidget {
  const _ProjectPicker();

  @override
  State<_ProjectPicker> createState() => _ProjectPickerState();
}

class _ProjectPickerState extends State<_ProjectPicker> {
  String _query = '';
  late final Stream<List<Project>> _projects;

  @override
  void initState() {
    super.initState();
    final org = context.read<OrganizationCubit>().state;
    _projects = context.read<ProjectRepository>().watchOrgProjects(
          orgId: org.orgId,
          uid: org.uid!,
          canViewAll: org.permissions.can(AppPermission.projectsView),
          limit: 100,
        );
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return SizedBox(
      height: MediaQuery.sizeOf(context).height * 0.75,
      child: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(20, 0, 20, 12),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text('Link to a project', style: theme.textTheme.titleLarge),
              const SizedBox(height: 4),
              Text('Results are also saved to the project and its client.', style: theme.textTheme.bodySmall),
              const SizedBox(height: 12),
              TextField(
                decoration: const InputDecoration(prefixIcon: Icon(Icons.search, size: 20), hintText: 'Search projects or clients'),
                onChanged: (v) => setState(() => _query = v.trim().toLowerCase()),
              ),
            ]),
          ),
          Expanded(
            child: StreamBuilder<List<Project>>(
              stream: _projects,
              builder: (context, snap) {
                if (snap.hasError) return ErrorView(error: snap.error!);
                final list = snap.data;
                if (list == null) return const LoadingView();
                final filtered = list
                    .where((p) =>
                        _query.isEmpty ||
                        p.name.toLowerCase().contains(_query) ||
                        p.leadName.toLowerCase().contains(_query))
                    .toList();
                if (filtered.isEmpty) {
                  return EmptyState(
                    icon: Icons.folder_open,
                    title: list.isEmpty ? 'No projects yet' : 'No matches',
                    message: list.isEmpty ? 'Create a project from a lead first. You can link the meeting later.' : null,
                    compact: true,
                  );
                }
                return ListView.separated(
                  padding: scrollPadding(context, const EdgeInsets.fromLTRB(12, 0, 12, 24)),
                  itemCount: filtered.length,
                  separatorBuilder: (_, _) => const SizedBox(height: 4),
                  itemBuilder: (context, i) {
                    final p = filtered[i];
                    return ListTile(
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(AppRadius.sm)),
                      leading: const IconBadge(icon: Icons.folder_outlined, size: 36),
                      title: Text(p.name, maxLines: 1, overflow: TextOverflow.ellipsis),
                      subtitle: Text(p.leadName, maxLines: 1, overflow: TextOverflow.ellipsis),
                      onTap: () => Navigator.of(context).pop(p),
                    );
                  },
                );
              },
            ),
          ),
        ],
      ),
    );
  }
}

/// Bottom sheet with a large text box for pasting a transcript or notes.
/// Returns the text, or null when dismissed.
Future<String?> pasteTranscript(BuildContext context) => showModalBottomSheet<String>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (_) => const _PasteSheet(),
    );

class _PasteSheet extends StatefulWidget {
  const _PasteSheet();

  @override
  State<_PasteSheet> createState() => _PasteSheetState();
}

class _PasteSheetState extends State<_PasteSheet> {
  final _text = TextEditingController();

  @override
  void dispose() {
    _text.dispose();
    super.dispose();
  }

  void _submit() {
    if (_text.text.trim().length < 20) {
      showSnack(context, 'Paste the meeting transcript or notes (at least a few sentences).', isError: true);
      return;
    }
    Navigator.of(context).pop(_text.text);
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Padding(
      padding: EdgeInsets.fromLTRB(20, 0, 20, 20 + MediaQuery.viewInsetsOf(context).bottom),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text('Paste transcript', style: theme.textTheme.titleLarge),
          const SizedBox(height: 4),
          Text('Paste a transcript or your meeting notes. AI extracts the summary, requirements and next steps.',
              style: theme.textTheme.bodySmall),
          const SizedBox(height: 12),
          TextField(
            controller: _text,
            autofocus: true,
            minLines: 6,
            maxLines: 12,
            decoration: const InputDecoration(hintText: 'Transcript or notes…', alignLabelWithHint: true),
          ),
          const SizedBox(height: 16),
          AppButton.primary(onPressed: _submit, icon: Icons.auto_awesome, label: 'Analyse'),
        ],
      ),
    );
  }
}
