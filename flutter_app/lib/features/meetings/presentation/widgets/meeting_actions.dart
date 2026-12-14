import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';

import '../../../../app/app_stage.dart';
import '../../../../core/permissions/app_permissions.dart';
import '../../../../shared/widgets/common.dart';
import '../../../organizations/presentation/organization_cubit.dart';
import '../../data/meeting_audio_store.dart';
import '../../data/meeting_repository.dart';
import '../../domain/meeting.dart';
import 'meeting_ui.dart';

/// The ⋮ button on a meeting in a list: open, add to a project, rename, delete.
class MeetingActionsButton extends StatelessWidget {
  const MeetingActionsButton({super.key, required this.meeting});
  final Meeting meeting;

  @override
  Widget build(BuildContext context) {
    final org = context.watch<OrganizationCubit>().state;
    final m = meeting;
    // Same rules as the server.
    final mine = m.createdBy == org.uid;
    final canEdit = mine || org.permissions.can(AppPermission.meetingsRecord);
    final canDelete = mine || org.permissions.can(AppPermission.projectsManage);

    PopupMenuItem<String> item(String value, IconData icon, String label) =>
        PopupMenuItem(value: value, child: ListTile(leading: Icon(icon), title: Text(label)));

    return PopupMenuButton<String>(
      tooltip: 'Meeting options',
      icon: const Icon(Icons.more_vert),
      padding: EdgeInsets.zero,
      onSelected: (v) => switch (v) {
        'open' => context.push(AppRoutes.meeting(m.id)),
        'project' => _addToProject(context),
        'unlink' => _setProject(context, const MeetingLink(), 'Removed from the project'),
        'rename' => _rename(context),
        'delete' => confirmDeleteMeeting(context, m),
        _ => null,
      },
      itemBuilder: (_) => [
        item('open', Icons.open_in_new, 'Open'),
        if (canEdit)
          item('project', Icons.drive_file_move_outline, m.link.hasProject ? 'Move to another project' : 'Add to project'),
        if (canEdit && m.link.hasProject) item('unlink', Icons.link_off_rounded, 'Remove from project'),
        if (canEdit) item('rename', Icons.edit_outlined, 'Rename'),
        if (canDelete) item('delete', Icons.delete_outline, 'Delete'),
      ],
    );
  }

  Future<void> _addToProject(BuildContext context) async {
    final project = await pickProject(context);
    if (project == null || !context.mounted) return;
    await _setProject(
      context,
      MeetingLink(leadId: project.leadId, leadName: project.leadName, projectId: project.id, projectName: project.name),
      'Added to ${project.name}',
    );
  }

  Future<void> _setProject(BuildContext context, MeetingLink link, String done) async {
    final org = context.read<OrganizationCubit>().state;
    final repo = context.read<MeetingRepository>();
    await runGuarded(
      context,
      () => repo.setLink(orgId: org.orgId, meetingId: meeting.id, uid: org.uid!, link: link),
      successMessage: done,
    );
  }

  Future<void> _rename(BuildContext context) async {
    final title = await askMeetingName(context, meeting.title);
    if (title == null || !context.mounted) return;
    final org = context.read<OrganizationCubit>().state;
    final repo = context.read<MeetingRepository>();
    await runGuarded(context, () => repo.rename(orgId: org.orgId, meetingId: meeting.id, uid: org.uid!, title: title));
  }
}

/// Asks for a new meeting name; null when cancelled or unchanged.
Future<String?> askMeetingName(BuildContext context, String current) async {
  var value = current;
  final title = await showDialog<String>(
    context: context,
    builder: (context) => AlertDialog(
      title: const Text('Rename meeting'),
      content: TextFormField(
        initialValue: current,
        autofocus: true,
        maxLength: 200,
        decoration: const InputDecoration(labelText: 'Meeting name'),
        onChanged: (v) => value = v,
        onFieldSubmitted: (v) => Navigator.pop(context, v),
      ),
      actions: [
        TextButton(onPressed: () => Navigator.pop(context), child: const Text('Cancel')),
        FilledButton(onPressed: () => Navigator.pop(context, value), child: const Text('Save')),
      ],
    ),
  );
  final next = title?.trim() ?? '';
  return next.isEmpty || next == current ? null : next;
}

/// Confirms and deletes a meeting and the recording kept on this device.
Future<bool> confirmDeleteMeeting(BuildContext context, Meeting m) async {
  final orgId = context.read<OrganizationCubit>().state.orgId;
  final repo = context.read<MeetingRepository>();
  final audio = context.read<MeetingAudioStore>();
  final ok = await confirmDialog(
    context,
    title: 'Delete this meeting?',
    message: 'The meeting, its transcript and its recording on this device are deleted permanently.',
    confirmLabel: 'Delete',
    destructive: true,
  );
  if (!ok || !context.mounted) return false;
  return runGuarded(context, () async {
    await repo.delete(orgId, m.id);
    await audio.forget(m.id);
  }, successMessage: 'Meeting deleted');
}
