import 'package:flutter/material.dart';

import '../../../../app/theme/app_palette.dart';
import '../../domain/lead.dart';

Color leadStatusColor(LeadStatus status) => switch (status) {
      LeadStatus.newLead => AppPalette.blue,
      LeadStatus.contacted => AppPalette.indigo,
      LeadStatus.discussion => AppPalette.violet,
      LeadStatus.proposal => AppPalette.teal,
      LeadStatus.negotiation => AppPalette.amber,
      LeadStatus.converted => AppPalette.green,
      LeadStatus.lost => AppPalette.slate,
    };

Color leadPriorityColor(LeadPriority priority) => switch (priority) {
      LeadPriority.low => AppPalette.slate,
      LeadPriority.medium => AppPalette.sky,
      LeadPriority.high => AppPalette.orange,
      LeadPriority.urgent => AppPalette.red,
    };
