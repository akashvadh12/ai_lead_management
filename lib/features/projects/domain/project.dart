import '../../../core/utils/firestore_utils.dart';

enum ProjectStatus {
  discovery('discovery', 'Discovery'),
  planning('planning', 'Planning'),
  proposal('proposal', 'Proposal'),
  approved('approved', 'Approved'),
  inDevelopment('in_development', 'In Development'),
  testing('testing', 'Testing'),
  completed('completed', 'Completed'),
  onHold('on_hold', 'On Hold'),
  cancelled('cancelled', 'Cancelled');

  const ProjectStatus(this.key, this.label);
  final String key;
  final String label;

  bool get isActive => this != completed && this != cancelled && this != onHold;

  static ProjectStatus fromKey(String? key) =>
      ProjectStatus.values.firstWhere((s) => s.key == key, orElse: () => ProjectStatus.discovery);

  static List<String> get activeKeys => ProjectStatus.values.where((s) => s.isActive).map((s) => s.key).toList();
}

enum ProjectCategory {
  website('website', 'Website'),
  mobileApp('mobile_app', 'Mobile app'),
  webApp('web_app', 'Web application'),
  ecommerce('ecommerce', 'E-commerce'),
  software('software', 'Custom software / CRM / ERP'),
  design('design', 'UI/UX & design'),
  marketing('marketing', 'Digital marketing'),
  other('other', 'Other');

  const ProjectCategory(this.key, this.label);
  final String key;
  final String label;

  static ProjectCategory fromKey(String? key) =>
      ProjectCategory.values.firstWhere((s) => s.key == key, orElse: () => ProjectCategory.other);
}

/// `organizations/{orgId}/leads/{leadId}/projects/{projectId}`.
class Project {
  const Project({
    required this.id,
    required this.organizationId,
    required this.leadId,
    required this.name,
    this.leadName = '',
    this.description = '',
    this.category = ProjectCategory.other,
    this.status = ProjectStatus.discovery,
    this.objectives = '',
    this.scope = '',
    this.deliverables = '',
    this.budget,
    this.currency = 'INR',
    this.timeline = '',
    this.technologies = const [],
    this.assignedTeam = const [],
    this.overview = '',
    this.overviewVersion = 0,
    this.createdBy = '',
    this.createdAt,
    this.updatedAt,
  });

  final String id;
  final String organizationId;
  final String leadId;
  final String leadName;
  final String name;
  final String description;
  final ProjectCategory category;
  final ProjectStatus status;
  final String objectives;
  final String scope;
  final String deliverables;
  final num? budget;
  final String currency;
  final String timeline;
  final List<String> technologies;
  final List<String> assignedTeam;

  /// Consolidated overview — maintained by the AI project memory (Phase 3/4).
  final String overview;
  final int overviewVersion;
  final String createdBy;
  final DateTime? createdAt;
  final DateTime? updatedAt;

  factory Project.fromMap(String id, Map<String, dynamic> data) => Project(
        id: id,
        organizationId: asString(data['organizationId']),
        leadId: asString(data['leadId']),
        leadName: asString(data['leadName']),
        name: asString(data['name']),
        description: asString(data['description']),
        category: ProjectCategory.fromKey(asNullableString(data['category'])),
        status: ProjectStatus.fromKey(asNullableString(data['status'])),
        objectives: asString(data['objectives']),
        scope: asString(data['scope']),
        deliverables: asString(data['deliverables']),
        budget: asNum(data['budget']),
        currency: asString(data['currency'], 'INR'),
        timeline: asString(data['timeline']),
        technologies: asStringList(data['technologies']),
        assignedTeam: asStringList(data['assignedTeam']),
        overview: asString(data['overview']),
        overviewVersion: asNum(data['overviewVersion'])?.toInt() ?? 0,
        createdBy: asString(data['createdBy']),
        createdAt: asDateTime(data['createdAt']),
        updatedAt: asDateTime(data['updatedAt']),
      );
}

class ProjectInput {
  const ProjectInput({
    required this.name,
    this.description = '',
    this.category = ProjectCategory.other,
    this.status = ProjectStatus.discovery,
    this.objectives = '',
    this.scope = '',
    this.deliverables = '',
    this.budget,
    this.currency = 'INR',
    this.timeline = '',
    this.technologies = const [],
  });

  final String name;
  final String description;
  final ProjectCategory category;
  final ProjectStatus status;
  final String objectives;
  final String scope;
  final String deliverables;
  final num? budget;
  final String currency;
  final String timeline;
  final List<String> technologies;

  Map<String, dynamic> toMap() => {
        'name': name.trim(),
        'description': description.trim(),
        'category': category.key,
        'status': status.key,
        'objectives': objectives.trim(),
        'scope': scope.trim(),
        'deliverables': deliverables.trim(),
        'budget': budget,
        'currency': currency.trim().toUpperCase(),
        'timeline': timeline.trim(),
        'technologies': technologies.map((t) => t.trim()).where((t) => t.isNotEmpty).toSet().take(30).toList(),
      };

  factory ProjectInput.fromProject(Project p) => ProjectInput(
        name: p.name,
        description: p.description,
        category: p.category,
        status: p.status,
        objectives: p.objectives,
        scope: p.scope,
        deliverables: p.deliverables,
        budget: p.budget,
        currency: p.currency,
        timeline: p.timeline,
        technologies: p.technologies,
      );
}
