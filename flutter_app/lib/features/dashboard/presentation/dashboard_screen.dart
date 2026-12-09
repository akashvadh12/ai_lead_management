import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import '../../../shared/widgets/scroll_padding.dart';

import '../../../app/app_stage.dart';
import '../../../app/theme/app_palette.dart';
import '../../../core/permissions/app_permissions.dart';
import '../../../core/state/view_state.dart';
import '../../../shared/widgets/common.dart';
import '../../../shared/widgets/state_views.dart';
import '../../authentication/presentation/session_cubit.dart';
import '../../meetings/data/meeting_repository.dart';
import '../../meetings/domain/meeting.dart';
import '../../meetings/presentation/meeting_cubits.dart';
import '../../meetings/presentation/widgets/meeting_ui.dart';
import '../../organizations/presentation/organization_cubit.dart';
import '../data/dashboard_repository.dart';
import 'dashboard_cubit.dart';

/// Home: start a meeting by name, a few key numbers, and recent meetings.
class DashboardScreen extends StatelessWidget {
  const DashboardScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final org = context.watch<OrganizationCubit>().state;
    final permissions = org.permissions;
    final canViewAll = canViewAllMeetings(org);
    return MultiBlocProvider(
      key: ValueKey('${org.activeOrganizationId}:${permissions.permissions.length}'),
      providers: [
        BlocProvider(
          create: (context) => DashboardCubit(
            context.read<DashboardRepository>(),
            orgId: org.orgId,
            uid: org.uid!,
            permissions: permissions,
          ),
        ),
        BlocProvider(
          create: (context) => MeetingListCubit(
            context.read<MeetingRepository>(),
            orgId: org.orgId,
            uid: org.uid!,
            canViewAll: canViewAll,
            limit: 5,
          ),
        ),
      ],
      child: const _DashboardView(),
    );
  }
}

class _DashboardView extends StatelessWidget {
  const _DashboardView();

  @override
  Widget build(BuildContext context) {
    final orgName = context.select<OrganizationCubit, String>((c) => c.state.organization?.name ?? '');
    final roleLabel = context.select<OrganizationCubit, String>((c) => c.state.permissions.role.label);
    final membershipCount = context.select<OrganizationCubit, int>((c) => c.state.memberships.length);
    final canRecord = context.select<OrganizationCubit, bool>((c) => c.state.permissions.can(AppPermission.meetingsRecord));
    final name = context.select<SessionCubit, String>((c) => c.state.displayName);
    final theme = Theme.of(context);
    return Scaffold(
      appBar: AppBar(
        title: Row(
          children: [
            const AppLogo(size: 32),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(orgName, style: theme.textTheme.titleMedium, overflow: TextOverflow.ellipsis),
                  Text(roleLabel, style: theme.textTheme.labelSmall),
                ],
              ),
            ),
          ],
        ),
        actions: [
          if (membershipCount > 1)
            IconButton(
              tooltip: 'Switch organization',
              icon: const Icon(Icons.swap_horiz),
              onPressed: () => context.go(AppRoutes.organizations),
            ),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: () => context.read<DashboardCubit>().refresh(),
        child: ContentWidth(
          maxWidth: 900,
          child: ListView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: scrollPadding(context, const EdgeInsets.fromLTRB(16, 8, 16, 24)),
            children: [
              if (canRecord)
                RepaintBoundary(child: _StartMeetingCard(greeting: 'Hello, ${name.split(' ').first}'))
              else
                Padding(
                  padding: const EdgeInsets.only(bottom: 8),
                  child: Text('Hello, ${name.split(' ').first}', style: theme.textTheme.headlineSmall),
                ),
              const SizedBox(height: 20),
              BlocBuilder<DashboardCubit, ViewState<DashboardStats>>(
                builder: (context, state) => switch (state) {
                  ViewLoading() => const SizedBox(height: 88, child: LoadingView()),
                  ViewFailure(:final error) => ErrorView(error: error, onRetry: context.read<DashboardCubit>().refresh),
                  ViewData(data: final stats) => _StatsRow(stats: stats),
                },
              ),
              const SizedBox(height: 20),
              SectionLabel(
                'Recent meetings',
                trailing: TextButton(onPressed: () => context.go(AppRoutes.meetings), child: const Text('View all')),
              ),
              BlocBuilder<MeetingListCubit, ViewState<List<Meeting>>>(
                builder: (context, state) => ViewStateView<List<Meeting>>(
                  state: state,
                  onRetry: context.read<MeetingListCubit>().retry,
                  data: (meetings) => meetings.isEmpty
                      ? EmptyState(
                          icon: Icons.graphic_eq,
                          title: 'No meetings yet',
                          message: canRecord
                              ? 'Type a meeting name above and tap Start.'
                              : 'Meetings recorded by your team will appear here.',
                          compact: true,
                        )
                      : Column(
                          children: [
                            for (final m in meetings)
                              Padding(
                                padding: const EdgeInsets.only(bottom: 8),
                                child: RepaintBoundary(child: MeetingTile(meeting: m)),
                              ),
                          ],
                        ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Brand gradient card: type a meeting name and start recording.
class _StartMeetingCard extends StatefulWidget {
  const _StartMeetingCard({required this.greeting});
  final String greeting;

  @override
  State<_StartMeetingCard> createState() => _StartMeetingCardState();
}

class _StartMeetingCardState extends State<_StartMeetingCard> {
  final _name = TextEditingController();

  @override
  void dispose() {
    _name.dispose();
    super.dispose();
  }

  void _start() {
    final title = _name.text.trim();
    FocusScope.of(context).unfocus();
    context.push(AppRoutes.startMeeting(title: title, autostart: title.isNotEmpty));
    _name.clear();
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    const onBrand = Colors.white;
    return Container(
      padding: const EdgeInsets.fromLTRB(20, 20, 20, 20),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(24),
        gradient: const LinearGradient(
          colors: [AppPalette.brand, AppPalette.accent],
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
        ),
        boxShadow: [
          BoxShadow(color: AppPalette.brand.withValues(alpha: 0.16), blurRadius: 18, offset: const Offset(0, 6)),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(widget.greeting, style: theme.textTheme.bodyMedium?.copyWith(color: onBrand.withValues(alpha: 0.85))),
          const SizedBox(height: 4),
          Text('Start a meeting',
              style: theme.textTheme.headlineSmall?.copyWith(color: onBrand, fontWeight: FontWeight.w700)),
          const SizedBox(height: 4),
          Text('Record it here. AI writes the transcript, summary and next steps.',
              style: theme.textTheme.bodySmall?.copyWith(color: onBrand.withValues(alpha: 0.85))),
          const SizedBox(height: 16),
          TextField(
            controller: _name,
            textCapitalization: TextCapitalization.sentences,
            textInputAction: TextInputAction.go,
            onSubmitted: (_) => _start(),
            style: const TextStyle(color: Color(0xFF1B1428)),
            cursorColor: AppPalette.brand,
            decoration: InputDecoration(
              hintText: 'Meeting name',
              hintStyle: const TextStyle(color: AppPalette.mutedText),
              prefixIcon: const Icon(Icons.edit_note_rounded, color: AppPalette.brand),
              filled: true,
              fillColor: Colors.white,
              border: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: BorderSide.none),
              enabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: BorderSide.none),
              focusedBorder: OutlineInputBorder(
                borderRadius: BorderRadius.circular(14),
                borderSide: const BorderSide(color: AppPalette.gold, width: 2),
              ),
            ),
          ),
          const SizedBox(height: 12),
          SizedBox(
            width: double.infinity,
            child: FilledButton.icon(
              style: FilledButton.styleFrom(
                backgroundColor: Colors.white,
                foregroundColor: AppPalette.brand,
              ),
              onPressed: _start,
              icon: const Icon(Icons.mic_rounded),
              label: const Text('Start'),
            ),
          ),
        ],
      ),
    );
  }
}

/// Three key numbers.
class _StatsRow extends StatelessWidget {
  const _StatsRow({required this.stats});
  final DashboardStats stats;

  @override
  Widget build(BuildContext context) {
    final candidates = <(String, int?, IconData, Color, String)>[
      ('Open leads', stats.openLeads, Icons.trending_up_rounded, AppPalette.brand, AppRoutes.leads),
      ('Assigned to me', stats.myLeads, Icons.assignment_ind_outlined, AppPalette.brand, AppRoutes.leads),
      ('Active projects', stats.activeProjects, Icons.rocket_launch_outlined, AppPalette.accent, AppRoutes.projects),
      ('Converted', stats.convertedLeads, Icons.verified_outlined, AppPalette.gold, AppRoutes.leads),
      ('Projects', stats.totalProjects, Icons.folder_outlined, AppPalette.accent, AppRoutes.projects),
    ];
    final tiles = candidates.where((t) => t.$2 != null).take(3).toList();
    if (tiles.isEmpty) return const SizedBox.shrink();
    return Row(
      children: [
        for (var i = 0; i < tiles.length; i++) ...[
          if (i > 0) const SizedBox(width: 10),
          Expanded(child: _StatTile(label: tiles[i].$1, value: tiles[i].$2!, icon: tiles[i].$3, color: tiles[i].$4, route: tiles[i].$5)),
        ],
      ],
    );
  }
}

class _StatTile extends StatelessWidget {
  const _StatTile({required this.label, required this.value, required this.icon, required this.color, required this.route});
  final String label;
  final int value;
  final IconData icon;
  final Color color;
  final String route;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Card(
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: () => context.go(route),
        child: Padding(
          padding: const EdgeInsets.all(12),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              IconBadge(icon: icon, color: color, size: 32),
              const SizedBox(height: 10),
              Text('$value', style: theme.textTheme.titleLarge?.copyWith(fontWeight: FontWeight.w700)),
              Text(label, style: theme.textTheme.bodySmall, maxLines: 1, overflow: TextOverflow.ellipsis),
            ],
          ),
        ),
      ),
    );
  }
}
