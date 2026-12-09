import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import '../../../shared/widgets/scroll_padding.dart';

import '../../../app/app_stage.dart';
import '../../../core/permissions/app_permissions.dart';
import '../../../shared/widgets/common.dart';
import '../../../shared/widgets/state_views.dart';
import '../../leads/data/lead_repository.dart';
import '../../leads/domain/lead.dart';
import '../../organizations/presentation/organization_cubit.dart';
import '../data/project_repository.dart';
import '../domain/project.dart';
import 'project_cubits.dart';
import 'widgets/project_card.dart';

class ProjectsScreen extends StatelessWidget {
  const ProjectsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final orgState = context.watch<OrganizationCubit>().state;
    final canViewAll = orgState.permissions.can(AppPermission.projectsView);
    return BlocProvider(
      key: ValueKey('${orgState.activeOrganizationId}:$canViewAll'),
      create: (context) => ProjectListCubit(
        context.read<ProjectRepository>(),
        orgId: orgState.orgId,
        uid: orgState.uid!,
        canViewAll: canViewAll,
      ),
      child: _ProjectsView(canViewAll: canViewAll),
    );
  }
}

class _ProjectsView extends StatelessWidget {
  const _ProjectsView({required this.canViewAll});
  final bool canViewAll;

  Future<void> _newProject(BuildContext context) async {
    final lead = await showModalBottomSheet<Lead>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (_) => const _LeadPicker(),
    );
    if (lead != null && context.mounted) context.push(AppRoutes.newProjectInProjects(lead.id));
  }

  @override
  Widget build(BuildContext context) {
    final p = context.watch<OrganizationCubit>().state.permissions;
    final canCreate = p.can(AppPermission.projectsCreate) && p.can(AppPermission.leadsView);
    return BlocBuilder<ProjectListCubit, ProjectListState>(
      builder: (context, state) {
        final cubit = context.read<ProjectListCubit>();
        return Scaffold(
          appBar: AppBar(
            title: Text(canViewAll ? 'Projects' : 'My projects'),
            actions: [
              PopupMenuButton<ProjectStatus?>(
                tooltip: 'Filter by status',
                icon: Badge(
                  isLabelVisible: state.status != null,
                  smallSize: 8,
                  child: const Icon(Icons.filter_list_rounded),
                ),
                onSelected: cubit.setStatus,
                itemBuilder: (_) => [
                  CheckedPopupMenuItem<ProjectStatus?>(value: null, checked: state.status == null, child: const Text('All statuses')),
                  for (final s in ProjectStatus.values)
                    CheckedPopupMenuItem<ProjectStatus?>(value: s, checked: state.status == s, child: Text(s.label)),
                ],
              ),
            ],
          ),
          floatingActionButton: canCreate
              ? FloatingActionButton.extended(
                  onPressed: () => _newProject(context),
                  icon: const Icon(Icons.add),
                  label: const Text('New project'),
                )
              : null,
          body: Column(
            children: [
              if (state.status != null)
                Padding(
                  padding: const EdgeInsets.fromLTRB(16, 8, 16, 0),
                  child: Align(
                    alignment: Alignment.centerLeft,
                    child: InputChip(
                      label: Text(state.status!.label),
                      onDeleted: () => cubit.setStatus(null),
                    ),
                  ),
                ),
              Expanded(
                child: ViewStateView<List<Project>>(
                  state: state.page,
                  onRetry: cubit.retry,
                  data: (projects) => projects.isEmpty
                      ? EmptyState(
                          icon: Icons.folder_open,
                          title: state.status == null ? 'No projects yet' : 'No ${state.status!.label} projects',
                          message: canViewAll
                              ? (canCreate ? 'Tap "New project" and choose the client it is for.' : 'Projects will appear here.')
                              : 'Projects you are assigned to will appear here.',
                        )
                      : ContentWidth(
                          child: ListView.builder(
                            padding: scrollPadding(context, const EdgeInsets.fromLTRB(16, 8, 16, 80)),
                            itemCount: projects.length + (state.mayHaveMore ? 1 : 0),
                            itemBuilder: (context, i) => i == projects.length
                                ? OutlinedButton(onPressed: cubit.loadMore, child: const Text('Load more'))
                                : Padding(padding: const EdgeInsets.only(bottom: 8), child: ProjectCard(project: projects[i])),
                          ),
                        ),
                ),
              ),
            ],
          ),
        );
      },
    );
  }
}

/// Choose the lead (client) a new project belongs to.
class _LeadPicker extends StatefulWidget {
  const _LeadPicker();

  @override
  State<_LeadPicker> createState() => _LeadPickerState();
}

class _LeadPickerState extends State<_LeadPicker> {
  String _query = '';
  late final Stream<List<Lead>> _leads;

  @override
  void initState() {
    super.initState();
    final orgId = context.read<OrganizationCubit>().state.orgId;
    _leads = context.read<LeadRepository>().watchLeads(orgId, const LeadFilter(), limit: 100);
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
              Text('New project for…', style: theme.textTheme.titleLarge),
              const SizedBox(height: 12),
              TextField(
                decoration: const InputDecoration(prefixIcon: Icon(Icons.search), hintText: 'Search leads'),
                onChanged: (v) => setState(() => _query = v.trim()),
              ),
            ]),
          ),
          Expanded(
            child: StreamBuilder<List<Lead>>(
              stream: _leads,
              builder: (context, snap) {
                if (snap.hasError) return ErrorView(error: snap.error!);
                final list = snap.data;
                if (list == null) return const LoadingView();
                final filtered = list.where((l) => l.matches(_query)).toList();
                if (filtered.isEmpty) {
                  return EmptyState(
                    icon: Icons.person_search_outlined,
                    title: list.isEmpty ? 'No leads yet' : 'No matches',
                    message: list.isEmpty ? 'Add a lead first; projects belong to a lead.' : null,
                    compact: true,
                  );
                }
                return ListView.builder(
                  padding: scrollPadding(context, const EdgeInsets.fromLTRB(12, 0, 12, 24)),
                  itemCount: filtered.length,
                  itemBuilder: (context, i) {
                    final l = filtered[i];
                    return ListTile(
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                      leading: NameAvatar(name: l.name, radius: 18),
                      title: Text(l.name, maxLines: 1, overflow: TextOverflow.ellipsis),
                      subtitle: l.companyName.isEmpty ? null : Text(l.companyName, maxLines: 1, overflow: TextOverflow.ellipsis),
                      onTap: () => Navigator.of(context).pop(l),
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
