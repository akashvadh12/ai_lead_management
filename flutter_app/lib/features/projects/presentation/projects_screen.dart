import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import '../../../shared/widgets/scroll_padding.dart';

import '../../../app/app_stage.dart';
import '../../../core/permissions/app_permissions.dart';
import '../../../shared/widgets/common.dart';
import '../../../shared/widgets/state_views.dart';
import '../../organizations/presentation/organization_cubit.dart';
import '../data/project_repository.dart';
import '../domain/project.dart';
import 'project_cubits.dart';
import '../../../shared/widgets/motion.dart';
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

class _ProjectsView extends StatefulWidget {
  const _ProjectsView({required this.canViewAll});
  final bool canViewAll;

  @override
  State<_ProjectsView> createState() => _ProjectsViewState();
}

class _ProjectsViewState extends State<_ProjectsView> {
  final _search = TextEditingController();
  String _query = '';

  @override
  void dispose() {
    _search.dispose();
    super.dispose();
  }

  bool _matches(Project p, String q) {
    if (q.isEmpty) return true;
    final needle = q.toLowerCase();
    return p.name.toLowerCase().contains(needle) ||
        p.leadName.toLowerCase().contains(needle) ||
        p.leads.any((l) => l.name.toLowerCase().contains(needle)) ||
        p.category.label.toLowerCase().contains(needle) ||
        p.status.label.toLowerCase().contains(needle) ||
        p.description.toLowerCase().contains(needle);
  }

  @override
  Widget build(BuildContext context) {
    final p = context.watch<OrganizationCubit>().state.permissions;
    final canCreate = p.can(AppPermission.projectsCreate) && p.can(AppPermission.leadsView);
    final canUpdate = p.can(AppPermission.projectsUpdate);
    final canDelete = p.can(AppPermission.projectsDelete);
    return BlocBuilder<ProjectListCubit, ProjectListState>(
      builder: (context, state) {
        final cubit = context.read<ProjectListCubit>();
        return Scaffold(
          appBar: AppBar(
            title: Text(widget.canViewAll ? 'Projects' : 'My projects'),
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
              heroTag: null,
                  onPressed: () => context.push(AppRoutes.newProjectStandalone),
                  icon: const Icon(Icons.add),
                  label: const Text('New project'),
                )
              : null,
          body: Column(
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 8, 16, 8),
                child: ContentWidth(
                  child: TextField(
                    controller: _search,
                    decoration: InputDecoration(
                      hintText: 'Search project, lead, category…',
                      prefixIcon: const Icon(Icons.search),
                      suffixIcon: ValueListenableBuilder<TextEditingValue>(
                        valueListenable: _search,
                        builder: (context, value, _) => value.text.isEmpty
                            ? const SizedBox.shrink()
                            : IconButton(
                                tooltip: 'Clear search',
                                icon: const Icon(Icons.clear),
                                onPressed: () {
                                  _search.clear();
                                  setState(() => _query = '');
                                },
                              ),
                      ),
                    ),
                    onChanged: (v) => setState(() => _query = v.trim()),
                  ),
                ),
              ),
              if (state.status != null)
                Padding(
                  padding: const EdgeInsets.fromLTRB(16, 0, 16, 4),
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
                  loading: const SkeletonList(),
                  onRetry: cubit.retry,
                  data: (allProjects) {
                    final projects = allProjects.where((proj) => _matches(proj, _query)).toList();
                    if (projects.isEmpty) {
                      final hasSearch = _query.isNotEmpty;
                      return EmptyState(
                        icon: hasSearch ? Icons.search_off : Icons.folder_open,
                        title: hasSearch
                            ? 'No matching projects'
                            : (state.status == null ? 'No projects yet' : 'No ${state.status!.label} projects'),
                        message: hasSearch
                            ? 'Try a different search term or clear the search.'
                            : (widget.canViewAll
                                ? (canCreate ? 'Tap "New project" to create a project.' : 'Projects will appear here.')
                                : 'Projects you are assigned to will appear here.'),
                        action: hasSearch
                            ? OutlinedButton(
                                onPressed: () {
                                  _search.clear();
                                  setState(() => _query = '');
                                },
                                child: const Text('Clear search'),
                              )
                            : null,
                      );
                    }
                    return ContentWidth(
                      child: ListView.builder(
                        padding: scrollPadding(context, const EdgeInsets.fromLTRB(16, 4, 16, 80)),
                        itemCount: projects.length + (state.mayHaveMore && _query.isEmpty ? 1 : 0),
                        itemBuilder: (context, i) {
                          if (i == projects.length) {
                            return AppButton.secondary(onPressed: cubit.loadMore, icon: Icons.expand_more_rounded, label: 'Load more');
                          }
                          final project = projects[i];
                          final card = StaggerIn(
                            index: i,
                            child: ProjectCard(
                              project: project,
                              onEdit: canUpdate ? () => context.push(AppRoutes.editProject(project.leadId, project.id)) : null,
                              onDelete: canDelete ? () => _confirmDeleteProject(context, project) : null,
                            ),
                          );
                          return Padding(
                            padding: const EdgeInsets.only(bottom: 8),
                            child: canDelete
                                ? Dismissible(
                                    key: ValueKey('project-${project.id}'),
                                    direction: DismissDirection.endToStart,
                                    confirmDismiss: (_) => _confirmDeleteProject(context, project),
                                    background: const _SwipeDeleteBackground(),
                                    child: card,
                                  )
                                : card,
                          );
                        },
                      ),
                    );
                  },
                ),
              ),
            ],
          ),
        );
      },
    );
  }

  Future<bool> _confirmDeleteProject(BuildContext context, Project project) async {
    final ok = await confirmDialog(
      context,
      title: 'Delete ${project.name}?',
      message: 'This permanently deletes the project and its analyses. This cannot be undone.',
      confirmLabel: 'Delete',
      destructive: true,
    );
    if (!ok || !context.mounted) return false;
    final orgId = context.read<OrganizationCubit>().state.orgId;
    return runGuarded(
      context,
      () => context.read<ProjectRepository>().deleteProject(
            orgId: orgId,
            leadId: project.leadId,
            projectId: project.id,
          ),
      successMessage: 'Project deleted',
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
