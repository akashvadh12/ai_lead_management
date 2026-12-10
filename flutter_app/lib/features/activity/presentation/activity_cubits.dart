import '../../../core/state/view_state.dart';
import '../data/activity_repository.dart';
import '../domain/activity_log.dart';

class OrgActivityCubit extends StreamCubit<List<ActivityLog>> {
  OrgActivityCubit(ActivityRepository repository, String orgId) : super(() => repository.watchOrgActivity(orgId));
}

class LeadActivityCubit extends StreamCubit<List<ActivityLog>> {
  LeadActivityCubit(ActivityRepository repository, String orgId, String leadId)
      : super(() => repository.watchLeadActivity(orgId, leadId));
}
