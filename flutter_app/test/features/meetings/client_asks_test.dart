import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:resiliencesoft_briefly_ai/features/ai_analysis/domain/meeting_analysis.dart';
import 'package:resiliencesoft_briefly_ai/features/meetings/presentation/widgets/meeting_client_asks_card.dart';

const asks = {
  'status': 'ready',
  'asks': [
    {
      'id': 'ask_1',
      'title': 'Online booking',
      'status': 'confirmed',
      'priority': 'high',
      'quote': 'people should book without calling',
      'time': '12:40',
      'speaker': 'Client',
      'howItShouldWork': ['pick service', 'pay'],
      'look': 'simple, mobile first',
      'weShould': ['design booking screens'],
      'unclear': ['refunds?'],
      'worried': true,
      'worryNote': 'unsure about payments',
    },
  ],
};

void main() {
  test('client asks survive saving an analysis from the app', () {
    final a = MeetingAnalysis.fromMap({'title': 'x', 'clientAsks': asks});
    expect(a.toMap()['clientAsks'], asks);
  });

  test('time labels become positions', () {
    expect(parseAskTime('12:40'), const Duration(minutes: 12, seconds: 40));
    expect(parseAskTime('01:02:03'), const Duration(hours: 1, minutes: 2, seconds: 3));
    expect(parseAskTime(''), isNull);
  });

  testWidgets('card shows what was asked, the client words and next steps', (tester) async {
    Duration? played;
    await tester.pumpWidget(MaterialApp(
      home: Scaffold(
        body: SingleChildScrollView(
          child: MeetingClientAsksCard(
            orgId: 'o',
            meetingId: 'm',
            initial: asks,
            canGenerate: true,
            onPlay: (d) => played = d,
          ),
        ),
      ),
    ));
    expect(find.text('Online booking'), findsOneWidget);
    expect(find.textContaining('people should book without calling'), findsOneWidget);
    expect(find.text('What to do next'), findsOneWidget);
    expect(find.textContaining('design booking screens'), findsNWidgets(2));
    expect(find.textContaining('unsure about payments'), findsOneWidget);
    await tester.tap(find.text('12:40'));
    expect(played, const Duration(minutes: 12, seconds: 40));
  });
}
