import 'package:equatable/equatable.dart';

import '../../../core/utils/firestore_utils.dart';

List<Map<String, dynamic>> _maps(Object? v) =>
    v is Iterable ? v.whereType<Map>().map((m) => Map<String, dynamic>.from(m)).toList() : const [];

class PlanTask extends Equatable {
  const PlanTask({
    required this.id,
    required this.title,
    this.description = '',
    this.owner = '',
    this.estimateHours,
    this.dueDate = '',
    this.priority = 'medium',
    this.status = 'todo',
  });

  factory PlanTask.fromMap(Map<String, dynamic> m) => PlanTask(
        id: asString(m['id']),
        title: asString(m['title']),
        description: asString(m['description']),
        owner: asString(m['owner']),
        estimateHours: asNum(m['estimateHours']),
        dueDate: asString(m['dueDate']),
        priority: asString(m['priority'], 'medium'),
        status: asString(m['status'], 'todo'),
      );

  final String id;
  final String title;
  final String description;
  final String owner;
  final num? estimateHours;
  final String dueDate;
  final String priority;
  final String status;

  @override
  List<Object?> get props => [id, title, description, owner, estimateHours, dueDate, priority, status];
}

class PlanMilestone extends Equatable {
  const PlanMilestone({required this.title, this.dueDate = ''});
  factory PlanMilestone.fromMap(Map<String, dynamic> m) =>
      PlanMilestone(title: asString(m['title']), dueDate: asString(m['dueDate']));
  final String title;
  final String dueDate;
  @override
  List<Object?> get props => [title, dueDate];
}

class PlanDeliverable extends Equatable {
  const PlanDeliverable({required this.title, this.description = '', this.dueDate = ''});
  factory PlanDeliverable.fromMap(Map<String, dynamic> m) => PlanDeliverable(
        title: asString(m['title']),
        description: asString(m['description']),
        dueDate: asString(m['dueDate']),
      );
  final String title;
  final String description;
  final String dueDate;
  @override
  List<Object?> get props => [title, description, dueDate];
}

class PlanTeamMember extends Equatable {
  const PlanTeamMember({required this.role, this.name = '', this.allocation = ''});
  factory PlanTeamMember.fromMap(Map<String, dynamic> m) =>
      PlanTeamMember(role: asString(m['role']), name: asString(m['name']), allocation: asString(m['allocation']));
  final String role;
  final String name;
  final String allocation;
  @override
  List<Object?> get props => [role, name, allocation];
}

class PlanPhase extends Equatable {
  const PlanPhase({
    required this.name,
    this.description = '',
    this.startDate = '',
    this.endDate = '',
    this.durationWeeks,
    this.milestones = const [],
    this.milestoneItems = const [],
    this.tasks = const [],
    this.deliverables = const [],
  });

  factory PlanPhase.fromMap(Map<String, dynamic> m) => PlanPhase(
        name: asString(m['name']),
        description: asString(m['description']),
        startDate: asString(m['startDate']),
        endDate: asString(m['endDate']),
        durationWeeks: asNum(m['durationWeeks']),
        milestones: _maps(m['milestones'])
            .map((x) => [asString(x['title']), asString(x['dueDate'])].where((s) => s.isNotEmpty).join(' · '))
            .toList(),
        milestoneItems: _maps(m['milestones']).map(PlanMilestone.fromMap).toList(),
        tasks: _maps(m['tasks']).map(PlanTask.fromMap).toList(),
        deliverables: asStringList(m['deliverables']),
      );

  final String name;
  final String description;
  final String startDate;
  final String endDate;
  final num? durationWeeks;
  final List<String> milestones;
  final List<PlanMilestone> milestoneItems;
  final List<PlanTask> tasks;
  final List<String> deliverables;

  @override
  List<Object?> get props => [name, description, startDate, endDate, durationWeeks, milestones, tasks, deliverables];
}

class PlanRisk extends Equatable {
  const PlanRisk({required this.risk, this.impact = 'medium', this.likelihood = '', this.mitigation = ''});
  factory PlanRisk.fromMap(Map<String, dynamic> m) =>
      PlanRisk(
        risk: asString(m['risk']),
        impact: asString(m['impact'], 'medium'),
        likelihood: asString(m['likelihood']),
        mitigation: asString(m['mitigation']),
      );
  final String risk;
  final String impact;
  final String likelihood;
  final String mitigation;
  @override
  List<Object?> get props => [risk, impact, mitigation];
}

String _language(Object? v) {
  final l = asString(v).trim().toLowerCase();
  return l == 'hi' || l == 'hinglish' ? l : 'en';
}

/// One version of an AI-generated project plan (`/projects/{id}/plans`).
class ProjectPlan extends Equatable {
  const ProjectPlan({
    required this.id,
    required this.projectId,
    required this.version,
    required this.title,
    required this.summary,
    required this.status,
    this.projectName = '',
    this.objectives = const [],
    this.phases = const [],
    this.risks = const [],
    this.assumptions = const [],
    this.openQuestions = const [],
    this.startDate = '',
    this.endDate = '',
    this.totalWeeks,
    this.timelineNotes = '',
    this.deliverables = const [],
    this.team = const [],
    this.language = 'en',
    this.createdByName = '',
    this.model = '',
    this.createdAt,
    this.lastSentAt,
  });

  factory ProjectPlan.fromMap(Map<String, dynamic> m) {
    final plan = m['plan'] is Map ? Map<String, dynamic>.from(m['plan'] as Map) : const <String, dynamic>{};
    final timeline =
        plan['timeline'] is Map ? Map<String, dynamic>.from(plan['timeline'] as Map) : const <String, dynamic>{};
    return ProjectPlan(
      id: asString(m['id']),
      projectId: asString(m['projectId']),
      projectName: asString(m['projectName']),
      version: (asNum(m['version']) ?? 1).toInt(),
      title: asString(m['title']),
      summary: asString(m['summary'], asString(plan['summary'])),
      status: asString(m['status'], 'draft'),
      objectives: asStringList(plan['objectives']),
      phases: _maps(plan['phases']).map(PlanPhase.fromMap).toList(),
      risks: _maps(plan['risks']).map(PlanRisk.fromMap).toList(),
      assumptions: asStringList(plan['assumptions']),
      openQuestions: asStringList(plan['openQuestions']),
      startDate: asString(timeline['startDate']),
      endDate: asString(timeline['endDate']),
      totalWeeks: asNum(timeline['totalDurationWeeks']),
      timelineNotes: asString(timeline['notes']),
      deliverables: _maps(plan['deliverables']).map(PlanDeliverable.fromMap).toList(),
      team: _maps(plan['team']).map(PlanTeamMember.fromMap).toList(),
      language: _language(plan['language']),
      createdByName: asString(m['createdByName']),
      model: asString(m['model']),
      createdAt: asDateTime(m['createdAt']),
      lastSentAt: asDateTime(m['lastSentAt']),
    );
  }

  final String id;
  final String projectId;
  final String projectName;
  final int version;
  final String title;
  final String summary;
  final String status;
  final List<String> objectives;
  final List<PlanPhase> phases;
  final List<PlanRisk> risks;
  final List<String> assumptions;
  final List<String> openQuestions;
  final String startDate;
  final String endDate;
  final num? totalWeeks;
  final String timelineNotes;
  final List<PlanDeliverable> deliverables;
  final List<PlanTeamMember> team;

  /// Language the plan text was generated in: `en`, `hi` or `hinglish`.
  final String language;
  final String createdByName;
  final String model;
  final DateTime? createdAt;
  final DateTime? lastSentAt;

  int get taskCount => phases.fold(0, (n, p) => n + p.tasks.length);
  num get estimateHours => phases.fold<num>(0, (n, p) => n + p.tasks.fold<num>(0, (a, t) => a + (t.estimateHours ?? 0)));

  @override
  List<Object?> get props => [id, version, status, title, summary, phases, risks, lastSentAt];
}
