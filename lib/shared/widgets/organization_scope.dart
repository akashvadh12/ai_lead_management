import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../features/organizations/presentation/organization_cubit.dart';
import '../../features/team/data/team_repository.dart';
import '../../features/team/presentation/team_cubits.dart';

/// Provides organisation-scoped Cubits (currently the member directory) to
/// everything inside the main navigation shell. Rebuilt when the active
/// organisation changes (keyed by organisation id).
class OrganizationScope extends StatelessWidget {
  const OrganizationScope({super.key, required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) {
    final orgId = context.read<OrganizationCubit>().state.activeOrganizationId;
    if (orgId == null) return child;
    return BlocProvider(
      create: (context) => MembersCubit(context.read<TeamRepository>(), orgId),
      child: child,
    );
  }
}
