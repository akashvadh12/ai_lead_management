import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';

import '../../../app/theme/app_tokens.dart';
import '../../../app/app_stage.dart';
import '../../../app/theme/neo.dart';
import '../../../core/state/view_state.dart';
import '../../../core/utils/validators.dart';
import '../../../shared/widgets/common.dart';
import '../../../shared/widgets/remote_update_banner.dart';
import '../../../shared/widgets/scroll_padding.dart';
import '../../../shared/widgets/state_views.dart';
import '../../leads/data/lead_repository.dart';
import '../../leads/domain/lead.dart';
import '../../leads/presentation/lead_cubits.dart';
import '../../organizations/presentation/organization_cubit.dart';
import '../data/project_repository.dart';
import '../domain/project.dart';
import 'project_cubits.dart';

/// Create (projectId == null) or edit a project belonging to [leadId].
/// When [leadId] is omitted, the user chooses the lead right inside the form.
class ProjectFormScreen extends StatelessWidget {
  const ProjectFormScreen({super.key, this.leadId, this.projectId});
  final String? leadId;
  final String? projectId;

  @override
  Widget build(BuildContext context) {
    final orgId = context.read<OrganizationCubit>().state.orgId;
    if (projectId == null) {
      if (leadId == null) {
        return const _ProjectForm(project: null);
      }
      return BlocProvider(
        create: (c) => LeadCubit(c.read<LeadRepository>(), orgId, leadId!),
        child: BlocBuilder<LeadCubit, ViewState<Lead?>>(
          builder: (context, state) => switch (state) {
            ViewData(data: final lead?) => _ProjectForm(
              leadId: leadId,
              leadName: lead.name,
              project: null,
            ),
            ViewData() => Scaffold(
              appBar: AppBar(),
              body: const EmptyState(
                icon: Icons.search_off,
                title: 'Lead not found',
              ),
            ),
            _ => Scaffold(
              appBar: AppBar(title: const Text('New project')),
              body: ViewStateView<Lead?>(
                state: state,
                onRetry: context.read<LeadCubit>().retry,
                data: (_) => const SizedBox(),
              ),
            ),
          },
        ),
      );
    }
    return BlocProvider(
      create: (c) =>
          ProjectCubit(c.read<ProjectRepository>(), orgId, leadId!, projectId!),
      child: BlocBuilder<ProjectCubit, ViewState<Project?>>(
        builder: (context, state) => switch (state) {
          ViewData(data: final project?) => _ProjectForm(
            key: ValueKey(project.id),
            leadId: leadId,
            leadName: project.leadName,
            project: project,
          ),
          ViewData() => Scaffold(
            appBar: AppBar(),
            body: const EmptyState(
              icon: Icons.search_off,
              title: 'Project not found',
            ),
          ),
          _ => Scaffold(
            appBar: AppBar(title: const Text('Edit project')),
            body: ViewStateView<Project?>(
              state: state,
              onRetry: context.read<ProjectCubit>().retry,
              data: (_) => const SizedBox(),
            ),
          ),
        },
      ),
    );
  }
}

class _ProjectForm extends StatefulWidget {
  const _ProjectForm({
    super.key,
    this.leadId,
    this.leadName,
    required this.project,
  });
  final String? leadId;
  final String? leadName;
  final Project? project;

  @override
  State<_ProjectForm> createState() => _ProjectFormState();
}

class _ProjectFormState extends State<_ProjectForm> {
  final _formKey = GlobalKey<FormState>();
  late final ProjectInput _initial = widget.project == null
      ? const ProjectInput(name: '')
      : ProjectInput.fromProject(widget.project!);
  late final _name = TextEditingController(text: _initial.name);
  late final _description = TextEditingController(text: _initial.description);
  late final _objectives = TextEditingController(text: _initial.objectives);
  late final _scope = TextEditingController(text: _initial.scope);
  late final _deliverables = TextEditingController(text: _initial.deliverables);
  late final _budget = TextEditingController(
    text: _initial.budget?.toString() ?? '',
  );
  late final _currency = TextEditingController(text: _initial.currency);
  late final _timeline = TextEditingController(text: _initial.timeline);
  late final _technologies = TextEditingController(
    text: _initial.technologies.join(', '),
  );
  late ProjectCategory _category = _initial.category;
  late ProjectStatus _status = _initial.status;
  late final Stream<List<Lead>> _leadsStream;
  late final Set<String> _selectedLeadIds;
  List<Lead> _allLeads = const [];
  bool _dirty = false;
  bool _hasRemoteUpdate = false;
  bool _suppressDirty = false;

  bool get _isEdit => widget.project != null;

  @override
  void didUpdateWidget(covariant _ProjectForm oldWidget) {
    super.didUpdateWidget(oldWidget);
    final next = widget.project;
    final prev = oldWidget.project;
    if (next == null || prev == null || next == prev) return;
    if (!_dirty) {
      _applyProject(next);
    } else {
      setState(() => _hasRemoteUpdate = true);
    }
  }

  void _applyProject(Project project) {
    final nextInput = ProjectInput.fromProject(project);
    _suppressDirty = true;
    _name.text = nextInput.name;
    _description.text = nextInput.description;
    _objectives.text = nextInput.objectives;
    _scope.text = nextInput.scope;
    _deliverables.text = nextInput.deliverables;
    _budget.text = nextInput.budget?.toString() ?? '';
    _currency.text = nextInput.currency;
    _timeline.text = nextInput.timeline;
    _technologies.text = nextInput.technologies.join(', ');
    _suppressDirty = false;
    setState(() {
      _category = nextInput.category;
      _status = nextInput.status;
      _selectedLeadIds
        ..clear()
        ..addAll(nextInput.leadIds);
      _dirty = false;
      _hasRemoteUpdate = false;
    });
  }

  void _markDirty() {
    if (_suppressDirty || _dirty) return;
    setState(() => _dirty = true);
  }

  @override
  void initState() {
    super.initState();
    final orgId = context.read<OrganizationCubit>().state.orgId;
    _leadsStream = context.read<LeadRepository>().watchLeads(
      orgId,
      const LeadFilter(),
      limit: 100,
    );
    _selectedLeadIds = {
      ..._initial.leadIds,
      if (widget.leadId != null && widget.leadId!.isNotEmpty) widget.leadId!,
    };
  }

  @override
  void dispose() {
    for (final c in [
      _name,
      _description,
      _objectives,
      _scope,
      _deliverables,
      _budget,
      _currency,
      _timeline,
      _technologies,
    ]) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _pickLeads(List<Lead> leads) async {
    final picked = await showModalBottomSheet<Set<String>>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (_) => _MultiLeadPickerSheet(
        leads: leads,
        initialSelected: _selectedLeadIds,
      ),
    );
    if (picked != null && mounted) {
      setState(() {
        _selectedLeadIds
          ..clear()
          ..addAll(picked);
        _dirty = true;
      });
    }
  }

  Future<void> _save() async {
    if (!_formKey.currentState!.validate()) return;
    final selectedIds = _selectedLeadIds.toList();
    if (selectedIds.isEmpty) {
      showSnack(
        context,
        'Please select at least one lead for this project.',
        type: SnackType.warning,
      );
      return;
    }
    final orgState = context.read<OrganizationCubit>().state;
    final repo = context.read<ProjectRepository>();
    final budgetText = _budget.text.trim().replaceAll(',', '');
    final input = ProjectInput(
      name: _name.text,
      leadIds: selectedIds,
      description: _description.text,
      category: _category,
      status: _status,
      objectives: _objectives.text,
      scope: _scope.text,
      deliverables: _deliverables.text,
      budget: budgetText.isEmpty ? null : num.parse(budgetText),
      currency: _currency.text.isEmpty ? 'INR' : _currency.text,
      timeline: _timeline.text,
      technologies: _technologies.text.split(','),
    );
    final primaryLeadId = selectedIds.first;
    final primaryLeadName =
        _allLeads.where((l) => l.id == primaryLeadId).firstOrNull?.name ??
        widget.leadName ??
        '';
    String? newId;
    final ok = await runGuarded(context, () async {
      if (_isEdit) {
        await repo.updateProject(
          orgId: orgState.orgId,
          leadId: primaryLeadId,
          projectId: widget.project!.id,
          uid: orgState.uid!,
          input: input,
        );
      } else {
        newId = await repo.createProject(
          orgId: orgState.orgId,
          leadId: primaryLeadId,
          leadName: primaryLeadName,
          uid: orgState.uid!,
          input: input,
        );
      }
    }, successMessage: _isEdit ? 'Project updated' : 'Project created');
    if (!ok || !mounted) return;
    if (_isEdit) {
      context.pop();
    } else {
      context.pushReplacement(AppRoutes.project(primaryLeadId, newId!));
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    const gap = SizedBox(height: 16);
    return Scaffold(
      appBar: AppBar(title: Text(_isEdit ? 'Edit project' : 'New project')),
      bottomNavigationBar: AppBottomActionBar(
        maxWidth: AppSizes.formMaxWidth,
        child: AppButton.primary(
          label: _isEdit ? 'Save changes' : 'Create project',
          icon: Icons.check_rounded,
          onPressed: _save,
        ),
      ),
      body: Form(
        key: _formKey,
        onChanged: _markDirty,
        child: ContentWidth(
          maxWidth: AppSizes.formMaxWidth,
          child: ListView(
            keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
            padding: scrollPadding(context, AppSpacing.pagePadding),
            children: [
              RemoteUpdateBanner(
                visible: _isEdit && _hasRemoteUpdate,
                message: 'This project was updated on another device.',
                onRefresh: () {
                  final current = widget.project;
                  if (current != null) _applyProject(current);
                },
              ),
              NeoCard(
                padding: const EdgeInsets.all(16),
                child: StreamBuilder<List<Lead>>(
                  stream: _leadsStream,
                  builder: (context, snap) {
                    final leads = snap.data ?? const <Lead>[];
                    _allLeads = leads;
                    final byId = {for (final l in leads) l.id: l};
                    final fallbackNames = {
                      if (widget.leadId != null &&
                          (widget.leadName ?? '').isNotEmpty)
                        widget.leadId!: widget.leadName!,
                      for (final ref
                          in widget.project?.leads ?? const <ProjectLeadRef>[])
                        if (ref.name.isNotEmpty) ref.id: ref.name,
                    };
                    return Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Icon(
                              Icons.people_outline,
                              color: theme.colorScheme.primary,
                              size: 20,
                            ),
                            const SizedBox(width: 8),
                            Expanded(
                              child: Text(
                                'Leads / Clients *',
                                style: theme.textTheme.titleMedium,
                              ),
                            ),
                            TextButton.icon(
                              onPressed: leads.isEmpty
                                  ? null
                                  : () => _pickLeads(leads),
                              icon: const Icon(Icons.add, size: 18),
                              label: Text(
                                _selectedLeadIds.isEmpty
                                    ? 'Select leads'
                                    : 'Add / Edit',
                              ),
                            ),
                          ],
                        ),
                        if (_selectedLeadIds.isEmpty)
                          Padding(
                            padding: const EdgeInsets.only(top: 4),
                            child: Text(
                              leads.isEmpty
                                  ? 'No leads found. Create a lead first.'
                                  : 'Tap "Select leads" to link one or more leads.',
                              style: theme.textTheme.bodySmall,
                            ),
                          )
                        else ...[
                          const SizedBox(height: 8),
                          Wrap(
                            spacing: 8,
                            runSpacing: 6,
                            children: [
                              for (final id in _selectedLeadIds)
                                InputChip(
                                  avatar: const Icon(
                                    Icons.person_outline,
                                    size: 16,
                                  ),
                                  label: Text(
                                    byId[id]?.name ??
                                        fallbackNames[id] ??
                                        'Lead',
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                  ),
                                  onDeleted: () => setState(
                                    () => _selectedLeadIds.remove(id),
                                  ),
                                ),
                            ],
                          ),
                        ],
                      ],
                    );
                  },
                ),
              ),
              const SizedBox(height: 16),
              NeoCard(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Text('Project', style: theme.textTheme.titleMedium),
                    const SizedBox(height: 4),
                    Text(
                      'Name and a short description are enough to start.',
                      style: theme.textTheme.bodySmall,
                    ),
                    gap,
                    TextFormField(
                      controller: _name,
                      textCapitalization: TextCapitalization.sentences,
                      decoration: const InputDecoration(
                        labelText: 'Project name *',
                        hintText: 'e.g. Hospital Website',
                        prefixIcon: Icon(Icons.folder_outlined, size: 20),
                      ),
                      validator: (v) =>
                          Validators.required(v, field: 'Project name') ??
                          Validators.maxLength(v, 200),
                    ),
                    gap,
                    TextFormField(
                      controller: _description,
                      minLines: 3,
                      maxLines: 6,
                      textCapitalization: TextCapitalization.sentences,
                      decoration: const InputDecoration(
                        labelText: 'Description',
                        hintText: 'What is this project about?',
                        alignLabelWithHint: true,
                        prefixIcon: Padding(
                          padding: EdgeInsets.only(bottom: 48),
                          child: Icon(Icons.notes_outlined),
                        ),
                      ),
                      validator: (v) => Validators.maxLength(v, 5000),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 16),
              _MoreDetails(
                initiallyExpanded: _isEdit,
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: DropdownButtonFormField<ProjectCategory>(
                          initialValue: _category,
                          isExpanded: true,
                          decoration: const InputDecoration(
                            labelText: 'Category',
                          ),
                          items: [
                            for (final c in ProjectCategory.values)
                              DropdownMenuItem(value: c, child: Text(c.label)),
                          ],
                          onChanged: (v) =>
                              setState(() => _category = v ?? _category),
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: DropdownButtonFormField<ProjectStatus>(
                          initialValue: _status,
                          isExpanded: true,
                          decoration: const InputDecoration(
                            labelText: 'Status',
                          ),
                          items: [
                            for (final s in ProjectStatus.values)
                              DropdownMenuItem(value: s, child: Text(s.label)),
                          ],
                          onChanged: (v) =>
                              setState(() => _status = v ?? _status),
                        ),
                      ),
                    ],
                  ),
                  gap,
                  _multiline(_objectives, 'Client objectives', 5000),
                  gap,
                  _multiline(_scope, 'Project scope', 5000),
                  gap,
                  _multiline(_deliverables, 'Deliverables', 5000),
                  gap,
                  Row(
                    children: [
                      Expanded(
                        flex: 2,
                        child: TextFormField(
                          controller: _budget,
                          keyboardType: const TextInputType.numberWithOptions(
                            decimal: true,
                          ),
                          decoration: const InputDecoration(
                            labelText: 'Budget',
                          ),
                          validator: Validators.budget,
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: TextFormField(
                          controller: _currency,
                          textCapitalization: TextCapitalization.characters,
                          decoration: const InputDecoration(
                            labelText: 'Currency',
                          ),
                          validator: (v) =>
                              (v != null &&
                                  v.trim().isNotEmpty &&
                                  !RegExp(r'^[A-Za-z]{3}$').hasMatch(v.trim()))
                              ? '3-letter code'
                              : null,
                        ),
                      ),
                    ],
                  ),
                  gap,
                  TextFormField(
                    controller: _timeline,
                    decoration: const InputDecoration(
                      labelText: 'Expected timeline',
                      helperText: 'e.g. 6 weeks, launch by March',
                    ),
                    validator: (v) => Validators.maxLength(v, 200),
                  ),
                  gap,
                  TextFormField(
                    controller: _technologies,
                    decoration: const InputDecoration(
                      labelText: 'Technologies',
                      helperText: 'Comma separated, e.g. Flutter, Firebase',
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 8),
            ],
          ),
        ),
      ),
    );
  }

  Widget _multiline(TextEditingController c, String label, int max) =>
      TextFormField(
        controller: c,
        minLines: 2,
        maxLines: 5,
        decoration: InputDecoration(labelText: label, alignLabelWithHint: true),
        validator: (v) => Validators.maxLength(v, max),
      );
}

class _MoreDetails extends StatelessWidget {
  const _MoreDetails({required this.children, this.initiallyExpanded = false});
  final List<Widget> children;
  final bool initiallyExpanded;

  @override
  Widget build(BuildContext context) => NeoCard(
    padding: EdgeInsets.zero,
    child: Theme(
      data: Theme.of(context).copyWith(dividerColor: Colors.transparent),
      child: ExpansionTile(
        initiallyExpanded: initiallyExpanded,
        maintainState: true,
        leading: const Icon(Icons.tune_rounded),
        title: const Text('More details'),
        subtitle: const Text('Category, status, scope, budget, timeline…'),
        tilePadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
        childrenPadding: const EdgeInsets.fromLTRB(16, 4, 16, 16),
        children: children,
      ),
    ),
  );
}

class _MultiLeadPickerSheet extends StatefulWidget {
  const _MultiLeadPickerSheet({
    required this.leads,
    required this.initialSelected,
  });
  final List<Lead> leads;
  final Set<String> initialSelected;

  @override
  State<_MultiLeadPickerSheet> createState() => _MultiLeadPickerSheetState();
}

class _MultiLeadPickerSheetState extends State<_MultiLeadPickerSheet> {
  String _query = '';
  late final Set<String> _selected = Set<String>.from(widget.initialSelected);

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final filtered = widget.leads.where((l) => l.matches(_query)).toList();
    return SizedBox(
      height: MediaQuery.sizeOf(context).height * 0.72,
      child: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(20, 0, 20, 12),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Expanded(
                      child: Text(
                        'Select leads (${_selected.length})',
                        style: theme.textTheme.titleLarge,
                      ),
                    ),
                    FilledButton(
                      onPressed: () => Navigator.of(context).pop(_selected),
                      child: const Text('Done'),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                TextField(
                  decoration: const InputDecoration(
                    prefixIcon: Icon(Icons.search, size: 20),
                    hintText: 'Search leads',
                  ),
                  onChanged: (v) => setState(() => _query = v.trim()),
                ),
              ],
            ),
          ),
          Expanded(
            child: filtered.isEmpty
                ? const EmptyState(
                    icon: Icons.person_search_outlined,
                    title: 'No matching leads',
                    compact: true,
                  )
                : ListView.builder(
                    padding: scrollPadding(
                      context,
                      const EdgeInsets.fromLTRB(12, 0, 12, 24),
                    ),
                    itemCount: filtered.length,
                    itemBuilder: (context, i) {
                      final l = filtered[i];
                      final checked = _selected.contains(l.id);
                      return SwitchListTile(
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(12),
                        ),
                        secondary: NameAvatar(name: l.name, radius: 18),
                        title: Text(
                          l.name,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                        ),
                        subtitle: l.companyName.isEmpty
                            ? null
                            : Text(
                                l.companyName,
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                              ),
                        value: checked,
                        onChanged: (v) => setState(() {
                          if (v == true) {
                            _selected.add(l.id);
                          } else {
                            _selected.remove(l.id);
                          }
                        }),
                      );
                    },
                  ),
          ),
        ],
      ),
    );
  }
}
