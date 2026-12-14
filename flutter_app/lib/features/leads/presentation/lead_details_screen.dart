import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:url_launcher/url_launcher.dart';
import '../../../shared/widgets/scroll_padding.dart';

import '../../../app/app_config.dart';
import '../../../app/app_stage.dart';
import '../../../app/theme/app_palette.dart';
import '../../../app/theme/neo.dart';
import '../../../core/permissions/app_permissions.dart';
import '../../../core/state/view_state.dart';
import '../../../core/utils/formatters.dart';
import '../../../shared/widgets/common.dart';
import '../../../shared/widgets/state_views.dart';
import '../../activity/data/activity_repository.dart';
import '../../activity/domain/activity_log.dart';
import '../../activity/presentation/activity_cubits.dart';
import '../../activity/presentation/activity_list.dart';
import '../../authentication/presentation/session_cubit.dart';
import '../../organizations/presentation/organization_cubit.dart';
import '../../projects/data/project_repository.dart';
import '../../projects/domain/project.dart';
import '../../projects/presentation/project_cubits.dart';
import '../../projects/presentation/widgets/project_card.dart';
import '../../team/presentation/team_cubits.dart';
import '../data/lead_repository.dart';
import '../domain/lead.dart';
import '../domain/lead_note.dart';
import 'lead_cubits.dart';
import 'widgets/lead_ui.dart';

class LeadDetailsScreen extends StatelessWidget {
  const LeadDetailsScreen({super.key, required this.leadId});
  final String leadId;

  @override
  Widget build(BuildContext context) {
    final orgState = context.read<OrganizationCubit>().state;
    final p = orgState.permissions;
    final orgId = orgState.orgId;
    return MultiBlocProvider(
      providers: [
        BlocProvider(create: (c) => LeadCubit(c.read<LeadRepository>(), orgId, leadId)),
        BlocProvider(create: (c) => LeadNotesCubit(c.read<LeadRepository>(), orgId, leadId)),
        BlocProvider(
          create: (c) => LeadProjectsCubit(
            c.read<ProjectRepository>(),
            orgId: orgId,
            leadId: leadId,
            uid: orgState.uid!,
            canViewAll: p.can(AppPermission.projectsView),
          ),
        ),
        if (AppConfig.cloudFunctionsEnabled && p.can(AppPermission.activityView))
          BlocProvider(create: (c) => LeadActivityCubit(c.read<ActivityRepository>(), orgId, leadId)),
      ],
      child: BlocBuilder<LeadCubit, ViewState<Lead?>>(
        builder: (context, state) => switch (state) {
          ViewData(data: final lead?) => _LeadDetailsView(lead: lead),
          ViewData() => Scaffold(
              appBar: AppBar(),
              body: const EmptyState(
                icon: Icons.search_off,
                title: 'Lead not found',
                message: 'It may have been deleted, or you no longer have access.',
              ),
            ),
          _ => Scaffold(
              appBar: AppBar(),
              body: ViewStateView<Lead?>(state: state, onRetry: context.read<LeadCubit>().retry, data: (_) => const SizedBox()),
            ),
        },
      ),
    );
  }
}

enum _LeadAction { edit, assign, archive, restore, delete }

class _LeadDetailsView extends StatelessWidget {
  const _LeadDetailsView({required this.lead});
  final Lead lead;

  @override
  Widget build(BuildContext context) {
    final orgState = context.watch<OrganizationCubit>().state;
    final p = orgState.permissions;
    final actions = <_LeadAction>[
      if (p.can(AppPermission.leadsUpdate)) _LeadAction.edit,
      if (p.can(AppPermission.leadsAssign) && !lead.archived) _LeadAction.assign,
      if (p.can(AppPermission.leadsArchive)) lead.archived ? _LeadAction.restore : _LeadAction.archive,
      if (p.can(AppPermission.leadsDelete)) _LeadAction.delete,
    ];

    return Scaffold(
      appBar: AppBar(
        title: const Text('Lead'),
        actions: [
          if (actions.isNotEmpty)
            PopupMenuButton<_LeadAction>(
              onSelected: (a) => _handle(context, a),
              itemBuilder: (_) => [
                for (final a in actions)
                  PopupMenuItem(
                    value: a,
                    child: Text(switch (a) {
                      _LeadAction.edit => 'Edit lead',
                      _LeadAction.assign => 'Assign',
                      _LeadAction.archive => 'Archive',
                      _LeadAction.restore => 'Restore from archive',
                      _LeadAction.delete => 'Delete permanently',
                    }),
                  ),
              ],
            ),
        ],
      ),
      body: ContentWidth(
        maxWidth: 820,
        child: ListView(
          padding: scrollPadding(context, const EdgeInsets.fromLTRB(16, 8, 16, 24)),
          children: [
            _LeadProfileHeader(
              lead: lead,
              onOpenProfile: () => _showProfileSheet(context),
            ),
            const SizedBox(height: 20),
            _ProjectsSection(lead: lead),
            const SizedBox(height: 16),
            _NotesSection(lead: lead),
            if (AppConfig.cloudFunctionsEnabled && p.can(AppPermission.activityView)) ...[
              const SizedBox(height: 16),
              const _ActivitySection(),
            ],
          ],
        ),
      ),
    );
  }

  void _showProfileSheet(BuildContext context) {
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (sheetContext) => DraggableScrollableSheet(
        expand: false,
        initialChildSize: 0.72,
        minChildSize: 0.4,
        maxChildSize: 0.95,
        builder: (_, scroll) => _LeadProfileSheet(lead: lead, scrollController: scroll),
      ),
    );
  }

  Future<void> _handle(BuildContext context, _LeadAction action) async {
    final orgState = context.read<OrganizationCubit>().state;
    final repo = context.read<LeadRepository>();
    final orgId = orgState.orgId;
    final uid = orgState.uid!;
    switch (action) {
      case _LeadAction.edit:
        context.push(AppRoutes.editLead(lead.id));
      case _LeadAction.assign:
        final members = context.read<MembersCubit>().activeMembers;
        final picked = await showModalBottomSheet<(String?, String?)>(
          context: context,
          showDragHandle: true,
          builder: (_) => SafeArea(
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxHeight: 420),
              child: ListView.builder(
                shrinkWrap: true,
                itemCount: members.length + 1,
                itemBuilder: (_, i) {
                  if (i == 0) {
                    return ListTile(
                      leading: const Icon(Icons.person_off_outlined),
                      title: const Text('Unassigned'),
                      selected: lead.assignedTo == null,
                      onTap: () => Navigator.of(context).pop((null, null)),
                    );
                  }
                  final m = members[i - 1];
                  return ListTile(
                    leading: NameAvatar(name: m.displayName),
                    title: Text(m.displayName),
                    subtitle: Text(m.role.label),
                    selected: lead.assignedTo == m.userId,
                    onTap: () => Navigator.of(context).pop((m.userId, m.displayName)),
                  );
                },
              ),
            ),
          ),
        );
        if (picked == null || !context.mounted) return;
        await runGuarded(
          context,
          () => repo.assign(orgId: orgId, leadId: lead.id, uid: uid, assigneeId: picked.$1, assigneeName: picked.$2),
          successMessage: picked.$1 == null ? 'Lead unassigned' : 'Assigned to ${picked.$2}',
        );
      case _LeadAction.archive:
      case _LeadAction.restore:
        final archive = action == _LeadAction.archive;
        await runGuarded(
          context,
          () => repo.setArchived(orgId: orgId, leadId: lead.id, uid: uid, archived: archive),
          successMessage: archive ? 'Lead archived' : 'Lead restored',
        );
      case _LeadAction.delete:
        final ok = await confirmDialog(
          context,
          title: 'Delete ${lead.name}?',
          message: 'This permanently deletes the lead, its notes and all of its projects. '
              'Consider archiving instead. This cannot be undone.',
          confirmLabel: 'Delete',
          destructive: true,
        );
        if (!ok || !context.mounted) return;
        final deleted = await runGuarded(
          context,
          () => repo.deleteLead(orgId: orgId, leadId: lead.id),
          successMessage: 'Lead deleted',
        );
        if (deleted && context.mounted) context.go(AppRoutes.leads);
    }
  }
}

/// Compact header — tap opens full profile sheet.
class _LeadProfileHeader extends StatelessWidget {
  const _LeadProfileHeader({required this.lead, required this.onOpenProfile});
  final Lead lead;
  final VoidCallback onOpenProfile;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final subtitle = [
      if (lead.companyName.isNotEmpty) lead.companyName,
      if (lead.contactPerson.isNotEmpty) lead.contactPerson,
    ].join(' · ');
    return NeoCard(
      onTap: onOpenProfile,
      padding: const EdgeInsets.all(16),
      child: Row(
        children: [
          NameAvatar(name: lead.name, radius: 28),
          const SizedBox(width: 14),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(lead.name, style: theme.textTheme.titleLarge, maxLines: 1, overflow: TextOverflow.ellipsis),
                if (subtitle.isNotEmpty)
                  Text(subtitle, style: theme.textTheme.bodyMedium, maxLines: 1, overflow: TextOverflow.ellipsis),
                const SizedBox(height: 8),
                Wrap(spacing: 6, runSpacing: 4, children: [
                  StatusChip(label: lead.status.label, color: leadStatusColor(lead.status)),
                  StatusChip(label: '${lead.priority.label} priority', color: leadPriorityColor(lead.priority)),
                  if (lead.archived) const StatusChip(label: 'Archived', color: AppPalette.slate),
                ]),
                const SizedBox(height: 6),
                Text(
                  'Tap for full profile',
                  style: theme.textTheme.labelSmall?.copyWith(color: theme.colorScheme.primary),
                ),
              ],
            ),
          ),
          Icon(Icons.chevron_right_rounded, color: theme.colorScheme.onSurfaceVariant),
        ],
      ),
    );
  }
}

class _LeadProfileSheet extends StatelessWidget {
  const _LeadProfileSheet({required this.lead, required this.scrollController});
  final Lead lead;
  final ScrollController scrollController;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return SafeArea(
      child: ListView(
        controller: scrollController,
        padding: scrollPadding(context, const EdgeInsets.fromLTRB(16, 0, 16, 24)),
        children: [
          Row(
            children: [
              NameAvatar(name: lead.name, radius: 32),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(lead.name, style: theme.textTheme.headlineSmall),
                    if (lead.companyName.isNotEmpty) Text(lead.companyName, style: theme.textTheme.bodyLarge),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          Wrap(spacing: 6, runSpacing: 4, children: [
            StatusChip(label: lead.status.label, color: leadStatusColor(lead.status)),
            StatusChip(label: '${lead.priority.label} priority', color: leadPriorityColor(lead.priority)),
            if (lead.archived) const StatusChip(label: 'Archived', color: AppPalette.slate),
          ]),
          const SizedBox(height: 16),
          _ContactActions(lead: lead),
          const SizedBox(height: 16),
          SectionCard(
            title: 'Client information',
            child: Column(children: [
              InfoRow(icon: Icons.person_outline, label: 'Contact person', value: lead.contactPerson),
              InfoRow(icon: Icons.mail_outline, label: 'Email', value: lead.email),
              InfoRow(icon: Icons.phone_outlined, label: 'Phone', value: lead.phone),
              InfoRow(icon: Icons.chat_outlined, label: 'WhatsApp', value: lead.whatsapp),
              InfoRow(icon: Icons.campaign_outlined, label: 'Source', value: lead.source.label),
              InfoRow(icon: Icons.assignment_ind_outlined, label: 'Assigned to', value: lead.assignedToName ?? 'Unassigned'),
              InfoRow(icon: Icons.schedule, label: 'Last contacted', value: Formatters.dateTime(lead.lastContactedAt)),
              InfoRow(icon: Icons.event_outlined, label: 'Created', value: Formatters.dateTime(lead.createdAt)),
              InfoRow(icon: Icons.update, label: 'Updated', value: Formatters.dateTime(lead.updatedAt)),
              if (lead.tags.isNotEmpty)
                Padding(
                  padding: const EdgeInsets.only(top: 8),
                  child: Align(
                    alignment: Alignment.centerLeft,
                    child: Wrap(spacing: 6, runSpacing: 6, children: [
                      for (final t in lead.tags) Chip(label: Text(t), visualDensity: VisualDensity.compact),
                    ]),
                  ),
                ),
              if (lead.description.isNotEmpty)
                Padding(
                  padding: const EdgeInsets.only(top: 8),
                  child: Align(alignment: Alignment.centerLeft, child: Text(lead.description)),
                ),
            ]),
          ),
        ],
      ),
    );
  }
}

class _ContactActions extends StatelessWidget {
  const _ContactActions({required this.lead});
  final Lead lead;

  Future<void> _open(BuildContext context, Uri uri) async {
    final ok = await launchUrl(uri, mode: LaunchMode.externalApplication).catchError((_) => false);
    if (!ok && context.mounted) showSnack(context, 'No app available to open this.', isError: true);
  }

  @override
  Widget build(BuildContext context) {
    final orgState = context.read<OrganizationCubit>().state;
    final canUpdate = context.select<OrganizationCubit, bool>((c) => c.state.permissions.can(AppPermission.leadsUpdate));
    final digits = lead.whatsapp.replaceAll(RegExp(r'[^0-9]'), '');
    final buttons = <Widget>[
      if (lead.phone.isNotEmpty)
        OutlinedButton.icon(
          onPressed: () => _open(context, Uri(scheme: 'tel', path: lead.phone)),
          icon: const Icon(Icons.call_outlined),
          label: const Text('Call'),
        ),
      if (lead.email.isNotEmpty)
        OutlinedButton.icon(
          onPressed: () => _open(context, Uri(scheme: 'mailto', path: lead.email)),
          icon: const Icon(Icons.mail_outline),
          label: const Text('Email'),
        ),
      if (digits.isNotEmpty)
        OutlinedButton.icon(
          onPressed: () => _open(context, Uri.parse('https://wa.me/$digits')),
          icon: const Icon(Icons.chat_outlined),
          label: const Text('WhatsApp'),
        ),
      if (canUpdate && !lead.archived)
        OutlinedButton.icon(
          onPressed: () => runGuarded(
            context,
            () => context.read<LeadRepository>().markContacted(orgId: orgState.orgId, leadId: lead.id, uid: orgState.uid!),
            successMessage: 'Marked as contacted now',
          ),
          icon: const Icon(Icons.check),
          label: const Text('Log contact'),
        ),
    ];
    if (buttons.isEmpty) return const SizedBox.shrink();
    return OutlinedButtonTheme(
      data: OutlinedButtonThemeData(
        style: Theme.of(context).outlinedButtonTheme.style?.copyWith(
              minimumSize: const WidgetStatePropertyAll(Size(0, 40)),
              padding: const WidgetStatePropertyAll(EdgeInsets.symmetric(horizontal: 14)),
              iconSize: const WidgetStatePropertyAll(18),
            ),
      ),
      child: Wrap(spacing: 8, runSpacing: 8, children: buttons),
    );
  }
}

class _ProjectsSection extends StatelessWidget {
  const _ProjectsSection({required this.lead});
  final Lead lead;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final canCreate = context.select<OrganizationCubit, bool>((c) => c.state.permissions.can(AppPermission.projectsCreate));
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          children: [
            Expanded(child: Text('Projects', style: theme.textTheme.titleMedium)),
            if (canCreate && !lead.archived)
              FilledButton.tonalIcon(
                style: FilledButton.styleFrom(minimumSize: const Size(0, 40), padding: const EdgeInsets.symmetric(horizontal: 14)),
                onPressed: () => context.push(AppRoutes.newProject(lead.id)),
                icon: const Icon(Icons.add, size: 18),
                label: const Text('New'),
              ),
          ],
        ),
        const SizedBox(height: 4),
        Text(
          'Tap a project for overview, meetings and summary.',
          style: theme.textTheme.bodySmall,
        ),
        const SizedBox(height: 12),
        BlocBuilder<LeadProjectsCubit, ViewState<List<Project>>>(
          builder: (context, state) => ViewStateView<List<Project>>(
            state: state,
            onRetry: context.read<LeadProjectsCubit>().retry,
            data: (projects) => projects.isEmpty
                ? NeoCard(
                    padding: const EdgeInsets.all(20),
                    child: const EmptyState(
                      icon: Icons.folder_open,
                      title: 'No projects yet',
                      message: 'Use New above to add a project for this lead.',
                    ),
                  )
                : Column(children: [
                    for (final project in projects)
                      Padding(
                        padding: const EdgeInsets.only(bottom: 10),
                        child: ProjectCard(project: project, showLead: false),
                      ),
                  ]),
          ),
        ),
      ],
    );
  }
}

class _NotesSection extends StatefulWidget {
  const _NotesSection({required this.lead});
  final Lead lead;

  @override
  State<_NotesSection> createState() => _NotesSectionState();
}

class _NotesSectionState extends State<_NotesSection> {
  final _note = TextEditingController();

  @override
  void dispose() {
    _note.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final orgState = context.watch<OrganizationCubit>().state;
    final p = orgState.permissions;
    final repo = context.read<LeadRepository>();
    return SectionCard(
      title: 'Internal notes',
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (p.can(AppPermission.leadsNotes)) ...[
            TextField(
              controller: _note,
              minLines: 1,
              maxLines: 4,
              maxLength: 2000,
              decoration: const InputDecoration(hintText: 'Add a private note for your team…'),
            ),
            Align(
              alignment: Alignment.centerRight,
              child: BusyButton(
                compact: true,
                label: 'Add note',
                icon: Icons.note_add_outlined,
                onPressed: () async {
                  final text = _note.text.trim();
                  if (text.isEmpty) return;
                  final ok = await runGuarded(
                    context,
                    () => repo.addNote(
                      orgId: orgState.orgId,
                      leadId: widget.lead.id,
                      uid: orgState.uid!,
                      authorName: context.read<SessionCubit>().state.displayName,
                      content: text,
                    ),
                  );
                  if (ok) _note.clear();
                },
              ),
            ),
            const SizedBox(height: 8),
          ],
          BlocBuilder<LeadNotesCubit, ViewState<List<LeadNote>>>(
            builder: (context, state) => ViewStateView<List<LeadNote>>(
              state: state,
              onRetry: context.read<LeadNotesCubit>().retry,
              data: (notes) => notes.isEmpty
                  ? const Padding(padding: EdgeInsets.all(8), child: Text('No notes yet.'))
                  : Column(children: [
                      for (final n in notes)
                        ListTile(
                          contentPadding: EdgeInsets.zero,
                          leading: NameAvatar(name: n.authorName, radius: 16),
                          title: Text(n.content),
                          subtitle: Text('${n.authorName} · ${Formatters.relative(n.createdAt)}'),
                          trailing: (n.authorId == orgState.uid || p.can(AppPermission.leadsDelete))
                              ? IconButton(
                                  tooltip: 'Delete note',
                                  icon: const Icon(Icons.delete_outline),
                                  onPressed: () async {
                                    final ok = await confirmDialog(context,
                                        title: 'Delete note?', message: 'This cannot be undone.', confirmLabel: 'Delete', destructive: true);
                                    if (!ok || !context.mounted) return;
                                    await runGuarded(context,
                                        () => repo.deleteNote(orgId: orgState.orgId, leadId: widget.lead.id, noteId: n.id));
                                  },
                                )
                              : null,
                        ),
                    ]),
            ),
          ),
        ],
      ),
    );
  }
}

class _ActivitySection extends StatelessWidget {
  const _ActivitySection();

  @override
  Widget build(BuildContext context) {
    return SectionCard(
      title: 'Recent activity',
      child: BlocBuilder<LeadActivityCubit, ViewState<List<ActivityLog>>>(
        builder: (context, state) => ViewStateView<List<ActivityLog>>(
          state: state,
          onRetry: context.read<LeadActivityCubit>().retry,
          data: (logs) => logs.isEmpty
              ? const Padding(padding: EdgeInsets.all(8), child: Text('No activity recorded yet.'))
              : Column(children: [for (final l in logs) ActivityTile(log: l, dense: true)]),
        ),
      ),
    );
  }
}
