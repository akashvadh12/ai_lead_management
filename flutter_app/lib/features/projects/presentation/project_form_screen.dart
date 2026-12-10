import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';

import '../../../app/app_stage.dart';
import '../../../app/theme/neo.dart';
import '../../../core/state/view_state.dart';
import '../../../core/utils/validators.dart';
import '../../../shared/widgets/common.dart';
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
            ViewData(data: final lead?) => _ProjectForm(leadId: leadId, leadName: lead.name, project: null),
            ViewData() => Scaffold(appBar: AppBar(), body: const EmptyState(icon: Icons.search_off, title: 'Lead not found')),
            _ => Scaffold(
                appBar: AppBar(title: const Text('New project')),
                body: ViewStateView<Lead?>(state: state, onRetry: context.read<LeadCubit>().retry, data: (_) => const SizedBox()),
              ),
          },
        ),
      );
    }
    return BlocProvider(
      create: (c) => ProjectCubit(c.read<ProjectRepository>(), orgId, leadId!, projectId!),
      child: BlocBuilder<ProjectCubit, ViewState<Project?>>(
        builder: (context, state) => switch (state) {
          ViewData(data: final project?) =>
            _ProjectForm(key: ValueKey(project.id), leadId: leadId, leadName: project.leadName, project: project),
          ViewData() => Scaffold(appBar: AppBar(), body: const EmptyState(icon: Icons.search_off, title: 'Project not found')),
          _ => Scaffold(
              appBar: AppBar(title: const Text('Edit project')),
              body: ViewStateView<Project?>(state: state, onRetry: context.read<ProjectCubit>().retry, data: (_) => const SizedBox()),
            ),
        },
      ),
    );
  }
}

class _ProjectForm extends StatefulWidget {
  const _ProjectForm({super.key, this.leadId, this.leadName, required this.project});
  final String? leadId;
  final String? leadName;
  final Project? project;

  @override
  State<_ProjectForm> createState() => _ProjectFormState();
}

class _ProjectFormState extends State<_ProjectForm> {
  final _formKey = GlobalKey<FormState>();
  late final ProjectInput _initial =
      widget.project == null ? const ProjectInput(name: '') : ProjectInput.fromProject(widget.project!);
  late final _name = TextEditingController(text: _initial.name);
  late final _description = TextEditingController(text: _initial.description);
  late final _objectives = TextEditingController(text: _initial.objectives);
  late final _scope = TextEditingController(text: _initial.scope);
  late final _deliverables = TextEditingController(text: _initial.deliverables);
  late final _budget = TextEditingController(text: _initial.budget?.toString() ?? '');
  late final _currency = TextEditingController(text: _initial.currency);
  late final _timeline = TextEditingController(text: _initial.timeline);
  late final _technologies = TextEditingController(text: _initial.technologies.join(', '));
  late ProjectCategory _category = _initial.category;
  late ProjectStatus _status = _initial.status;
  Stream<List<Lead>>? _leadsStream;
  Lead? _selectedLead;

  bool get _isEdit => widget.project != null;

  @override
  void initState() {
    super.initState();
    if (widget.leadId == null) {
      final orgId = context.read<OrganizationCubit>().state.orgId;
      _leadsStream = context.read<LeadRepository>().watchLeads(orgId, const LeadFilter(), limit: 100);
    }
  }

  @override
  void dispose() {
    for (final c in [_name, _description, _objectives, _scope, _deliverables, _budget, _currency, _timeline, _technologies]) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _save() async {
    if (!_formKey.currentState!.validate()) return;
    final orgState = context.read<OrganizationCubit>().state;
    final repo = context.read<ProjectRepository>();
    final budgetText = _budget.text.trim().replaceAll(',', '');
    final input = ProjectInput(
      name: _name.text,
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
    final resolvedLeadId = widget.leadId ?? _selectedLead?.id;
    final resolvedLeadName = widget.leadName ?? _selectedLead?.name ?? '';
    if (resolvedLeadId == null) {
      showSnack(context, 'Please select a lead for this project.', type: SnackType.warning);
      return;
    }
    String? newId;
    final ok = await runGuarded(context, () async {
      if (_isEdit) {
        await repo.updateProject(
          orgId: orgState.orgId,
          leadId: resolvedLeadId,
          projectId: widget.project!.id,
          uid: orgState.uid!,
          input: input,
        );
      } else {
        newId = await repo.createProject(
          orgId: orgState.orgId,
          leadId: resolvedLeadId,
          leadName: resolvedLeadName,
          uid: orgState.uid!,
          input: input,
        );
      }
    }, successMessage: _isEdit ? 'Project updated' : 'Project created');
    if (!ok || !mounted) return;
    if (_isEdit) {
      context.pop();
    } else {
      context.pushReplacement(AppRoutes.project(resolvedLeadId, newId!));
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    const gap = SizedBox(height: 14);
    return Scaffold(
      appBar: AppBar(title: Text(_isEdit ? 'Edit project' : 'New project')),
      body: Form(
        key: _formKey,
        child: ContentWidth(
          child: ListView(
            padding: scrollPadding(context, const EdgeInsets.all(16)),
            children: [
              if (widget.leadId != null)
                NeoCard(
                  padding: const EdgeInsets.all(16),
                  child: Row(
                    children: [
                      Icon(Icons.person_outline, color: theme.colorScheme.primary),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text('Lead', style: theme.textTheme.labelSmall),
                            Text(widget.leadName ?? '', style: theme.textTheme.titleSmall),
                          ],
                        ),
                      ),
                    ],
                  ),
                )
              else
                NeoCard(
                  padding: const EdgeInsets.all(16),
                  child: StreamBuilder<List<Lead>>(
                    stream: _leadsStream,
                    builder: (context, snap) {
                      final leads = snap.data ?? const <Lead>[];
                      final current = _selectedLead != null && leads.any((l) => l.id == _selectedLead!.id)
                          ? leads.firstWhere((l) => l.id == _selectedLead!.id)
                          : null;
                      return DropdownButtonFormField<Lead>(
                        initialValue: current,
                        isExpanded: true,
                        decoration: const InputDecoration(
                          labelText: 'Lead / Client *',
                          hintText: 'Select a lead',
                          prefixIcon: Icon(Icons.person_outline),
                        ),
                        items: [
                          for (final l in leads)
                            DropdownMenuItem(
                              value: l,
                              child: Text(
                                l.companyName.isNotEmpty && l.companyName != l.name
                                    ? '${l.name} · ${l.companyName}'
                                    : l.name,
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                              ),
                            ),
                        ],
                        onChanged: (v) => setState(() => _selectedLead = v),
                        validator: (v) => v == null ? 'Please select a lead' : null,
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
                    Text('Name and a short description are enough to start.', style: theme.textTheme.bodySmall),
                    gap,
                    TextFormField(
                      controller: _name,
                      textCapitalization: TextCapitalization.sentences,
                      decoration: const InputDecoration(
                        labelText: 'Project name *',
                        hintText: 'e.g. Hospital Website',
                        prefixIcon: Icon(Icons.folder_outlined),
                      ),
                      validator: (v) => Validators.required(v, field: 'Project name') ?? Validators.maxLength(v, 200),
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
                  Row(children: [
                    Expanded(
                      child: DropdownButtonFormField<ProjectCategory>(
                        initialValue: _category,
                        isExpanded: true,
                        decoration: const InputDecoration(labelText: 'Category'),
                        items: [for (final c in ProjectCategory.values) DropdownMenuItem(value: c, child: Text(c.label))],
                        onChanged: (v) => setState(() => _category = v ?? _category),
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: DropdownButtonFormField<ProjectStatus>(
                        initialValue: _status,
                        isExpanded: true,
                        decoration: const InputDecoration(labelText: 'Status'),
                        items: [for (final s in ProjectStatus.values) DropdownMenuItem(value: s, child: Text(s.label))],
                        onChanged: (v) => setState(() => _status = v ?? _status),
                      ),
                    ),
                  ]),
                  gap,
                  _multiline(_objectives, 'Client objectives', 5000),
                  gap,
                  _multiline(_scope, 'Project scope', 5000),
                  gap,
                  _multiline(_deliverables, 'Deliverables', 5000),
                  gap,
                  Row(children: [
                    Expanded(
                      flex: 2,
                      child: TextFormField(
                        controller: _budget,
                        keyboardType: const TextInputType.numberWithOptions(decimal: true),
                        decoration: const InputDecoration(labelText: 'Budget'),
                        validator: Validators.budget,
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: TextFormField(
                        controller: _currency,
                        textCapitalization: TextCapitalization.characters,
                        decoration: const InputDecoration(labelText: 'Currency'),
                        validator: (v) => (v != null && v.trim().isNotEmpty && !RegExp(r'^[A-Za-z]{3}$').hasMatch(v.trim()))
                            ? '3-letter code'
                            : null,
                      ),
                    ),
                  ]),
                  gap,
                  TextFormField(
                    controller: _timeline,
                    decoration: const InputDecoration(labelText: 'Expected timeline', helperText: 'e.g. 6 weeks, launch by March'),
                    validator: (v) => Validators.maxLength(v, 200),
                  ),
                  gap,
                  TextFormField(
                    controller: _technologies,
                    decoration: const InputDecoration(labelText: 'Technologies', helperText: 'Comma separated, e.g. Flutter, Firebase'),
                  ),
                ],
              ),
              const SizedBox(height: 24),
              BusyButton(label: _isEdit ? 'Save changes' : 'Create project', icon: Icons.check, onPressed: _save),
            ],
          ),
        ),
      ),
    );
  }

  Widget _multiline(TextEditingController c, String label, int max) => TextFormField(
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
            childrenPadding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
            children: children,
          ),
        ),
      );
}
