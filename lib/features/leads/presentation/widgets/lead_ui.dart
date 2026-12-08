import 'package:flutter/material.dart';

import '../../domain/lead.dart';

Color leadStatusColor(LeadStatus status) => switch (status) {
      LeadStatus.newLead => Colors.blue,
      LeadStatus.contacted => Colors.indigo,
      LeadStatus.discussion => Colors.purple,
      LeadStatus.proposal => Colors.teal,
      LeadStatus.negotiation => Colors.orange,
      LeadStatus.converted => Colors.green,
      LeadStatus.lost => Colors.grey,
    };

Color leadPriorityColor(LeadPriority priority) => switch (priority) {
      LeadPriority.low => Colors.blueGrey,
      LeadPriority.medium => Colors.blue,
      LeadPriority.high => Colors.orange,
      LeadPriority.urgent => Colors.red,
    };
