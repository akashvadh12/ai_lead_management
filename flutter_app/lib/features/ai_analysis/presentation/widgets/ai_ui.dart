import 'package:flutter/material.dart';

import '../../../../app/theme/app_palette.dart';

Color sentimentColor(String sentiment) => switch (sentiment) {
      'positive' => AppPalette.green,
      'negative' => AppPalette.red,
      'mixed' => AppPalette.amber,
      _ => AppPalette.slate,
    };

String sentimentLabel(String sentiment) =>
    sentiment.isEmpty ? 'Neutral' : '${sentiment[0].toUpperCase()}${sentiment.substring(1)}';

/// Bulleted list of strings, or nothing when empty.
class BulletList extends StatelessWidget {
  const BulletList(this.items, {super.key});
  final List<String> items;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        for (final item in items)
          Padding(
            padding: const EdgeInsets.only(bottom: 6),
            child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Padding(
                padding: const EdgeInsets.only(top: 8, right: 10),
                child: Icon(Icons.circle, size: 6, color: Theme.of(context).colorScheme.primary),
              ),
              Expanded(child: SelectableText(item)),
            ]),
          ),
      ],
    );
  }
}
