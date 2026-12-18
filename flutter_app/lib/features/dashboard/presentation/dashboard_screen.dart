import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import '../../../shared/widgets/scroll_padding.dart';

import '../../../app/app_stage.dart';
import '../../../app/theme/app_palette.dart';
import '../../../app/theme/app_tokens.dart';
import '../../../core/permissions/app_permissions.dart';
import '../../../core/permissions/permission_set.dart';
import '../../../core/utils/firestore_utils.dart';
import '../../../shared/widgets/common.dart';
import '../../../shared/widgets/state_views.dart';
import '../../app_version/data/app_version_service.dart';
import '../../app_version/presentation/update_available_dialog.dart';
import '../../authentication/presentation/session_cubit.dart';
import '../../meetings/data/meeting_repository.dart';
import '../../meetings/domain/meeting.dart';
import '../../meetings/presentation/widgets/meeting_ui.dart';
import '../../organizations/presentation/organization_cubit.dart';
import '../data/dashboard_repository.dart';

/// Home: start a meeting by name, live key numbers, and recent meetings via StreamBuilder.
class DashboardScreen extends StatelessWidget {
  const DashboardScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final org = context.watch<OrganizationCubit>().state;
    return _DashboardView(
      orgId: org.orgId,
      uid: org.uid ?? '',
      permissions: org.permissions,
      canViewAll: canViewAllMeetings(org),
    );
  }
}

class _DashboardView extends StatefulWidget {
  const _DashboardView({
    required this.orgId,
    required this.uid,
    required this.permissions,
    required this.canViewAll,
  });

  final String orgId;
  final String uid;
  final PermissionSet permissions;
  final bool canViewAll;

  @override
  State<_DashboardView> createState() => _DashboardViewState();
}

class _DashboardViewState extends State<_DashboardView> with WidgetsBindingObserver {
  late Stream<DashboardStats> _statsStream;
  late Stream<List<Meeting>> _meetingsStream;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _initStreams();
    WidgetsBinding.instance.addPostFrameCallback((_) => _checkAppVersion());
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) {
      _checkAppVersion();
    }
  }

  Future<void> _checkAppVersion() async {
    if (!mounted) return;
    final service = context.read<AppVersionService>();
    final info = await service.checkForUpdate();
    if (!mounted || info == null || !info.updateAvailable) return;
    await showUpdateAvailableDialog(context, info: info, service: service);
  }

  @override
  void didUpdateWidget(covariant _DashboardView oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.orgId != widget.orgId ||
        oldWidget.uid != widget.uid ||
        oldWidget.canViewAll != widget.canViewAll ||
        oldWidget.permissions.permissions.length != widget.permissions.permissions.length) {
      _initStreams();
    }
  }

  void _initStreams() {
    _statsStream = context.read<DashboardRepository>().watchStats(
          orgId: widget.orgId,
          uid: widget.uid,
          permissions: widget.permissions,
        );
    _meetingsStream = context.read<MeetingRepository>().watchMeetings(
          orgId: widget.orgId,
          uid: widget.uid,
          canViewAll: widget.canViewAll,
          limit: 5,
        );
  }

  Future<void> _refresh() async {
    SqlSyncBus.instance.notifyChannels(const ['dashboard', 'leads', 'projects', 'team', 'meetings']);
  }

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
            const AppLogo(size: 30),
            const SizedBox(width: AppSpacing.sm),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(orgName, style: theme.textTheme.titleMedium, overflow: TextOverflow.ellipsis),
                  Text(roleLabel, style: theme.textTheme.bodySmall),
                ],
              ),
            ),
          ],
        ),
        actions: [
          if (membershipCount > 1)
            IconButton(
              tooltip: 'Switch organization',
              icon: const Icon(Icons.swap_horiz_rounded),
              onPressed: () => context.go(AppRoutes.organizations),
            ),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: _refresh,
        child: ContentWidth(
          maxWidth: 900,
          child: ListView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: scrollPadding(context, AppSpacing.pagePadding),
            children: [
              if (canRecord)
                RepaintBoundary(child: _StartMeetingCard(greeting: 'Hello, ${name.split(' ').first}'))
              else
                _Greeting(text: 'Hello, ${name.split(' ').first}'),
              const SizedBox(height: AppSpacing.lg),
              StreamBuilder<DashboardStats>(
                stream: _statsStream,
                builder: (context, snapshot) {
                  if (snapshot.hasError && !snapshot.hasData) {
                    return ErrorView(
                      error: snapshot.error!,
                      onRetry: () => SqlSyncBus.instance.notify('dashboard'),
                    );
                  }
                  if (!snapshot.hasData) {
                    return const SizedBox(height: 88, child: LoadingView());
                  }
                  return _StatsRow(stats: snapshot.data!);
                },
              ),
              const SizedBox(height: AppSpacing.lg),
              SectionLabel(
                'Recent meetings',
                trailing: TextButton(onPressed: () => context.go(AppRoutes.meetings), child: const Text('View all')),
              ),
              StreamBuilder<List<Meeting>>(
                stream: _meetingsStream,
                builder: (context, snapshot) {
                  if (snapshot.hasError && !snapshot.hasData) {
                    return ErrorView(
                      error: snapshot.error!,
                      onRetry: () => SqlSyncBus.instance.notify('meetings'),
                    );
                  }
                  if (!snapshot.hasData) {
                    return const SizedBox(height: 120, child: LoadingView());
                  }
                  final meetings = snapshot.data!;
                  if (meetings.isEmpty) {
                    return EmptyState(
                      icon: Icons.graphic_eq,
                      title: 'No meetings yet',
                      message: canRecord
                          ? 'Type a meeting name above and tap Start.'
                          : 'Meetings recorded by your team will appear here.',
                      compact: true,
                    );
                  }
                  return Column(
                    children: [
                      for (final m in meetings)
                        Padding(
                          padding: const EdgeInsets.only(bottom: 8),
                          child: RepaintBoundary(child: MeetingTile(meeting: m)),
                        ),
                    ],
                  );
                },
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Start-a-meeting panel: type a meeting name and start recording.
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
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        _Greeting(text: widget.greeting),
        const SizedBox(height: AppSpacing.md),
        SectionCard(
          padding: const EdgeInsets.all(AppSpacing.md),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                children: [
                  const IconBadge(icon: Icons.mic_none_rounded, size: 40),
                  const SizedBox(width: AppSpacing.sm),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text('Start a meeting', style: theme.textTheme.titleMedium),
                        const SizedBox(height: 2),
                        Text(
                          'AI writes the transcript, summary and next steps.',
                          style: theme.textTheme.bodySmall,
                        ),
                      ],
                    ),
                  ),
                ],
              ),
              const SizedBox(height: AppSpacing.md),
              TextField(
                controller: _name,
                textCapitalization: TextCapitalization.sentences,
                textInputAction: TextInputAction.go,
                onSubmitted: (_) => _start(),
                decoration: const InputDecoration(
                  labelText: 'Meeting name',
                  hintText: 'e.g. Discovery call with Acme',
                  prefixIcon: Icon(Icons.edit_note_rounded, size: 20),
                ),
              ),
              const SizedBox(height: AppSpacing.sm),
              AppButton.primary(onPressed: _start, icon: Icons.mic_rounded, label: 'Start recording'),
            ],
          ),
        ),
      ],
    );
  }
}

class _Greeting extends StatelessWidget {
  const _Greeting({required this.text});
  final String text;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Padding(
      padding: const EdgeInsets.only(left: 2, top: AppSpacing.xs),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(text, style: theme.textTheme.headlineSmall),
          const SizedBox(height: 2),
          Text("Here's what's happening in your workspace.", style: theme.textTheme.bodyMedium?.copyWith(color: theme.colorScheme.onSurfaceVariant)),
        ],
      ),
    );
  }
}

/// Horizontal swipeable stat cards (mirrors whatsapp_crm's dashboard stat carousel).
class _StatsRow extends StatefulWidget {
  const _StatsRow({required this.stats});
  final DashboardStats stats;

  @override
  State<_StatsRow> createState() => _StatsRowState();
}

class _StatsRowState extends State<_StatsRow> {
  late final PageController _controller;

  @override
  void initState() {
    super.initState();
    _controller = PageController(viewportFraction: 0.62);
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final stats = widget.stats;
    final candidates = <(String, int?, IconData, Color, String)>[
      ('Open leads', stats.openLeads, Icons.trending_up_rounded, AppPalette.brand, AppRoutes.leads),
      ('Assigned to me', stats.myLeads, Icons.assignment_ind_outlined, AppPalette.brand, AppRoutes.leads),
      ('Active projects', stats.activeProjects, Icons.rocket_launch_outlined, AppPalette.indigo, AppRoutes.projects),
      ('Converted', stats.convertedLeads, Icons.verified_outlined, AppPalette.green, AppRoutes.leads),
      ('Total projects', stats.totalProjects, Icons.folder_outlined, AppPalette.indigo, AppRoutes.projects),
    ];
    final tiles = candidates.where((t) => t.$2 != null).toList();
    if (tiles.isEmpty) return const SizedBox.shrink();

    return SizedBox(
      height: 118,
      child: PageView.builder(
        controller: _controller,
        padEnds: false,
        itemCount: tiles.length,
        itemBuilder: (context, index) {
          final tile = tiles[index];
          return AnimatedBuilder(
            animation: _controller,
            builder: (context, child) {
              double scale = 1.0;
              if (_controller.position.haveDimensions) {
                final page = _controller.page ?? _controller.initialPage.toDouble();
                scale = (1.0 - ((page - index).abs() * 0.05)).clamp(0.94, 1.0);
              }
              return Transform.scale(scale: scale, child: child);
            },
            child: Padding(
              padding: EdgeInsets.only(right: index == tiles.length - 1 ? 0 : AppSpacing.sm),
              child: _StatTile(
                label: tile.$1,
                value: tile.$2!,
                icon: tile.$3,
                color: tile.$4,
                route: tile.$5,
              ),
            ),
          );
        },
      ),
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
          padding: const EdgeInsets.all(AppSpacing.md),
          child: Row(
            children: [
              IconBadge(icon: icon, color: color, size: 40),
              const SizedBox(width: AppSpacing.md),
              Expanded(
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('$value', style: theme.textTheme.headlineSmall),
                    const SizedBox(height: 2),
                    Text(label, style: theme.textTheme.bodySmall, maxLines: 1, overflow: TextOverflow.ellipsis),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
