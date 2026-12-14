import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../features/organizations/presentation/organization_cubit.dart';
import '../../features/team/data/team_repository.dart';
import '../../features/team/presentation/team_cubits.dart';

/// Provides organisation-scoped [MembersCubit] to every route without
/// reparenting [child] when the active organisation changes.
class OrganizationScope extends StatefulWidget {
  const OrganizationScope({super.key, required this.child});

  final Widget child;

  @override
  State<OrganizationScope> createState() => _OrganizationScopeState();
}

class _OrganizationScopeState extends State<OrganizationScope> {
  String? _orgId;
  MembersCubit? _cubit;

  void _syncCubit(String? orgId) {
    if (_cubit != null && _orgId == orgId) return;
    final old = _cubit;
    _orgId = orgId;
    _cubit = MembersCubit(context.read<TeamRepository>(), orgId);
    old?.close();
  }

  @override
  void dispose() {
    _cubit?.close();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final orgId = context.select<OrganizationCubit, String?>((c) => c.state.activeOrganizationId);
    _syncCubit(orgId);
    return BlocProvider<MembersCubit>.value(
      value: _cubit!,
      child: widget.child,
    );
  }
}
