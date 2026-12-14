import '../../../core/permissions/permission_set.dart';
import '../../../core/state/view_state.dart';
import '../../../core/utils/firestore_utils.dart';
import '../data/dashboard_repository.dart';

/// Streams live dashboard counts backed by remote Firestore sync signals.
class DashboardCubit extends StreamCubit<DashboardStats> {
  DashboardCubit(
    DashboardRepository repository, {
    required String orgId,
    required String uid,
    required PermissionSet permissions,
  }) : super(() => repository.watchStats(orgId: orgId, uid: uid, permissions: permissions));

  Future<void> refresh() async {
    SqlSyncBus.instance.notifyChannels(const ['dashboard', 'leads', 'projects', 'team', 'meetings']);
  }
}
