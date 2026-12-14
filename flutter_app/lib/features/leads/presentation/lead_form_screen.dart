import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';

import '../../../app/theme/app_tokens.dart';
import '../../../app/app_stage.dart';
import '../../../app/theme/neo.dart';
import '../../../core/permissions/app_permissions.dart';
import '../../../core/state/view_state.dart';
import '../../../core/utils/validators.dart';
import '../../../shared/widgets/common.dart';
import '../../../shared/widgets/phone_field.dart';
import '../../../shared/widgets/remote_update_banner.dart';
import '../../../shared/widgets/scroll_padding.dart';
import '../../../shared/widgets/state_views.dart';
import '../../organizations/presentation/organization_cubit.dart';
import '../../team/presentation/team_cubits.dart';
import '../data/lead_repository.dart';
import '../domain/lead.dart';
import 'lead_cubits.dart';

/// Create (leadId == null) or edit a lead.
class LeadFormScreen extends StatelessWidget {
  const LeadFormScreen({super.key, this.leadId});
  final String? leadId;

  @override
  Widget build(BuildContext context) {
    final orgId = context.read<OrganizationCubit>().state.orgId;
    if (leadId == null) return const _LeadForm(lead: null);
    return BlocProvider(
      create: (context) => LeadCubit(context.read<LeadRepository>(), orgId, leadId!),
      child: BlocBuilder<LeadCubit, ViewState<Lead?>>(
        builder: (context, state) => switch (state) {
          ViewData(data: final lead?) => _LeadForm(key: ValueKey(lead.id), lead: lead),
          ViewData() => Scaffold(
              appBar: AppBar(),
              body: const EmptyState(icon: Icons.search_off, title: 'Lead not found'),
            ),
          _ => Scaffold(
              appBar: AppBar(title: const Text('Edit lead')),
              body: ViewStateView<Lead?>(state: state, onRetry: context.read<LeadCubit>().retry, data: (_) => const SizedBox()),
            ),
        },
      ),
    );
  }
}

class _LeadForm extends StatefulWidget {
  const _LeadForm({super.key, required this.lead});
  final Lead? lead;

  @override
  State<_LeadForm> createState() => _LeadFormState();
}

class _LeadFormState extends State<_LeadForm> {
  final _formKey = GlobalKey<FormState>();
  late final LeadInput _initial = widget.lead == null ? const LeadInput(name: '') : LeadInput.fromLead(widget.lead!);
  late final _name = TextEditingController(text: _initial.name);
  late final _company = TextEditingController(text: _initial.companyName);
  late final _email = TextEditingController(text: _initial.email);
  late final _phone = TextEditingController();
  late final _whatsapp = TextEditingController();
  late final _description = TextEditingController(text: _initial.description);
  late final _tags = TextEditingController(text: _initial.tags.join(', '));
  late LeadSource _source = _initial.source;
  late LeadStatus _status = _initial.status;
  late LeadPriority _priority = _initial.priority;
  late String? _assignedTo = _initial.assignedTo;
  String _phoneFull = '';
  String _whatsappFull = '';
  bool _dirty = false;
  bool _hasRemoteUpdate = false;
  bool _suppressDirty = false;

  bool get _isEdit => widget.lead != null;

  @override
  void didUpdateWidget(covariant _LeadForm oldWidget) {
    super.didUpdateWidget(oldWidget);
    final next = widget.lead;
    final prev = oldWidget.lead;
    if (next == null || prev == null) return;
    if (next == prev) return;
    if (!_dirty) {
      _applyLead(next);
    } else {
      setState(() => _hasRemoteUpdate = true);
    }
  }

  void _applyLead(Lead lead) {
    final nextInput = LeadInput.fromLead(lead);
    _suppressDirty = true;
    _name.text = nextInput.name;
    _company.text = nextInput.companyName;
    _email.text = nextInput.email;
    _description.text = nextInput.description;
    _tags.text = nextInput.tags.join(', ');
    _phoneFull = nextInput.phone;
    _whatsappFull = nextInput.whatsapp;
    _suppressDirty = false;
    setState(() {
      _source = nextInput.source;
      _status = nextInput.status;
      _priority = nextInput.priority;
      _assignedTo = nextInput.assignedTo;
      _dirty = false;
      _hasRemoteUpdate = false;
    });
  }

  void _markDirty() {
    if (_suppressDirty || _dirty) return;
    setState(() => _dirty = true);
  }

  @override
  void dispose() {
    for (final c in [_name, _company, _email, _phone, _whatsapp, _description, _tags]) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _save() async {
    if (!_formKey.currentState!.validate()) return;
    final orgState = context.read<OrganizationCubit>().state;
    final members = context.read<MembersCubit>();
    final repo = context.read<LeadRepository>();
    final input = LeadInput(
      name: _name.text,
      companyName: _company.text,
      contactPerson: _initial.contactPerson,
      email: _email.text,
      phone: _phoneFull.isNotEmpty ? _phoneFull : _phone.text,
      whatsapp: _whatsappFull.isNotEmpty ? _whatsappFull : _whatsapp.text,
      source: _source,
      status: _status,
      priority: _priority,
      assignedTo: _assignedTo,
      assignedToName: _assignedTo == null
          ? null
          : (members.byId(_assignedTo)?.displayName ?? _initial.assignedToName),
      description: _description.text,
      tags: _tags.text.split(','),
    );
    String? newId;
    final ok = await runGuarded(context, () async {
      if (_isEdit) {
        await repo.updateLead(orgId: orgState.orgId, leadId: widget.lead!.id, uid: orgState.uid!, input: input);
      } else {
        newId = await repo.createLead(orgId: orgState.orgId, uid: orgState.uid!, input: input);
      }
    }, successMessage: _isEdit ? 'Lead updated' : 'Lead created');
    if (!ok || !mounted) return;
    if (_isEdit) {
      context.pop();
    } else {
      context.pushReplacement(AppRoutes.lead(newId!));
    }
  }

  @override
  Widget build(BuildContext context) {
    final orgState = context.watch<OrganizationCubit>().state;
    final canAssign = orgState.permissions.can(AppPermission.leadsAssign);
    final members = context.watch<MembersCubit>().activeMembers;
    const gap = SizedBox(height: 16);
    return Scaffold(
      appBar: AppBar(title: Text(_isEdit ? 'Edit lead' : 'New lead')),
      bottomNavigationBar: AppBottomActionBar(
        maxWidth: AppSizes.formMaxWidth,
        child: AppButton.primary(label: _isEdit ? 'Save changes' : 'Create lead', icon: Icons.check_rounded, onPressed: _save),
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
                message: 'This lead was updated on another device.',
                onRefresh: () {
                  final current = widget.lead;
                  if (current != null) _applyLead(current);
                },
              ),
              NeoCard(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Text('Basics', style: Theme.of(context).textTheme.titleMedium),
                    gap,
                    TextFormField(
                      controller: _name,
                      textCapitalization: TextCapitalization.words,
                      decoration: const InputDecoration(
                        labelText: 'Lead name *',
                        helperText: 'e.g. ABC Hospital',
                        prefixIcon: Icon(Icons.person_outline, size: 20),
                      ),
                      validator: (v) => Validators.required(v, field: 'Lead name') ?? Validators.maxLength(v, 200),
                    ),
                    gap,
                    TextFormField(
                      controller: _email,
                      keyboardType: TextInputType.emailAddress,
                      decoration: const InputDecoration(labelText: 'Email', prefixIcon: Icon(Icons.mail_outline, size: 20)),
                      validator: (v) => Validators.email(v, optional: true),
                    ),
                    gap,
                    PhoneField(
                      controller: _phone,
                      label: 'Phone',
                      initialFullNumber: _initial.phone,
                      onChangedFull: (v) => _phoneFull = v,
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 16),
              _MoreDetails(
                initiallyExpanded: _isEdit,
                children: [
                  TextFormField(
                    controller: _company,
                    textCapitalization: TextCapitalization.words,
                    decoration: const InputDecoration(labelText: 'Company name', prefixIcon: Icon(Icons.apartment, size: 20)),
                    validator: (v) => Validators.maxLength(v, 200),
                  ),
                  gap,
                  PhoneField(
                    controller: _whatsapp,
                    label: 'WhatsApp',
                    helperText: 'Uses country code (default India)',
                    initialFullNumber: _initial.whatsapp.isNotEmpty ? _initial.whatsapp : _initial.phone,
                    onChangedFull: (v) => _whatsappFull = v,
                  ),
                  gap,
                  DropdownButtonFormField<LeadSource>(
                    initialValue: _source,
                    decoration: const InputDecoration(labelText: 'Lead source'),
                    items: [for (final s in LeadSource.values) DropdownMenuItem(value: s, child: Text(s.label))],
                    onChanged: (v) => setState(() => _source = v ?? _source),
                  ),
                  gap,
                  Row(
                    children: [
                      Expanded(
                        child: DropdownButtonFormField<LeadStatus>(
                          initialValue: _status,
                          decoration: const InputDecoration(labelText: 'Status'),
                          items: [for (final s in LeadStatus.values) DropdownMenuItem(value: s, child: Text(s.label))],
                          onChanged: (v) => setState(() => _status = v ?? _status),
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: DropdownButtonFormField<LeadPriority>(
                          initialValue: _priority,
                          decoration: const InputDecoration(labelText: 'Priority'),
                          items: [for (final p in LeadPriority.values) DropdownMenuItem(value: p, child: Text(p.label))],
                          onChanged: (v) => setState(() => _priority = v ?? _priority),
                        ),
                      ),
                    ],
                  ),
                  if (canAssign) ...[
                    gap,
                    DropdownButtonFormField<String?>(
                      initialValue: members.any((m) => m.userId == _assignedTo) ? _assignedTo : null,
                      decoration: const InputDecoration(labelText: 'Assigned sales member'),
                      items: [
                        const DropdownMenuItem<String?>(value: null, child: Text('Unassigned')),
                        for (final m in members) DropdownMenuItem<String?>(value: m.userId, child: Text(m.displayName)),
                      ],
                      onChanged: (v) => setState(() => _assignedTo = v),
                    ),
                  ],
                  gap,
                  TextFormField(
                    controller: _tags,
                    decoration: const InputDecoration(labelText: 'Tags', helperText: 'Comma separated, e.g. healthcare, website'),
                  ),
                  gap,
                  TextFormField(
                    controller: _description,
                    maxLines: 4,
                    decoration: const InputDecoration(labelText: 'Description', alignLabelWithHint: true),
                    validator: (v) => Validators.maxLength(v, 5000),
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
            subtitle: const Text('Company, WhatsApp, source, status, tags…'),
            tilePadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
            childrenPadding: const EdgeInsets.fromLTRB(16, 4, 16, 16),
            children: children,
          ),
        ),
      );
}
