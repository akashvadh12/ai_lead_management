import 'package:equatable/equatable.dart';

import 'json_read.dart';

enum RequirementCategory {
  functional('functional', 'Functional'),
  nonFunctional('non_functional', 'Non-functional'),
  technical('technical', 'Technical'),
  design('design', 'Design'),
  integration('integration', 'Integration'),
  featureIdea('feature_idea', 'Feature idea');

  const RequirementCategory(this.key, this.label);
  final String key;
  final String label;

  static List<String> get keys => [for (final c in values) c.key];
  static RequirementCategory fromKey(String key) =>
      values.firstWhere((c) => c.key == key, orElse: () => RequirementCategory.functional);
}

class ExtractedRequirement extends Equatable {
  const ExtractedRequirement({
    required this.title,
    this.description = '',
    this.category = RequirementCategory.functional,
    this.confirmed = false,
    this.priority = 'medium',
  });

  factory ExtractedRequirement.fromMap(Map<String, dynamic> m) => ExtractedRequirement(
        title: readString(m['title'] ?? m['name'] ?? m['requirement']),
        description: readString(m['description']),
        category: RequirementCategory.fromKey(readEnum(m['category'], RequirementCategory.keys, 'functional')),
        // Anything not explicitly confirmed by the client is a suggestion.
        confirmed: readEnum(m['status'], const ['confirmed', 'suggested'], 'suggested') == 'confirmed',
        priority: readEnum(m['priority'], const ['high', 'medium', 'low'], 'medium'),
      );

  final String title;
  final String description;
  final RequirementCategory category;

  /// True when the client explicitly agreed; false = suggested / inferred.
  final bool confirmed;
  final String priority;

  Map<String, dynamic> toMap() => {
        'title': title,
        'description': description,
        'category': category.key,
        'status': confirmed ? 'confirmed' : 'suggested',
        'priority': priority,
      };

  @override
  List<Object?> get props => [title, description, category, confirmed, priority];
}

class ActionItem extends Equatable {
  const ActionItem({required this.task, this.owner = '', this.dueDate = ''});

  factory ActionItem.fromMap(Map<String, dynamic> m) => ActionItem(
        task: readString(m['task'] ?? m['title'] ?? m['text']),
        owner: readString(m['owner'] ?? m['assignee']),
        dueDate: readString(m['dueDate'] ?? m['due']),
      );

  final String task;
  final String owner;
  final String dueDate;

  Map<String, dynamic> toMap() => {'task': task, 'owner': owner, 'dueDate': dueDate};

  @override
  List<Object?> get props => [task, owner, dueDate];
}

class Sentiment extends Equatable {
  const Sentiment({this.overall = 'neutral', this.clientTone = '', this.engagement = '', this.notes = ''});

  factory Sentiment.fromMap(Map<String, dynamic> m) => Sentiment(
        overall: readEnum(m['overall'], const ['positive', 'neutral', 'negative', 'mixed'], 'neutral'),
        clientTone: readString(m['clientTone']),
        engagement: readString(m['engagement']),
        notes: readString(m['notes']),
      );

  final String overall;
  final String clientTone;
  final String engagement;
  final String notes;

  Map<String, dynamic> toMap() => {'overall': overall, 'clientTone': clientTone, 'engagement': engagement, 'notes': notes};

  @override
  List<Object?> get props => [overall, clientTone, engagement, notes];
}

class BudgetInfo extends Equatable {
  const BudgetInfo({this.discussed = false, this.amount, this.currency = '', this.notes = ''});

  factory BudgetInfo.fromMap(Map<String, dynamic> m) {
    final amount = readDouble(m['amount']);
    final notes = readString(m['notes']);
    return BudgetInfo(
      discussed: readBool(m['discussed']) || amount != null || notes.isNotEmpty,
      amount: amount,
      currency: readString(m['currency']).toUpperCase(),
      notes: notes,
    );
  }

  final bool discussed;
  final double? amount;
  final String currency;
  final String notes;

  Map<String, dynamic> toMap() => {'discussed': discussed, 'amount': amount, 'currency': currency, 'notes': notes};

  @override
  List<Object?> get props => [discussed, amount, currency, notes];
}

class TimelineInfo extends Equatable {
  const TimelineInfo({this.notes = '', this.deadline = ''});

  factory TimelineInfo.fromMap(Map<String, dynamic> m) =>
      TimelineInfo(notes: readString(m['notes']), deadline: readString(m['deadline']));

  final String notes;
  final String deadline;

  bool get isEmpty => notes.isEmpty && deadline.isEmpty;

  Map<String, dynamic> toMap() => {'notes': notes, 'deadline': deadline};

  @override
  List<Object?> get props => [notes, deadline];
}

/// Meeting intelligence extracted from a transcript (spec §10).
class MeetingAnalysis extends Equatable {
  const MeetingAnalysis({
    this.title = '',
    this.summary = '',
    this.keyPoints = const [],
    this.sentiment = const Sentiment(),
    this.projectOverview = '',
    this.clientObjectives = const [],
    this.requirements = const [],
    this.designPreferences = const [],
    this.technologyStack = const [],
    this.integrations = const [],
    this.budget = const BudgetInfo(),
    this.timeline = const TimelineInfo(),
    this.deliverables = const [],
    this.decisions = const [],
    this.actionItems = const [],
    this.pendingQuestions = const [],
    this.insights,
    this.clientAsks,
    this.risks = const [],
    this.dependencies = const [],
    this.scopeChanges = const [],
  });

  factory MeetingAnalysis.fromMap(Map<String, dynamic> m) => MeetingAnalysis(
        title: readString(m['title']),
        summary: readString(m['summary']),
        keyPoints: readStringList(m['keyPoints']),
        sentiment: Sentiment.fromMap(readMap(m['sentiment'])),
        projectOverview: readString(m['projectOverview']),
        clientObjectives: readStringList(m['clientObjectives']),
        requirements: readMapList(m['requirements'])
            .map(ExtractedRequirement.fromMap)
            .where((r) => r.title.isNotEmpty)
            .toList(),
        designPreferences: readStringList(m['designPreferences']),
        technologyStack: readStringList(m['technologyStack']),
        integrations: readStringList(m['integrations']),
        budget: BudgetInfo.fromMap(readMap(m['budget'])),
        timeline: TimelineInfo.fromMap(readMap(m['timeline'])),
        deliverables: readStringList(m['deliverables']),
        decisions: readStringList(m['decisions']),
        actionItems: readMapList(m['actionItems']).map(ActionItem.fromMap).where((a) => a.task.isNotEmpty).toList(),
        pendingQuestions: readStringList(m['pendingQuestions']),
        insights: m['insights'] is Map ? Map<String, dynamic>.from(m['insights'] as Map) : null,
        clientAsks: m['clientAsks'] is Map ? Map<String, dynamic>.from(m['clientAsks'] as Map) : null,
        risks: readStringList(m['risks']),
        dependencies: readStringList(m['dependencies']),
        scopeChanges: readStringList(m['scopeChanges']),
      );

  final String title;
  final String summary;
  final List<String> keyPoints;
  final Sentiment sentiment;
  final String projectOverview;
  final List<String> clientObjectives;
  final List<ExtractedRequirement> requirements;
  final List<String> designPreferences;
  final List<String> technologyStack;
  final List<String> integrations;
  final BudgetInfo budget;
  final TimelineInfo timeline;
  final List<String> deliverables;
  final List<String> decisions;
  final List<ActionItem> actionItems;
  final List<String> pendingQuestions;
  final Map<String, dynamic>? insights;

  /// Per-ask cards written by the server.
  final Map<String, dynamic>? clientAsks;
  final List<String> risks;
  final List<String> dependencies;
  final List<String> scopeChanges;

  bool get isEmpty => summary.isEmpty && keyPoints.isEmpty && requirements.isEmpty && decisions.isEmpty;

  Map<String, dynamic> toMap() => {
        'title': title,
        'summary': summary,
        'keyPoints': keyPoints,
        'sentiment': sentiment.toMap(),
        'projectOverview': projectOverview,
        'clientObjectives': clientObjectives,
        'requirements': [for (final r in requirements) r.toMap()],
        'designPreferences': designPreferences,
        'technologyStack': technologyStack,
        'integrations': integrations,
        'budget': budget.toMap(),
        'timeline': timeline.toMap(),
        'deliverables': deliverables,
        'decisions': decisions,
        'actionItems': [for (final a in actionItems) a.toMap()],
        'pendingQuestions': pendingQuestions,
        if (insights != null) 'insights': insights,
        if (clientAsks != null) 'clientAsks': clientAsks,
        'risks': risks,
        'dependencies': dependencies,
        'scopeChanges': scopeChanges,
      };

  @override
  List<Object?> get props => [
        title, summary, keyPoints, sentiment, projectOverview, clientObjectives, requirements, designPreferences,
        technologyStack, integrations, budget, timeline, deliverables, decisions, actionItems, pendingQuestions,
        risks, dependencies, scopeChanges, clientAsks,
      ];
}
