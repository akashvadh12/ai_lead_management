import 'package:flutter/material.dart';

Color sentimentColor(String sentiment) => switch (sentiment) {
      'positive' => Colors.green,
      'negative' => Colors.red,
      'mixed' => Colors.orange,
      _ => Colors.blueGrey,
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
              const Padding(padding: EdgeInsets.only(top: 7, right: 8), child: Icon(Icons.circle, size: 6)),
              Expanded(child: SelectableText(item)),
            ]),
          ),
      ],
    );
  }
}
