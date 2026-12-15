import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../../../app/theme/app_tokens.dart';
import '../../../../core/permissions/app_permissions.dart';
import '../../../../shared/widgets/common.dart';
import '../../../../shared/widgets/scroll_padding.dart';
import '../../../../shared/widgets/state_views.dart';
import '../../../leads/data/lead_repository.dart';
import '../../../leads/domain/lead.dart';
import '../../../organizations/presentation/organization_cubit.dart';
import '../../../projects/data/project_repository.dart';
import '../../../projects/domain/project.dart';
import '../../data/meeting_repository.dart';
import '../../domain/meeting.dart';

/// The member may move a meeting when they can record meetings or recorded it (same rule as the server).
bool canMoveMeeting(OrganizationState org, Meeting m) =>
    org.permissions.can(AppPermission.meetingsRecord) || m.createdBy == org.uid;

/// Where a meeting goes: an existing [project], or a new project called [newName] for client [leadId].
class MoveTarget {
  const MoveTarget.existing(Project this.project)
      : newName = null,
        leadId = null;
  const MoveTarget.create({required String this.newName, required String this.leadId}) : project = null;

  final Project? project;
  final String? newName;
  final String? leadId;
}

/// The project list is searchable once it is longer than this.
const moveSheetSearchFrom = 6;

/// Case-insensitive match on project or client name.
List<Project> filterMoveProjects(List<Project> projects, String query) {
  final q = query.trim().toLowerCase();
  if (q.isEmpty) return projects;
  return projects.where((p) => p.name.toLowerCase().contains(q) || p.leadName.toLowerCase().contains(q)).toList();
}

/// Bottom sheet "Move to project": existing projects (searchable when long) plus "Create new project".
/// Returns null when dismissed.
Future<MoveTarget?> pickMoveTarget(BuildContext context, {required Meeting meeting}) {
  final org = context.read<OrganizationCubit>().state;
  final projects = context.read<ProjectRepository>().watchOrgProjects(
        orgId: org.orgId,
        uid: org.uid!,
        canViewAll: org.permissions.can(AppPermission.projectsView),
        limit: 100,
      );
  final canViewLeads = org.permissions.can(AppPermission.leadsView);
  final leads = canViewLeads ? context.read<LeadRepository>().watchLeads(org.orgId, const LeadFilter(), limit: 100) : null;
  return showModalBottomSheet<MoveTarget>(
    context: context,
    isScrollControlled: true,
    showDragHandle: true,
    builder: (_) => MoveToProjectSheet(
      meeting: meeting,
      projects: projects,
      leads: leads,
      canCreate: org.permissions.can(AppPermission.projectsCreate),
    ),
  );
}

/// Picks a target, moves the meeting on the server and confirms. Returns true when it moved.
Future<bool> moveMeetingFlow(BuildContext context, Meeting meeting, {void Function(bool busy)? onBusy}) async {
  final target = await pickMoveTarget(context, meeting: meeting);
  if (target == null || !context.mounted) return false;
  final org = context.read<OrganizationCubit>().state;
  final repo = context.read<MeetingRepository>();
  Meeting? moved;
  onBusy?.call(true);
  final ok = await runGuarded(context, () async {
    moved = await repo.moveToProject(
      orgId: org.orgId,
      meetingId: meeting.id,
      projectId: target.project?.id,
      newProjectName: target.newName,
      newProjectLeadId: target.leadId,
    );
  });
  onBusy?.call(false);
  if (ok && context.mounted) {
    final name = moved?.link.projectName ?? '';
    showSnack(context, name.isEmpty ? 'Meeting updated' : 'Moved to $name');
  }
  return ok;
}

class MoveToProjectSheet extends StatefulWidget {
  const MoveToProjectSheet({
    super.key,
    required this.meeting,
    required this.projects,
    required this.leads,
    required this.canCreate,
  });

  final Meeting meeting;
  final Stream<List<Project>> projects;

  /// Clients to choose from when creating a project; null without `leads.view`.
  final Stream<List<Lead>>? leads;
  final bool canCreate;

  @override
  State<MoveToProjectSheet> createState() => _MoveToProjectSheetState();
}

class _MoveToProjectSheetState extends State<MoveToProjectSheet> {
  final _name = TextEditingController();
  String _query = '';
  String? _selectedId;
  bool _creating = false;
  String? _leadId;

  @override
  void initState() {
    super.initState();
    _leadId = widget.meeting.link.leadId;
  }

  @override
  void dispose() {
    _name.dispose();
    super.dispose();
  }

  bool get _canSubmit => _creating ? _name.text.trim().isNotEmpty && _leadId != null : _selectedId != null;

  void _submit(List<Project> all) {
    if (!_canSubmit) return;
    if (_creating) {
      Navigator.of(context).pop(MoveTarget.create(newName: _name.text.trim(), leadId: _leadId!));
    } else {
      Navigator.of(context).pop(MoveTarget.existing(all.firstWhere((p) => p.id == _selectedId)));
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final link = widget.meeting.link;
    final subtitle = link.projectName.isNotEmpty
        ? '${widget.meeting.title} · now in ${link.projectName}'
        : '${widget.meeting.title} · not in a project';
    return Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(context).bottom),
      child: SizedBox(
        height: MediaQuery.sizeOf(context).height * 0.75,
        child: StreamBuilder<List<Project>>(
          stream: widget.projects,
          builder: (context, snap) {
            final all = snap.data ?? const <Project>[];
            return Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Padding(
                  padding: const EdgeInsets.fromLTRB(20, 0, 20, 12),
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text('Move to project', style: theme.textTheme.titleLarge),
                    const SizedBox(height: 4),
                    Text(subtitle, style: theme.textTheme.bodySmall, maxLines: 1, overflow: TextOverflow.ellipsis),
                    if (!_creating && all.length > moveSheetSearchFrom) ...[
                      const SizedBox(height: 12),
                      TextField(
                        decoration: const InputDecoration(
                          prefixIcon: Icon(Icons.search, size: 20),
                          hintText: 'Search projects or clients',
                        ),
                        onChanged: (v) => setState(() => _query = v),
                      ),
                    ],
                  ]),
                ),
                Expanded(child: _creating ? _createForm(context) : _projectList(context, snap, all)),
                SafeArea(
                  top: false,
                  child: Padding(
                    padding: const EdgeInsets.fromLTRB(20, 8, 20, 12),
                    child: Row(children: [
                      if (_creating)
                        TextButton(onPressed: () => setState(() => _creating = false), child: const Text('Back')),
                      const Spacer(),
                      FilledButton(
                        onPressed: _canSubmit ? () => _submit(all) : null,
                        child: Text(_creating ? 'Create & move' : 'Move'),
                      ),
                    ]),
                  ),
                ),
              ],
            );
          },
        ),
      ),
    );
  }

  Widget _projectList(BuildContext context, AsyncSnapshot<List<Project>> snap, List<Project> all) {
    if (snap.hasError) return ErrorView(error: snap.error!);
    if (snap.data == null) return const LoadingView();
    final filtered = filterMoveProjects(all, _query);
    return ListView(
      padding: scrollPadding(context, const EdgeInsets.fromLTRB(12, 0, 12, 8)),
      children: [
        if (widget.canCreate)
          ListTile(
            key: const Key('move-create-project'),
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(AppRadius.sm),
              side: BorderSide(color: Theme.of(context).dividerColor),
            ),
            leading: const IconBadge(icon: Icons.add_rounded, size: 36),
            title: const Text('Create new project'),
            onTap: () => setState(() => _creating = true),
          ),
        if (filtered.isEmpty)
          Padding(
            padding: const EdgeInsets.only(top: 24),
            child: EmptyState(
              icon: Icons.folder_open,
              title: all.isEmpty ? 'No projects yet' : 'No matches',
              compact: true,
            ),
          ),
        for (final p in filtered)
          Builder(builder: (context) {
            final current = p.id == widget.meeting.link.projectId;
            final selected = p.id == _selectedId;
            return ListTile(
              key: Key('move-project-${p.id}'),
              enabled: !current,
              selected: selected,
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(AppRadius.sm)),
              leading: const IconBadge(icon: Icons.folder_outlined, size: 36),
              title: Text(p.name, maxLines: 1, overflow: TextOverflow.ellipsis),
              subtitle: Text(p.leadName, maxLines: 1, overflow: TextOverflow.ellipsis),
              trailing: current
                  ? const Text('Current')
                  : (selected ? const Icon(Icons.check_circle_rounded) : null),
              onTap: current ? null : () => setState(() => _selectedId = p.id),
            );
          }),
      ],
    );
  }

  Widget _createForm(BuildContext context) {
    final link = widget.meeting.link;
    return StreamBuilder<List<Lead>>(
      stream: widget.leads,
      builder: (context, snap) {
        final options = <({String id, String name})>[
          for (final l in snap.data ?? const <Lead>[]) (id: l.id, name: l.name),
        ];
        if (link.leadId != null && !options.any((o) => o.id == link.leadId)) {
          options.insert(0, (id: link.leadId!, name: link.leadName.isEmpty ? 'Meeting client' : link.leadName));
        }
        final value = options.any((o) => o.id == _leadId) ? _leadId : null;
        return ListView(
          padding: scrollPadding(context, const EdgeInsets.fromLTRB(20, 0, 20, 8)),
          children: [
            TextField(
              key: const Key('move-new-project-name'),
              controller: _name,
              autofocus: true,
              maxLength: 160,
              textInputAction: TextInputAction.done,
              decoration: const InputDecoration(labelText: 'New project name'),
              onChanged: (_) => setState(() {}),
            ),
            const SizedBox(height: 8),
            DropdownButtonFormField<String>(
              key: const Key('move-new-project-client'),
              initialValue: value,
              isExpanded: true,
              decoration: const InputDecoration(labelText: 'Client'),
              items: [
                for (final o in options) DropdownMenuItem(value: o.id, child: Text(o.name, overflow: TextOverflow.ellipsis)),
              ],
              onChanged: (v) => setState(() => _leadId = v),
            ),
            if (options.isEmpty)
              Padding(
                padding: const EdgeInsets.only(top: 8),
                child: Text(
                  snap.connectionState == ConnectionState.waiting && widget.leads != null
                      ? 'Loading clients…'
                      : 'This meeting has no client, and you cannot view clients to pick one.',
                  style: Theme.of(context).textTheme.bodySmall,
                ),
              ),
          ],
        );
      },
    );
  }
}
