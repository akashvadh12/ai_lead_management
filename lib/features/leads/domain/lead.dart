import '../../../core/utils/firestore_utils.dart';

enum LeadStatus {
  newLead('new', 'New'),
  contacted('contacted', 'Contacted'),
  discussion('discussion', 'Discussion'),
  proposal('proposal', 'Proposal'),
  negotiation('negotiation', 'Negotiation'),
  converted('converted', 'Converted'),
  lost('lost', 'Lost');

  const LeadStatus(this.key, this.label);
  final String key;
  final String label;

  bool get isOpen => this != LeadStatus.converted && this != LeadStatus.lost;

  static LeadStatus fromKey(String? key) =>
      LeadStatus.values.firstWhere((s) => s.key == key, orElse: () => LeadStatus.newLead);

  static List<String> get openKeys => LeadStatus.values.where((s) => s.isOpen).map((s) => s.key).toList();
}

enum LeadPriority {
  low('low', 'Low'),
  medium('medium', 'Medium'),
  high('high', 'High'),
  urgent('urgent', 'Urgent');

  const LeadPriority(this.key, this.label);
  final String key;
  final String label;

  static LeadPriority fromKey(String? key) =>
      LeadPriority.values.firstWhere((s) => s.key == key, orElse: () => LeadPriority.medium);
}

enum LeadSource {
  website('website', 'Website'),
  referral('referral', 'Referral'),
  socialMedia('social_media', 'Social media'),
  whatsapp('whatsapp', 'WhatsApp'),
  phone('phone', 'Phone call'),
  email('email', 'Email'),
  event('event', 'Event'),
  advertisement('advertisement', 'Advertisement'),
  other('other', 'Other');

  const LeadSource(this.key, this.label);
  final String key;
  final String label;

  static LeadSource fromKey(String? key) =>
      LeadSource.values.firstWhere((s) => s.key == key, orElse: () => LeadSource.other);
}

/// `organizations/{orgId}/leads/{leadId}`.
class Lead {
  const Lead({
    required this.id,
    required this.organizationId,
    required this.name,
    this.companyName = '',
    this.contactPerson = '',
    this.email = '',
    this.phone = '',
    this.whatsapp = '',
    this.source = LeadSource.other,
    this.status = LeadStatus.newLead,
    this.priority = LeadPriority.medium,
    this.assignedTo,
    this.assignedToName,
    this.description = '',
    this.tags = const [],
    this.archived = false,
    this.createdBy = '',
    this.createdAt,
    this.updatedAt,
    this.updatedBy,
    this.lastContactedAt,
  });

  final String id;
  final String organizationId;
  final String name;
  final String companyName;
  final String contactPerson;
  final String email;
  final String phone;
  final String whatsapp;
  final LeadSource source;
  final LeadStatus status;
  final LeadPriority priority;
  final String? assignedTo;
  final String? assignedToName;
  final String description;
  final List<String> tags;
  final bool archived;
  final String createdBy;
  final DateTime? createdAt;
  final DateTime? updatedAt;
  final String? updatedBy;
  final DateTime? lastContactedAt;

  String get title => companyName.isNotEmpty && companyName != name ? '$name · $companyName' : name;

  /// Case-insensitive match on the main text fields (used for search).
  bool matches(String query) {
    final q = query.trim().toLowerCase();
    if (q.isEmpty) return true;
    return [name, companyName, contactPerson, email, phone, whatsapp, ...tags]
        .any((field) => field.toLowerCase().contains(q));
  }

  factory Lead.fromMap(String id, Map<String, dynamic> data) => Lead(
        id: id,
        organizationId: asString(data['organizationId']),
        name: asString(data['name']),
        companyName: asString(data['companyName']),
        contactPerson: asString(data['contactPerson']),
        email: asString(data['email']),
        phone: asString(data['phone']),
        whatsapp: asString(data['whatsapp']),
        source: LeadSource.fromKey(asNullableString(data['source'])),
        status: LeadStatus.fromKey(asNullableString(data['status'])),
        priority: LeadPriority.fromKey(asNullableString(data['priority'])),
        assignedTo: asNullableString(data['assignedTo']),
        assignedToName: asNullableString(data['assignedToName']),
        description: asString(data['description']),
        tags: asStringList(data['tags']),
        archived: data['archived'] == true,
        createdBy: asString(data['createdBy']),
        createdAt: asDateTime(data['createdAt']),
        updatedAt: asDateTime(data['updatedAt']),
        updatedBy: asNullableString(data['updatedBy']),
        lastContactedAt: asDateTime(data['lastContactedAt']),
      );
}

/// Editable lead fields collected by the form.
class LeadInput {
  const LeadInput({
    required this.name,
    this.companyName = '',
    this.contactPerson = '',
    this.email = '',
    this.phone = '',
    this.whatsapp = '',
    this.source = LeadSource.other,
    this.status = LeadStatus.newLead,
    this.priority = LeadPriority.medium,
    this.assignedTo,
    this.assignedToName,
    this.description = '',
    this.tags = const [],
  });

  final String name;
  final String companyName;
  final String contactPerson;
  final String email;
  final String phone;
  final String whatsapp;
  final LeadSource source;
  final LeadStatus status;
  final LeadPriority priority;
  final String? assignedTo;
  final String? assignedToName;
  final String description;
  final List<String> tags;

  Map<String, dynamic> toMap() => {
        'name': name.trim(),
        'companyName': companyName.trim(),
        'contactPerson': contactPerson.trim(),
        'email': email.trim().toLowerCase(),
        'phone': phone.trim(),
        'whatsapp': whatsapp.trim(),
        'source': source.key,
        'status': status.key,
        'priority': priority.key,
        'assignedTo': assignedTo,
        'assignedToName': assignedTo == null ? null : assignedToName,
        'description': description.trim(),
        'tags': normalizeTags(tags),
      };

  static List<String> normalizeTags(Iterable<String> tags) {
    final seen = <String>{};
    final result = <String>[];
    for (final raw in tags) {
      final tag = raw.trim();
      if (tag.isEmpty || tag.length > 40) continue;
      if (seen.add(tag.toLowerCase())) result.add(tag);
      if (result.length == 20) break;
    }
    return result;
  }

  factory LeadInput.fromLead(Lead lead) => LeadInput(
        name: lead.name,
        companyName: lead.companyName,
        contactPerson: lead.contactPerson,
        email: lead.email,
        phone: lead.phone,
        whatsapp: lead.whatsapp,
        source: lead.source,
        status: lead.status,
        priority: lead.priority,
        assignedTo: lead.assignedTo,
        assignedToName: lead.assignedToName,
        description: lead.description,
        tags: lead.tags,
      );
}

/// Server-side filters for the lead list. Text search is applied client-side
/// on the loaded page (Firestore has no full-text search).
class LeadFilter {
  const LeadFilter({this.status, this.priority, this.assignedTo, this.archived = false, this.query = ''});

  final LeadStatus? status;
  final LeadPriority? priority;
  final String? assignedTo;
  final bool archived;
  final String query;

  bool get hasServerFilters => status != null || priority != null || assignedTo != null || archived;

  LeadFilter copyWith({
    LeadStatus? Function()? status,
    LeadPriority? Function()? priority,
    String? Function()? assignedTo,
    bool? archived,
    String? query,
  }) =>
      LeadFilter(
        status: status != null ? status() : this.status,
        priority: priority != null ? priority() : this.priority,
        assignedTo: assignedTo != null ? assignedTo() : this.assignedTo,
        archived: archived ?? this.archived,
        query: query ?? this.query,
      );

  @override
  bool operator ==(Object other) =>
      other is LeadFilter &&
      other.status == status &&
      other.priority == priority &&
      other.assignedTo == assignedTo &&
      other.archived == archived &&
      other.query == query;

  @override
  int get hashCode => Object.hash(status, priority, assignedTo, archived, query);
}
