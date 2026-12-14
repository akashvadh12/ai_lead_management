import '../../../core/state/view_state.dart';
import '../data/meeting_repository.dart';
import '../domain/meeting.dart';

/// Organisation meetings, newest first (own meetings only without
/// `meetings.view` + `projects.view`).
class MeetingListCubit extends StreamCubit<List<Meeting>> {
  MeetingListCubit(
    MeetingRepository repository, {
    required String orgId,
    required String uid,
    required bool canViewAll,
    String? projectId,
    int limit = 50,
  }) : super(
          () => repository.watchMeetings(
            orgId: orgId,
            uid: uid,
            canViewAll: canViewAll,
            projectId: projectId,
            limit: limit,
          ),
        );
}

class MeetingCubit extends StreamCubit<Meeting?> {
  MeetingCubit(MeetingRepository repository, String orgId, String meetingId)
      : super(() => repository.watchMeeting(orgId, meetingId));
}
