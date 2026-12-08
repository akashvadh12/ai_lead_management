import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../../core/permissions/app_permissions.dart';
import '../../../shared/widgets/common.dart';
import '../../../shared/widgets/state_views.dart';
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

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: Text(canViewAll ? 'Projects' : 'My projects')),
      body: BlocBuilder<ProjectListCubit, ProjectListState>(
        builder: (context, state) {
          final cubit = context.read<ProjectListCubit>();
          return Column(
            children: [
              SizedBox(
                height: 52,
                child: ListView(
                  scrollDirection: Axis.horizontal,
                  padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                  children: [
                    Padding(
                      padding: const EdgeInsets.only(right: 8),
                      child: ChoiceChip(label: const Text('All'), selected: state.status == null, onSelected: (_) => cubit.setStatus(null)),
                    ),
                    for (final s in ProjectStatus.values)
                      Padding(
                        padding: const EdgeInsets.only(right: 8),
                        child: ChoiceChip(
                          label: Text(s.label),
                          selected: state.status == s,
                          onSelected: (on) => cubit.setStatus(on ? s : null),
                        ),
                      ),
                  ],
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
                              ? 'Projects are created from a lead. Open a lead and tap "New project".'
                              : 'Projects you are assigned to will appear here.',
                        )
                      : ContentWidth(
                          child: ListView.builder(
                            padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
                            itemCount: projects.length + (state.mayHaveMore ? 1 : 0),
                            itemBuilder: (context, i) => i == projects.length
                                ? OutlinedButton(onPressed: cubit.loadMore, child: const Text('Load more'))
                                : Padding(padding: const EdgeInsets.only(bottom: 8), child: ProjectCard(project: projects[i])),
                          ),
                        ),
                ),
              ),
            ],
          );
        },
      ),
    );
  }
}
