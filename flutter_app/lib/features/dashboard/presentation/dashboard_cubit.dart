import '../../../core/permissions/permission_set.dart';
import '../../../core/state/view_state.dart';
import '../data/dashboard_repository.dart';

/// Loads dashboard counts (Firestore aggregate queries); pull to refresh.
class DashboardCubit extends FutureCubit<DashboardStats> {
  DashboardCubit(DashboardRepository repository, {required String orgId, required String uid, required PermissionSet permissions})
      : super(() => repository.load(orgId: orgId, uid: uid, permissions: permissions));
}
