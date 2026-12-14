import 'package:flutter/material.dart';

import 'pdf_document.dart';

/// Keeps the order the user arranged when sections are rebuilt (language or
/// version switch): known sections follow [previous], new ones keep their place.
List<ExportSection> keepSectionOrder(List<ExportSection> previous, List<ExportSection> next) {
  if (previous.isEmpty) return List.of(next);
  final byId = {for (final s in next) s.id: s};
  final ordered = [for (final p in previous) if (byId.containsKey(p.id)) byId[p.id]!];
  for (var i = 0; i < next.length; i++) {
    final s = next[i];
    if (!ordered.contains(s)) ordered.insert(i.clamp(0, ordered.length), s);
  }
  return ordered;
}

/// Moves the section at [from] to [to] (both indexes in the list before the move).
void moveSection(List<ExportSection> sections, int from, int to) {
  if (from == to || from < 0 || from >= sections.length) return;
  final s = sections.removeAt(from);
  sections.insert(to.clamp(0, sections.length), s);
}

/// Sections of an exported PDF, arranged like the web editor's pages panel:
/// drag the handle (or use the menu) to reorder, switch a section off to
/// leave it out, open it to edit the text. The PDF follows this order.
class ExportSectionsEditor extends StatelessWidget {
  const ExportSectionsEditor({
    super.key,
    required this.sections,
    required this.controllers,
    required this.keyPrefix,
    required this.onChanged,
    this.maxLinesFor,
  });

  /// Edited in place (order and [ExportSection.enabled]); [onChanged] rebuilds the parent.
  final List<ExportSection> sections;
  final Map<String, TextEditingController> controllers;

  /// Distinguishes rebuilt section sets (version / language) so tiles reset.
  final String keyPrefix;
  final VoidCallback onChanged;
  final int Function(ExportSection section)? maxLinesFor;

  void _move(int from, int to) {
    moveSection(sections, from, to);
    onChanged();
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final count = sections.length;
    return ReorderableListView.builder(
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      buildDefaultDragHandles: false,
      itemCount: count,
      onReorderItem: _move,
      proxyDecorator: (child, _, animation) => Material(elevation: 6, borderRadius: BorderRadius.circular(12), child: child),
      itemBuilder: (context, i) {
        final s = sections[i];
        return Card(
          key: ValueKey('$keyPrefix-${s.id}'),
          margin: const EdgeInsets.only(bottom: 8),
          clipBehavior: Clip.antiAlias,
          child: ExpansionTile(
            shape: const Border(),
            collapsedShape: const Border(),
            tilePadding: const EdgeInsets.only(left: 4, right: 8),
            leading: ReorderableDragStartListener(
              index: i,
              child: Semantics(
                label: 'Drag to move ${s.title}',
                child: const Padding(padding: EdgeInsets.all(8), child: Icon(Icons.drag_indicator)),
              ),
            ),
            title: Text(s.title, style: theme.textTheme.titleSmall),
            subtitle: Text(
              '${i + 1} of $count · ${s.enabled ? 'Included' : 'Left out'}',
              style: theme.textTheme.bodySmall?.copyWith(color: s.enabled ? theme.colorScheme.primary : null),
            ),
            trailing: Row(mainAxisSize: MainAxisSize.min, children: [
              PopupMenuButton<int>(
                tooltip: 'Move ${s.title}',
                icon: const Icon(Icons.swap_vert),
                onSelected: (to) => _move(i, to),
                itemBuilder: (_) => [
                  PopupMenuItem(value: 0, enabled: i > 0, child: const ListTile(leading: Icon(Icons.vertical_align_top), title: Text('Move to top'))),
                  PopupMenuItem(value: i - 1, enabled: i > 0, child: const ListTile(leading: Icon(Icons.arrow_upward), title: Text('Move up'))),
                  PopupMenuItem(value: i + 1, enabled: i < count - 1, child: const ListTile(leading: Icon(Icons.arrow_downward), title: Text('Move down'))),
                  PopupMenuItem(value: count - 1, enabled: i < count - 1, child: const ListTile(leading: Icon(Icons.vertical_align_bottom), title: Text('Move to bottom'))),
                ],
              ),
              Switch(
                value: s.enabled,
                onChanged: (v) {
                  s.enabled = v;
                  onChanged();
                },
              ),
            ]),
            childrenPadding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
            children: [
              TextField(
                controller: controllers[s.id],
                minLines: 3,
                maxLines: maxLinesFor?.call(s) ?? 10,
                decoration: const InputDecoration(hintText: 'Section text', alignLabelWithHint: true),
              ),
            ],
          ),
        );
      },
    );
  }
}
