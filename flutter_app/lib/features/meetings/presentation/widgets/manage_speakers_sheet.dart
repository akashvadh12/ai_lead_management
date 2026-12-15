import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../../ai_analysis/domain/speaker_normalize.dart';
import '../../../ai_analysis/domain/speaker_person.dart';
import '../../../ai_analysis/domain/transcript.dart';
import '../../../leads/data/lead_repository.dart';
import '../../../leads/domain/lead.dart';
import '../../../organizations/presentation/organization_cubit.dart';
import '../../../team/presentation/team_cubits.dart';

/// Assign / merge speakers for a transcript. Returns updated transcript or null.
Future<Transcript?> showManageSpeakersSheet({
  required BuildContext context,
  required Transcript transcript,
  required String currentUserId,
  required String currentUserName,
}) {
  return showModalBottomSheet<Transcript>(
    context: context,
    isScrollControlled: true,
    showDragHandle: true,
    builder: (ctx) => _ManageSpeakersSheet(
      transcript: transcript,
      currentUserId: currentUserId,
      currentUserName: currentUserName,
    ),
  );
}

class _ManageSpeakersSheet extends StatefulWidget {
  const _ManageSpeakersSheet({
    required this.transcript,
    required this.currentUserId,
    required this.currentUserName,
  });

  final Transcript transcript;
  final String currentUserId;
  final String currentUserName;

  @override
  State<_ManageSpeakersSheet> createState() => _ManageSpeakersSheetState();
}

class _ManageSpeakersSheetState extends State<_ManageSpeakersSheet> {
  late Transcript _tx;

  @override
  void initState() {
    super.initState();
    _tx = widget.transcript.speakerMap.isEmpty ? normalizeTranscriptSpeakers(widget.transcript) : widget.transcript;
  }

  String _sample(String id) {
    for (final s in _tx.segments) {
      if (s.speaker == id && s.text.trim().isNotEmpty) return s.text.trim();
    }
    return '';
  }

  Future<void> _assign(String speakerId) async {
    final entry = await showModalBottomSheet<SpeakerMapEntry>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (ctx) => _AssignPersonSheet(
        currentUserId: widget.currentUserId,
        currentUserName: widget.currentUserName,
        existing: _tx.speakerMap[speakerId],
      ),
    );
    if (entry == null || !mounted) return;
    final map = Map<String, SpeakerMapEntry>.from(_tx.speakerMap);
    final prev = map[speakerId];
    map[speakerId] = entry.copyWith(label: prev?.label ?? entry.label);
    setState(() => _tx = _tx.withSpeakerMap(map));
  }

  void _unassign(String speakerId) {
    final map = Map<String, SpeakerMapEntry>.from(_tx.speakerMap);
    final prev = map[speakerId];
    if (prev == null) return;
    map[speakerId] = SpeakerMapEntry(label: prev.label, displayName: '', type: SpeakerPersonType.custom);
    setState(() => _tx = _tx.withSpeakerMap(map));
  }

  Future<void> _merge(String sourceId) async {
    final targets = [for (final id in _tx.speakers) if (id != sourceId) id];
    if (targets.isEmpty) return;
    final target = await showDialog<String>(
      context: context,
      builder: (ctx) => SimpleDialog(
        title: const Text('Merge into'),
        children: [
          for (final id in targets)
            SimpleDialogOption(
              onPressed: () => Navigator.pop(ctx, id),
              child: Text(_tx.displayNameFor(id)),
            ),
        ],
      ),
    );
    if (target == null || !mounted) return;
    setState(() => _tx = mergeSpeakers(_tx, sourceId, target));
  }

  @override
  Widget build(BuildContext context) {
    return SafeArea(
      child: SizedBox(
        height: MediaQuery.sizeOf(context).height * 0.75,
        child: Column(
          children: [
            ListTile(
              title: const Text('Manage speakers'),
              trailing: TextButton(
                onPressed: () => Navigator.pop(context, _tx),
                child: const Text('Save'),
              ),
            ),
            Expanded(
              child: ListView.builder(
                itemCount: _tx.speakers.length,
                itemBuilder: (context, i) {
                  final id = _tx.speakers[i];
                  final name = _tx.displayNameFor(id);
                  final sample = _sample(id);
                  return ListTile(
                    title: Text(name),
                    subtitle: Text(sample.isEmpty ? id : sample, maxLines: 2, overflow: TextOverflow.ellipsis),
                    trailing: PopupMenuButton<String>(
                      onSelected: (v) {
                        if (v == 'assign') _assign(id);
                        if (v == 'unassign') _unassign(id);
                        if (v == 'merge') _merge(id);
                      },
                      itemBuilder: (_) => const [
                        PopupMenuItem(value: 'assign', child: Text('Assign person')),
                        PopupMenuItem(value: 'unassign', child: Text('Clear name')),
                        PopupMenuItem(value: 'merge', child: Text('Merge into…')),
                      ],
                    ),
                    onTap: () => _assign(id),
                  );
                },
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _AssignPersonSheet extends StatefulWidget {
  const _AssignPersonSheet({
    required this.currentUserId,
    required this.currentUserName,
    this.existing,
  });

  final String currentUserId;
  final String currentUserName;
  final SpeakerMapEntry? existing;

  @override
  State<_AssignPersonSheet> createState() => _AssignPersonSheetState();
}

class _AssignPersonSheetState extends State<_AssignPersonSheet> {
  final _custom = TextEditingController();
  List<Lead> _leads = const [];

  @override
  void initState() {
    super.initState();
    _custom.text = widget.existing?.type == SpeakerPersonType.custom ? widget.existing!.displayName : '';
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
      final leads = await context.read<LeadRepository>().watchLeads(org.orgId, const LeadFilter(), limit: 50).first;
      if (mounted) setState(() => _leads = leads);
    } catch (_) {}
  }

  @override
  Widget build(BuildContext context) {
    final members = context.watch<MembersCubit>().activeMembers;
    return SafeArea(
      child: SizedBox(
        height: MediaQuery.sizeOf(context).height * 0.65,
        child: ListView(
          children: [
            const ListTile(title: Text('Assign speaker')),
            ListTile(
              leading: const Icon(Icons.face_rounded),
              title: Text('${widget.currentUserName} (me)'),
              onTap: () => Navigator.pop(
                context,
                SpeakerMapEntry.attendee(
                  displayName: widget.currentUserName,
                  type: SpeakerPersonType.user,
                  refId: widget.currentUserId,
                ),
              ),
            ),
            const Divider(),
            const ListTile(dense: true, title: Text('Team')),
            for (final m in members)
              ListTile(
                title: Text(m.displayName),
                onTap: () => Navigator.pop(
                  context,
                  SpeakerMapEntry.attendee(
                    displayName: m.displayName,
                    type: SpeakerPersonType.user,
                    refId: m.userId,
                  ),
                ),
              ),
            const ListTile(dense: true, title: Text('Leads')),
            for (final l in _leads)
              ListTile(
                title: Text(l.name),
                subtitle: l.companyName.isEmpty ? null : Text(l.companyName),
                onTap: () => Navigator.pop(
                  context,
                  SpeakerMapEntry.attendee(
                    displayName: l.name,
                    type: SpeakerPersonType.lead,
                    refId: l.id,
                  ),
                ),
              ),
            const ListTile(dense: true, title: Text('Custom')),
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 0, 16, 24),
              child: Row(
                children: [
                  Expanded(
                    child: TextField(
                      controller: _custom,
                      decoration: const InputDecoration(hintText: 'Name', isDense: true),
                      textCapitalization: TextCapitalization.words,
                    ),
                  ),
                  TextButton(
                    onPressed: () {
                      final n = _custom.text.trim();
                      if (n.isEmpty) return;
                      Navigator.pop(
                        context,
                        SpeakerMapEntry.attendee(displayName: n, type: SpeakerPersonType.custom),
                      );
                    },
                    child: const Text('Use'),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
