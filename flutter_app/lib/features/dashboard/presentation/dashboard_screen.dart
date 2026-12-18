import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';

import '../../../app/app_stage.dart';
import '../../../app/theme/app_palette.dart';
import '../../../app/theme/app_tokens.dart';
import '../../../core/permissions/app_permissions.dart';
import '../../../core/permissions/permission_set.dart';
import '../../../core/utils/firestore_utils.dart';
import '../../../shared/widgets/common.dart';
import '../../../shared/widgets/fade_in_list.dart';
import '../../../shared/widgets/scroll_padding.dart';
import '../../../shared/widgets/state_views.dart';
import '../../app_version/data/app_version_service.dart';
import '../../app_version/presentation/update_available_dialog.dart';
import '../../authentication/presentation/session_cubit.dart';
import '../../meetings/data/meeting_repository.dart';
import '../../meetings/domain/meeting.dart';
import '../../meetings/presentation/widgets/meeting_ui.dart';
import '../../organizations/presentation/organization_cubit.dart';
import '../data/dashboard_repository.dart';

enum _MeetingFilter { all, ready, processing }

/// Home: start a meeting, swipeable key numbers, and recent meetings.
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
  _MeetingFilter _filter = _MeetingFilter.all;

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
          limit: 20,
        );
  }

  Future<void> _refresh() async {
    SqlSyncBus.instance.notifyChannels(const ['dashboard', 'leads', 'projects', 'team', 'meetings']);
  }

  List<Meeting> _applyFilter(List<Meeting> meetings) {
    return switch (_filter) {
      _MeetingFilter.all => meetings,
      _MeetingFilter.ready => meetings.where((m) => m.status == MeetingStatus.completed).toList(),
      _MeetingFilter.processing => meetings
          .where((m) => m.status == MeetingStatus.processing || m.isStale())
          .toList(),
    };
  }

  @override
  Widget build(BuildContext context) {
    final orgName = context.select<OrganizationCubit, String>((c) => c.state.organization?.name ?? '');
    final roleLabel = context.select<OrganizationCubit, String>((c) => c.state.permissions.role.label);
    final membershipCount = context.select<OrganizationCubit, int>((c) => c.state.memberships.length);
    final canRecord = context.select<OrganizationCubit, bool>((c) => c.state.permissions.can(AppPermission.meetingsRecord));
    final name = context.select<SessionCubit, String>((c) => c.state.displayName);
    final firstName = name.split(' ').first;

    return Scaffold(
      body: SafeArea(
        bottom: false,
        child: RefreshIndicator(
          onRefresh: _refresh,
          child: ContentWidth(
            maxWidth: 900,
            child: StreamBuilder<List<Meeting>>(
              stream: _meetingsStream,
              builder: (context, meetingsSnap) {
                final meetings = meetingsSnap.data ?? const <Meeting>[];
                final filtered = _applyFilter(meetings);
                final readyCount = meetings.where((m) => m.status == MeetingStatus.completed).length;
                final processingCount =
                    meetings.where((m) => m.status == MeetingStatus.processing || m.isStale()).length;

                final pagePad = scrollPadding(context, AppSpacing.pagePadding);
                return CustomScrollView(
                  physics: const AlwaysScrollableScrollPhysics(),
                  slivers: [
                    SliverPadding(
                      padding: EdgeInsets.fromLTRB(pagePad.left, pagePad.top, pagePad.right, 0),
                      // Not a lazy list: disposing these on scroll would cancel the stats
                      // stream (single-listen) and lose the typed meeting name.
                      sliver: SliverToBoxAdapter(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                          _HomeHeader(
                            orgName: orgName,
                            roleLabel: roleLabel,
                            canSwitchOrg: membershipCount > 1,
                          ),
                          const SizedBox(height: AppSpacing.md),
                          _GreetingRow(text: 'Hello, $firstName'),
                          const SizedBox(height: AppSpacing.md),
                          if (canRecord) ...[
                            const _StartMeetingCard(),
                            const SizedBox(height: AppSpacing.md),
                          ],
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
                                return const SizedBox(height: 124, child: LoadingView());
                              }
                              return _StatsScroller(
                                stats: snapshot.data!,
                                meetingCount: meetingsSnap.hasData ? meetings.length : null,
                              );
                            },
                          ),
                          const SizedBox(height: AppSpacing.lg),
                          SectionLabel(
                            'Recent meetings',
                            trailing: TextButton(
                              onPressed: () => context.go(AppRoutes.meetings),
                              child: const Text('View all'),
                            ),
                          ),
                          const SizedBox(height: AppSpacing.xs),
                          _MeetingFilterChips(
                            filter: _filter,
                            allCount: meetingsSnap.hasData ? meetings.length : null,
                            readyCount: meetingsSnap.hasData ? readyCount : null,
                            processingCount: meetingsSnap.hasData ? processingCount : null,
                            onChanged: (f) => setState(() => _filter = f),
                          ),
                          const SizedBox(height: AppSpacing.sm),
                          if (meetingsSnap.hasError && !meetingsSnap.hasData)
                            ErrorView(
                              error: meetingsSnap.error!,
                              onRetry: () => SqlSyncBus.instance.notify('meetings'),
                            )
                          else if (!meetingsSnap.hasData)
                            const SizedBox(height: 120, child: LoadingView())
                          else if (filtered.isEmpty)
                            EmptyState(
                              icon: Icons.graphic_eq,
                              title: meetings.isEmpty ? 'No meetings yet' : 'No matching meetings',
                              message: meetings.isEmpty
                                  ? (canRecord
                                      ? 'Type a meeting name above and tap Start.'
                                      : 'Meetings recorded by your team will appear here.')
                                  : 'Try another filter.',
                              compact: true,
                            ),
                          ],
                        ),
                      ),
                    ),
                    if (meetingsSnap.hasData && filtered.isNotEmpty)
                      SliverPadding(
                        padding: EdgeInsets.fromLTRB(pagePad.left, 0, pagePad.right, pagePad.bottom),
                        sliver: FadeInSliverList(
                          itemCount: filtered.length,
                          itemBuilder: (_, i) => MeetingTile(meeting: filtered[i]),
                        ),
                      )
                    else
                      SliverToBoxAdapter(child: SizedBox(height: pagePad.bottom + AppSpacing.xl)),
                  ],
                );
              },
            ),
          ),
        ),
      ),
    );
  }
}

class _HomeHeader extends StatelessWidget {
  const _HomeHeader({
    required this.orgName,
    required this.roleLabel,
    required this.canSwitchOrg,
  });

  final String orgName;
  final String roleLabel;
  final bool canSwitchOrg;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Row(
      children: [
        const AppLogo(size: 36),
        const SizedBox(width: AppSpacing.sm),
        Expanded(
          child: InkWell(
            onTap: canSwitchOrg ? () => context.go(AppRoutes.organizations) : null,
            borderRadius: AppRadius.smAll,
            child: Padding(
              padding: const EdgeInsets.symmetric(vertical: 2),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Flexible(
                        child: Text(
                          orgName,
                          style: theme.textTheme.titleMedium,
                          overflow: TextOverflow.ellipsis,
                        ),
                      ),
                      if (canSwitchOrg) ...[
                        const SizedBox(width: 2),
                        Icon(Icons.keyboard_arrow_down_rounded, size: 20, color: theme.colorScheme.onSurfaceVariant),
                      ],
                    ],
                  ),
                  Text(roleLabel, style: theme.textTheme.bodySmall),
                ],
              ),
            ),
          ),
        ),
        _RoundIconButton(
          icon: Icons.search_rounded,
          tooltip: 'Meetings',
          onPressed: () => context.go(AppRoutes.meetings),
        ),
        const SizedBox(width: AppSpacing.xs),
        _RoundIconButton(
          icon: Icons.notifications_none_rounded,
          tooltip: 'Activity',
          showDot: true,
          onPressed: () => context.push(AppRoutes.activity),
        ),
      ],
    );
  }
}

class _RoundIconButton extends StatelessWidget {
  const _RoundIconButton({
    required this.icon,
    required this.onPressed,
    required this.tooltip,
    this.showDot = false,
  });

  final IconData icon;
  final VoidCallback onPressed;
  final String tooltip;
  final bool showDot;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Tooltip(
      message: tooltip,
      child: Material(
        color: scheme.surface,
        shape: const CircleBorder(),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: onPressed,
          customBorder: const CircleBorder(),
          child: SizedBox(
            width: 42,
            height: 42,
            child: Stack(
              alignment: Alignment.center,
              children: [
                Icon(icon, size: 22, color: scheme.onSurfaceVariant),
                if (showDot)
                  Positioned(
                    top: 10,
                    right: 10,
                    child: Container(
                      width: 8,
                      height: 8,
                      decoration: BoxDecoration(
                        color: AppPalette.brand,
                        shape: BoxShape.circle,
                        border: Border.all(color: scheme.surface, width: 1.5),
                      ),
                    ),
                  ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _GreetingRow extends StatelessWidget {
  const _GreetingRow({required this.text});
  final String text;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final dateLabel = DateFormat('EEE, MMM d').format(DateTime.now());
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(text, style: theme.textTheme.headlineSmall),
              const SizedBox(height: 2),
              Text(
                "Here's what's happening in your workspace.",
                style: theme.textTheme.bodyMedium?.copyWith(color: theme.colorScheme.onSurfaceVariant),
              ),
            ],
          ),
        ),
        const SizedBox(width: AppSpacing.sm),
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
          decoration: BoxDecoration(
            color: theme.colorScheme.surface,
            borderRadius: BorderRadius.circular(20),
            border: Border.all(color: theme.colorScheme.outlineVariant),
          ),
          child: Text(dateLabel, style: theme.textTheme.labelMedium),
        ),
      ],
    );
  }
}

class _StartMeetingCard extends StatefulWidget {
  const _StartMeetingCard();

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

  void _upload() {
    final title = _name.text.trim();
    FocusScope.of(context).unfocus();
    context.push(AppRoutes.startMeeting(title: title));
    _name.clear();
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return SectionCard(
      padding: const EdgeInsets.all(AppSpacing.md),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              const IconBadge(icon: Icons.mic_none_rounded, size: 40),
              const SizedBox(width: AppSpacing.sm),
              Expanded(child: Text('Start a meeting', style: theme.textTheme.titleMedium)),
              const SizedBox(width: AppSpacing.xs),
              OutlinedButton.icon(
                onPressed: _upload,
                icon: const Icon(Icons.audio_file_outlined, size: 18),
                label: const Text('Upload'),
                style: OutlinedButton.styleFrom(
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                  visualDensity: VisualDensity.compact,
                ),
              ),
            ],
          ),
          const SizedBox(height: AppSpacing.xs),
          Text('AI writes transcript, summary & next steps.', style: theme.textTheme.bodySmall),
          const SizedBox(height: AppSpacing.md),
          TextField(
            controller: _name,
            textCapitalization: TextCapitalization.sentences,
            textInputAction: TextInputAction.go,
            onSubmitted: (_) => _start(),
            decoration: const InputDecoration(
              labelText: 'Meeting name (optional)',
              hintText: 'e.g. Discovery call with Acme',
              prefixIcon: Icon(Icons.edit_note_rounded, size: 20),
            ),
          ),
          const SizedBox(height: AppSpacing.sm),
          AppButton.primary(onPressed: _start, icon: Icons.mic_rounded, label: 'Start recording'),
        ],
      ),
    );
  }
}

class _StatsScroller extends StatelessWidget {
  const _StatsScroller({required this.stats, required this.meetingCount});

  final DashboardStats stats;
  final int? meetingCount;

  @override
  Widget build(BuildContext context) {
    final tiles = <(String, int?, IconData, Color, String)>[
      ('Open leads', stats.openLeads, Icons.trending_up_rounded, AppPalette.brand, AppRoutes.leads),
      ('Assigned', stats.myLeads, Icons.assignment_ind_outlined, AppPalette.brand, AppRoutes.leads),
      ('Meetings', meetingCount, Icons.mic_rounded, AppPalette.green, AppRoutes.meetings),
      ('Active projects', stats.activeProjects, Icons.rocket_launch_outlined, AppPalette.indigo, AppRoutes.projects),
      ('Converted', stats.convertedLeads, Icons.verified_outlined, AppPalette.green, AppRoutes.leads),
    ].where((t) => t.$2 != null).toList();

    if (tiles.isEmpty) return const SizedBox.shrink();

    // Only five tiles, and their height must follow the text size, so no fixed height.
    return SingleChildScrollView(
      scrollDirection: Axis.horizontal,
      child: IntrinsicHeight(
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            for (final (index, tile) in tiles.indexed) ...[
              if (index > 0) const SizedBox(width: AppSpacing.sm),
              FadeInListItem(
                index: index,
                child: SizedBox(
                  width: 132,
                  child: _StatTile(
                    label: tile.$1,
                    value: tile.$2!,
                    icon: tile.$3,
                    color: tile.$4,
                    route: tile.$5,
                  ),
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

class _StatTile extends StatelessWidget {
  const _StatTile({
    required this.label,
    required this.value,
    required this.icon,
    required this.color,
    required this.route,
  });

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
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              IconBadge(icon: icon, color: color, size: 36),
              const SizedBox(height: AppSpacing.xs),
              Text('$value', style: theme.textTheme.headlineSmall),
              const SizedBox(height: 2),
              Text(label, style: theme.textTheme.bodySmall, maxLines: 1, overflow: TextOverflow.ellipsis),
            ],
          ),
        ),
      ),
    );
  }
}

class _MeetingFilterChips extends StatelessWidget {
  const _MeetingFilterChips({
    required this.filter,
    required this.allCount,
    required this.readyCount,
    required this.processingCount,
    required this.onChanged,
  });

  final _MeetingFilter filter;
  /// Null while meetings are still loading, so the chip does not claim "(0)".
  final int? allCount;
  final int? readyCount;
  final int? processingCount;
  final ValueChanged<_MeetingFilter> onChanged;

  static String _label(String name, int? count) => count == null ? name : '$name ($count)';

  @override
  Widget build(BuildContext context) {
    return SingleChildScrollView(
      scrollDirection: Axis.horizontal,
      child: Row(
        children: [
          _FilterChip(
            label: _label('All', allCount),
            selected: filter == _MeetingFilter.all,
            onTap: () => onChanged(_MeetingFilter.all),
          ),
          const SizedBox(width: AppSpacing.xs),
          _FilterChip(
            label: _label('Ready', readyCount),
            selected: filter == _MeetingFilter.ready,
            onTap: () => onChanged(_MeetingFilter.ready),
          ),
          const SizedBox(width: AppSpacing.xs),
          _FilterChip(
            label: _label('Processing', processingCount),
            selected: filter == _MeetingFilter.processing,
            onTap: () => onChanged(_MeetingFilter.processing),
          ),
        ],
      ),
    );
  }
}

class _FilterChip extends StatelessWidget {
  const _FilterChip({required this.label, required this.selected, required this.onTap});

  final String label;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Material(
      color: selected ? scheme.onSurface : scheme.surface,
      shape: StadiumBorder(
        side: BorderSide(color: selected ? scheme.onSurface : scheme.outlineVariant),
      ),
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
          child: Text(
            label,
            style: Theme.of(context).textTheme.labelLarge?.copyWith(
                  color: selected ? scheme.surface : scheme.onSurfaceVariant,
                  fontWeight: FontWeight.w600,
                ),
          ),
        ),
      ),
    );
  }
}
