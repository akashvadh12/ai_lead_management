import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../../ai_analysis/domain/speaker_person.dart';
import '../../../leads/data/lead_repository.dart';
import '../../../leads/domain/lead.dart';
import '../../../organizations/presentation/organization_cubit.dart';
import '../../../team/presentation/team_cubits.dart';

/// Chip list + add sheet for meeting attendees (leads / team / custom / me).
class MeetingAttendeesPicker extends StatelessWidget {
  const MeetingAttendeesPicker({
    super.key,
    required this.attendees,
    required this.onChanged,
    required this.currentUserId,
    required this.currentUserName,
  });

  final List<SpeakerMapEntry> attendees;
  final ValueChanged<List<SpeakerMapEntry>> onChanged;
  final String currentUserId;
  final String currentUserName;

  bool get _hasMe => attendees.any((a) => a.type == SpeakerPersonType.user && a.refId == currentUserId);

  Future<void> _openAdd(BuildContext context) async {
    final next = await showModalBottomSheet<List<SpeakerMapEntry>>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (ctx) => _AddAttendeeSheet(
        current: attendees,
        currentUserId: currentUserId,
        currentUserName: currentUserName,
      ),
    );
    if (next != null) onChanged(next);
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          children: [
            Expanded(
              child: Text('Who’s in this call?', style: theme.textTheme.titleSmall),
            ),
            TextButton.icon(
              onPressed: () => _openAdd(context),
              icon: const Icon(Icons.person_add_alt_1_rounded, size: 18),
              label: const Text('Add'),
            ),
          ],
        ),
        if (!_hasMe)
          Padding(
            padding: const EdgeInsets.only(bottom: 8),
            child: Align(
              alignment: Alignment.centerLeft,
              child: ActionChip(
                avatar: const Icon(Icons.face_rounded, size: 18),
                label: Text('Add me ($currentUserName)'),
                onPressed: () => onChanged([
                  ...attendees,
                  SpeakerMapEntry.attendee(
                    displayName: currentUserName,
                    type: SpeakerPersonType.user,
                    refId: currentUserId,
                  ),
                ]),
              ),
            ),
          ),
        if (attendees.isEmpty)
          Text(
            'Optional. Helps label speakers after transcription.',
            style: theme.textTheme.bodySmall?.copyWith(color: theme.colorScheme.onSurfaceVariant),
          )
        else
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              for (final a in attendees)
                InputChip(
                  label: Text(a.displayName),
                  avatar: Icon(
                    a.type == SpeakerPersonType.user
                        ? Icons.badge_rounded
                        : a.type == SpeakerPersonType.lead
                            ? Icons.handshake_rounded
                            : Icons.person_outline_rounded,
                    size: 16,
                  ),
                  onDeleted: () => onChanged([for (final x in attendees) if (x != a) x]),
                ),
            ],
          ),
      ],
    );
  }
}

class _AddAttendeeSheet extends StatefulWidget {
  const _AddAttendeeSheet({
    required this.current,
    required this.currentUserId,
    required this.currentUserName,
  });

  final List<SpeakerMapEntry> current;
  final String currentUserId;
  final String currentUserName;

  @override
  State<_AddAttendeeSheet> createState() => _AddAttendeeSheetState();
}

class _AddAttendeeSheetState extends State<_AddAttendeeSheet> {
  late List<SpeakerMapEntry> _list;
  final _custom = TextEditingController();
  List<Lead> _leads = const [];
  bool _loadingLeads = true;

  @override
  void initState() {
    super.initState();
    _list = [...widget.current];
    _loadLeads();
  }

  @override
  void dispose() {
    _custom.dispose();
    super.dispose();
  }

  Future<void> _loadLeads() async {
    try {
      final org = context.read<OrganizationCubit>().state;
      final repo = context.read<LeadRepository>();
      final leads = await repo.watchLeads(org.orgId, const LeadFilter(), limit: 50).first;
      if (mounted) {
        setState(() {
          _leads = leads;
          _loadingLeads = false;
        });
      }
    } catch (_) {
      if (mounted) setState(() => _loadingLeads = false);
    }
  }

  bool _has(SpeakerMapEntry a) {
    if (a.refId != null && a.refId!.isNotEmpty) {
      return _list.any((x) => x.type == a.type && x.refId == a.refId);
    }
    return _list.any((x) => x.displayName.toLowerCase() == a.displayName.toLowerCase());
  }

  void _toggle(SpeakerMapEntry a) {
    setState(() {
      if (_has(a)) {
        _list = [
          for (final x in _list)
            if (!(a.refId != null && a.refId!.isNotEmpty
                ? x.type == a.type && x.refId == a.refId
                : x.displayName.toLowerCase() == a.displayName.toLowerCase()))
              x,
        ];
      } else {
        _list = [..._list, a];
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    final members = context.watch<MembersCubit>().activeMembers;
    final me = SpeakerMapEntry.attendee(
      displayName: widget.currentUserName,
      type: SpeakerPersonType.user,
      refId: widget.currentUserId,
    );
    return SafeArea(
      child: Padding(
        padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(context).bottom),
        child: SizedBox(
          height: MediaQuery.sizeOf(context).height * 0.7,
          child: Column(
            children: [
              ListTile(
                title: const Text('Add attendees'),
                trailing: TextButton(
                  onPressed: () => Navigator.pop(context, _list),
                  child: const Text('Done'),
                ),
              ),
              CheckboxListTile(
                value: _has(me),
                onChanged: (_) => _toggle(me),
                title: Text('${widget.currentUserName} (me)'),
                secondary: const Icon(Icons.face_rounded),
              ),
              const Divider(height: 1),
              Expanded(
                child: ListView(
                  children: [
                    const ListTile(dense: true, title: Text('Team')),
                    for (final m in members)
                      CheckboxListTile(
                        value: _has(SpeakerMapEntry.attendee(
                          displayName: m.displayName,
                          type: SpeakerPersonType.user,
                          refId: m.userId,
                        )),
                        onChanged: (_) => _toggle(SpeakerMapEntry.attendee(
                          displayName: m.displayName,
                          type: SpeakerPersonType.user,
                          refId: m.userId,
                        )),
                        title: Text(m.displayName),
                        subtitle: m.email.isEmpty ? null : Text(m.email),
                      ),
                    const ListTile(dense: true, title: Text('Leads')),
                    if (_loadingLeads)
                      const Padding(
                        padding: EdgeInsets.all(16),
                        child: Center(child: CircularProgressIndicator()),
                      )
                    else if (_leads.isEmpty)
                      const ListTile(dense: true, title: Text('No leads yet'))
                    else
                      for (final l in _leads)
                        CheckboxListTile(
                          value: _has(SpeakerMapEntry.attendee(
                            displayName: l.name,
                            type: SpeakerPersonType.lead,
                            refId: l.id,
                          )),
                          onChanged: (_) => _toggle(SpeakerMapEntry.attendee(
                            displayName: l.name,
                            type: SpeakerPersonType.lead,
                            refId: l.id,
                          )),
                          title: Text(l.name),
                          subtitle: l.companyName.isEmpty ? null : Text(l.companyName),
                        ),
                    const ListTile(dense: true, title: Text('Custom name')),
                    Padding(
                      padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
                      child: Row(
                        children: [
                          Expanded(
                            child: TextField(
                              controller: _custom,
                              decoration: const InputDecoration(
                                hintText: 'Guest name',
                                isDense: true,
                              ),
                              textCapitalization: TextCapitalization.words,
                              onSubmitted: (_) {
                                final name = _custom.text.trim();
                                if (name.isEmpty) return;
                                _toggle(SpeakerMapEntry.attendee(
                                  displayName: name,
                                  type: SpeakerPersonType.custom,
                                ));
                                _custom.clear();
                              },
                            ),
                          ),
                          const SizedBox(width: 8),
                          TextButton(
                            onPressed: () {
                              final name = _custom.text.trim();
                              if (name.isEmpty) return;
                              _toggle(SpeakerMapEntry.attendee(
                                displayName: name,
                                type: SpeakerPersonType.custom,
                              ));
                              _custom.clear();
                            },
                            child: const Text('Add'),
                          ),
                        ],
                      ),
                    ),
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
