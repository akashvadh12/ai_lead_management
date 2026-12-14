import '../../../core/state/view_state.dart';
import '../../organizations/domain/invitation.dart';
import '../../organizations/domain/org_member.dart';
import '../data/team_repository.dart';

/// All members of the active organisation (provided at the app level).
class MembersCubit extends StreamCubit<List<OrgMember>> {
  MembersCubit(TeamRepository repository, String? orgId)
      : super(
          () => (orgId == null || orgId.isEmpty)
              ? Stream.value(const <OrgMember>[])
              : repository.watchMembers(orgId),
        );

  List<OrgMember> get activeMembers => (state.dataOrNull ?? const <OrgMember>[]).where((m) => m.isActive).toList();

  OrgMember? byId(String? userId) {
    if (userId == null) return null;
    for (final m in state.dataOrNull ?? const <OrgMember>[]) {
      if (m.userId == userId) return m;
    }
    return null;
  }
}

class PendingInvitationsCubit extends StreamCubit<List<Invitation>> {
  PendingInvitationsCubit(TeamRepository repository, String orgId)
      : super(() => repository.watchPendingInvitations(orgId));
}
