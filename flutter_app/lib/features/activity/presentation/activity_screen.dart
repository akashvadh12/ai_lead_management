import 'package:flutter/material.dart';
import '../../../shared/widgets/motion.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../../core/permissions/app_permissions.dart';
import '../../../core/state/view_state.dart';
import '../../../shared/widgets/common.dart';
import '../../../shared/widgets/scroll_padding.dart';
import '../../../shared/widgets/state_views.dart';
import '../../organizations/presentation/organization_cubit.dart';
import '../data/activity_repository.dart';
import '../domain/activity_log.dart';
import 'activity_cubits.dart';
import 'activity_list.dart';

class ActivityScreen extends StatelessWidget {
  const ActivityScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final orgState = context.watch<OrganizationCubit>().state;
    if (!orgState.permissions.can(AppPermission.activityView)) {
      return Scaffold(
        appBar: AppBar(title: const Text('Activity')),
        body: const EmptyState(icon: Icons.lock_outline, title: 'No access', message: 'Your role cannot view activity history.'),
      );
    }
    return BlocProvider(
      create: (context) => OrgActivityCubit(context.read<ActivityRepository>(), orgState.orgId),
      child: Scaffold(
        appBar: AppBar(title: const Text('Activity')),
        body: BlocBuilder<OrgActivityCubit, ViewState<List<ActivityLog>>>(
          builder: (context, state) => ViewStateView<List<ActivityLog>>(
            state: state,
            loading: const SkeletonList(itemHeight: 56),
            onRetry: context.read<OrgActivityCubit>().retry,
            data: (logs) => logs.isEmpty
                ? const EmptyState(icon: Icons.history, title: 'No activity yet', message: 'Changes to leads, projects and members appear here.')
                : ContentWidth(
                    child: ListView.separated(
                      padding: scrollPadding(context, const EdgeInsets.symmetric(vertical: 8)),
                      itemCount: logs.length,
                      separatorBuilder: (_, _) => const Divider(height: 1),
                      itemBuilder: (_, i) => StaggerIn(index: i, child: ActivityTile(log: logs[i])),
                    ),
                  ),
          ),
        ),
      ),
    );
  }
}
