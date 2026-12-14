import 'package:flutter_test/flutter_test.dart';
import 'package:resiliencesoft_briefly_ai/features/ai_analysis/domain/ai_analysis_record.dart';
import 'package:resiliencesoft_briefly_ai/features/plans/domain/project_plan.dart';
import 'package:resiliencesoft_briefly_ai/features/plans/export/plan_export.dart';
import 'package:resiliencesoft_briefly_ai/shared/pdf/pdf_document.dart';
import 'package:resiliencesoft_briefly_ai/shared/pdf/pdf_translator.dart';

ProjectPlan _plan({String language = 'en'}) => ProjectPlan.fromMap({
  'id': 'p1',
  'projectId': 'pr1',
  'projectName': 'Hospital App',
  'version': 2,
  'title': 'अस्पताल ऐप योजना',
  'status': 'draft',
  'plan': {
    'language': language,
    'summary': 'Build a booking app.',
    'objectives': ['Launch in 8 weeks'],
    'timeline': {'startDate': '2026-12-14', 'endDate': '2027-02-08', 'totalDurationWeeks': 8, 'notes': 'Two sprints'},
    'phases': [
      {
        'name': 'Discovery',
        'description': 'Understand needs',
        'milestones': [
          {'title': 'Sign-off', 'dueDate': '2026-12-20'},
        ],
        'tasks': [
          {
            'id': 'T1.1',
            'title': 'Workshop',
            'owner': 'Asha',
            'priority': 'high',
            'status': 'in_progress',
            'estimateHours': 6,
          },
        ],
        'deliverables': ['Requirements doc'],
      },
    ],
    'risks': [
      {'risk': 'Late content', 'impact': 'high', 'likelihood': 'low', 'mitigation': 'Start early'},
    ],
    'team': [
      {'role': 'Designer', 'name': 'Ravi', 'allocation': '50%'},
    ],
    'assumptions': ['Client approves fast'],
    'openQuestions': ['Which payment gateway?'],
  },
});

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test('plan keeps the language it was generated in; unknown values mean English', () {
    expect(_plan(language: 'hi').language, 'hi');
    expect(planLanguage(_plan(language: 'hinglish')), MeetingLanguage.hinglish);
    expect(_plan(language: 'fr').language, 'en');
  });

  test('English plan sections use English headings and labels', () {
    final sections = buildPlanExportSections(_plan(), MeetingLanguage.english);
    expect(sections.map((s) => s.title), containsAll(['Summary', 'Objectives', 'Risks', 'Team', 'Open questions']));
    final phase = sections.firstWhere((s) => s.id == 'phase-0');
    expect(phase.text, contains('T1.1 Workshop'));
    expect(phase.text, contains('High priority'));
    expect(phase.text, contains('In progress'));
  });

  test('Hindi plan headings, dates and enum values are Devanagari; ids, owners and dates stay', () {
    final sections = buildPlanExportSections(_plan(), MeetingLanguage.hindi);
    expect(sections.firstWhere((s) => s.id == 'risks').title, 'जोखिम');
    final phase = sections.firstWhere((s) => s.id == 'phase-0');
    expect(phase.text, contains('उच्च प्राथमिकता'));
    expect(phase.text, contains('प्रगति में'));
    expect(phase.text, contains('T1.1'));
    expect(phase.text, contains('Asha'));
    expect(phase.text, contains('2026-12-20'));
    expect(sections.firstWhere((s) => s.id == 'summary').text, contains('सप्ताह'));
    expect(sections.firstWhere((s) => s.id == 'risks').text, contains('प्रभाव: उच्च'));
  });

  test('translated free text is used and the collector sees only free text', () {
    final c = PdfTranslator.collector();
    buildPlanExportSections(_plan(), MeetingLanguage.hindi, tr: c.tr);
    expect(c.texts['summary'], 'Build a booking app.');
    expect(c.texts.values, containsAll(['Workshop', 'Late content', 'Designer']));
    expect(c.texts.values, isNot(contains('T1.1')));
    expect(c.texts.values, isNot(contains('Asha')));
    final sections = buildPlanExportSections(
      _plan(),
      MeetingLanguage.hindi,
      tr: (id, text) => text == 'Late content' ? 'देर से कंटेंट' : text,
    );
    expect(sections.firstWhere((s) => s.id == 'risks').text, contains('देर से कंटेंट'));
  });

  test('HTML and file name for a Hindi plan', () async {
    final sections = buildPlanExportSections(_plan(language: 'hi'), MeetingLanguage.hindi);
    final html = buildPlanExportHtml(
      plan: _plan(language: 'hi'),
      sections: sections,
      brandName: 'Briefly',
      language: MeetingLanguage.hindi,
      fonts: await PdfFonts.load(),
    );
    expect(html, contains('lang="hi"'));
    expect(html, contains('अस्पताल ऐप योजना'));
    expect(html, contains('@font-face'));
    final name = planExportFileName(_plan(language: 'hi'), MeetingLanguage.hindi);
    expect(name, startsWith('अस्पताल'));
    expect(name, endsWith('_v2_Hindi.pdf'));
  });

  test('detailed plan fields are parsed and exported; old plans keep working', () {
    final plan = detailedPlan();
    expect(plan.inScope, ['Booking by department and doctor']);
    expect(plan.outOfScope, ['Insurance billing']);
    expect(plan.dependencies, ['Client shares doctor schedules']);
    expect(plan.nextSteps, ['Confirm the payment provider']);
    expect(plan.phases.first.tasks.first.dependsOn, ['T1.0']);

    final text = buildPlanExportSections(plan, MeetingLanguage.english).map((s) => '${s.title}\n${s.text}').join('\n');
    for (final s in [
      'Scope',
      'In scope:',
      'Booking by department and doctor',
      'Out of scope:',
      'Client approves scope',
      'Dependencies: T1.0',
      'Client shares doctor schedules',
      'Confirm the payment provider',
      '(Owner: Asha)',
    ]) {
      expect(text, contains(s), reason: 'missing $s');
    }

    final old = buildPlanExportSections(_plan(), MeetingLanguage.english).map((s) => s.id).toList();
    expect(old, isNot(contains('scope')));
    expect(old, isNot(contains('dependencies')));
    expect(old, isNot(contains('nextSteps')));
  });
}

ProjectPlan detailedPlan() => ProjectPlan.fromMap({
  'id': 'p2',
  'projectId': 'pr1',
  'version': 3,
  'title': 'Hospital App plan',
  'status': 'draft',
  'plan': {
    'summary': 'Build a booking app.',
    'scope': {
      'inScope': ['Booking by department and doctor'],
      'outOfScope': ['Insurance billing'],
    },
    'phases': [
      {
        'name': 'Discovery',
        'milestones': [
          {'title': 'Sign-off', 'dueDate': '2026-12-20', 'description': 'Client approves scope'},
        ],
        'tasks': [
          {'id': 'T1.1', 'title': 'Workshop', 'dependsOn': ['T1.0']},
        ],
      },
    ],
    'risks': [
      {'risk': 'Late content', 'impact': 'high', 'mitigation': 'Start early', 'owner': 'Asha'},
    ],
    'dependencies': ['Client shares doctor schedules'],
    'nextSteps': ['Confirm the payment provider'],
  },
});
