import 'dart:async';

import 'package:equatable/equatable.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../../core/permissions/permission_set.dart';
import '../../authentication/data/auth_repository.dart';
import '../../authentication/presentation/session_cubit.dart';
import '../data/organization_repository.dart';
import '../domain/invitation.dart';
import '../domain/membership.dart';
import '../domain/org_member.dart';
import '../domain/organization.dart';

/// Resolves which organisation is active:
/// 1. the explicit selection, if the user is still an active member;
/// 2. otherwise the last organisation stored on the profile;
/// 3. otherwise the only active membership, if there is exactly one;
/// 4. otherwise null → the user must pick on the organisation screen.
String? resolveActiveOrganization({
  required List<Membership> memberships,
  required String? selected,
  required String? lastUsed,
}) {
  final active = memberships
      .where((m) => m.isActive)
      .map((m) => m.organizationId)
      .toList();
  if (selected != null && active.contains(selected)) return selected;
  if (lastUsed != null && active.contains(lastUsed)) return lastUsed;
  if (active.length == 1) return active.single;
  return null;
}

class OrganizationState extends Equatable {
  const OrganizationState({
    this.uid,
    this.membershipsLoaded = false,
    this.error,
    this.memberships = const [],
    this.invitations = const [],
    this.selectedId,
    this.activeOrganizationId,
    this.organization,
    this.member,
    this.memberLoaded = false,
  });

  final String? uid;
  final bool membershipsLoaded;
  final Object? error;
  final List<Membership> memberships;
  final List<Invitation> invitations;
  final String? selectedId;
  final String? activeOrganizationId;
  final Organization? organization;
  final OrgMember? member;

  /// Whether the member document of the active organisation has been read.
  final bool memberLoaded;

  /// True while we cannot yet tell whether/which organisation is active.
  bool get isResolving =>
      uid != null &&
      (!membershipsLoaded || (activeOrganizationId != null && !memberLoaded));

  /// Effective permissions in the active organisation. UI gating only — the
  /// backend re-validates every operation.
  PermissionSet get permissions => member?.permissionSet ?? PermissionSet.none;

  /// Throws if used outside an organisation context.
  String get orgId =>
      activeOrganizationId ?? (throw StateError('No active organization'));

  OrganizationState copyWith({
    bool? membershipsLoaded,
    Object? Function()? error,
    List<Membership>? memberships,
    List<Invitation>? invitations,
    String? Function()? selectedId,
    String? Function()? activeOrganizationId,
    Organization? Function()? organization,
    OrgMember? Function()? member,
    bool? memberLoaded,
  }) => OrganizationState(
    uid: uid,
    membershipsLoaded: membershipsLoaded ?? this.membershipsLoaded,
    error: error != null ? error() : this.error,
    memberships: memberships ?? this.memberships,
    invitations: invitations ?? this.invitations,
    selectedId: selectedId != null ? selectedId() : this.selectedId,
    activeOrganizationId: activeOrganizationId != null
        ? activeOrganizationId()
        : this.activeOrganizationId,
    organization: organization != null ? organization() : this.organization,
    member: member != null ? member() : this.member,
    memberLoaded: memberLoaded ?? this.memberLoaded,
  );

  @override
  List<Object?> get props => [
    uid,
    membershipsLoaded,
    error,
    memberships
        .map(
          (m) =>
              '${m.organizationId}:${m.organizationName}:${m.role.key}:${m.status}',
        )
        .join('|'),
    invitations.map((i) => i.id).join('|'),
    selectedId,
    activeOrganizationId,
    organization?.name,
    organization?.updatedAt,
    organization?.memberCount,
    organization?.rolePermissions.toString(),
    member?.role,
    member?.status,
    member?.permissions.join(','),
    memberLoaded,
  ];
}

/// Tracks the user's memberships, pending invitations and the active
/// organisation (with its member document → permissions).
class OrganizationCubit extends Cubit<OrganizationState> {
  OrganizationCubit({
    required OrganizationRepository repository,
    required AuthRepository authRepository,
    required SessionCubit session,
    required SharedPreferences preferences,
  }) : _repository = repository, // ignore: prefer_initializing_formals
       _authRepository = authRepository, // ignore: prefer_initializing_formals
       _session = session,
       _prefs = preferences,
       super(const OrganizationState()) {
    _sessionSub = session.stream.listen(_onSession);
    _onSession(session.state);
  }

  final OrganizationRepository _repository;
  final AuthRepository _authRepository;
  final SessionCubit _session;
  final SharedPreferences _prefs;
  StreamSubscription<SessionState>? _sessionSub;
  StreamSubscription<List<Membership>>? _membershipsSub;
  StreamSubscription<List<Invitation>>? _invitationsSub;
  StreamSubscription<Organization?>? _orgSub;
  StreamSubscription<OrgMember?>? _memberSub;
  String? _invitationsKey;
  String? _lastUsed;

  String _prefKey(String uid) => 'selected_org_$uid';

  void _onSession(SessionState session) {
    final uid = session.status == SessionStatus.signedIn ? session.uid : null;
    if (uid != state.uid) {
      _cancelAll();
      _invitationsKey = null;
      emit(
        OrganizationState(
          uid: uid,
          selectedId: uid == null ? null : _prefs.getString(_prefKey(uid)),
        ),
      );
      if (uid != null) {
        _membershipsSub = _repository
            .watchMemberships(uid)
            .listen(
              (list) => _resolve(
                state.copyWith(
                  memberships: list,
                  membershipsLoaded: true,
                  error: () => null,
                ),
              ),
              onError: (Object e) =>
                  emit(state.copyWith(membershipsLoaded: true, error: () => e)),
            );
      }
    }
    // Invitations need a verified email (enforced by Security Rules too).
    final email = session.email;
    final key = uid != null && session.emailVerified && email != null
        ? '$uid:$email'
        : null;
    if (key != _invitationsKey) {
      _invitationsKey = key;
      _invitationsSub?.cancel();
      _invitationsSub = null;
      if (key != null) {
        _invitationsSub = _repository
            .watchMyInvitations(email!)
            .listen(
              (list) => emit(state.copyWith(invitations: list)),
              onError: (_) => emit(state.copyWith(invitations: const [])),
            );
      } else if (state.invitations.isNotEmpty) {
        emit(state.copyWith(invitations: const []));
      }
    }
    final lastUsed = session.profile?.lastOrganizationId;
    if (lastUsed != _lastUsed) {
      _lastUsed = lastUsed;
      if (state.membershipsLoaded) _resolve(state);
    }
  }

  void _resolve(OrganizationState next) {
    final active = resolveActiveOrganization(
      memberships: next.memberships,
      selected: next.selectedId,
      lastUsed: _lastUsed,
    );
    if (active == next.activeOrganizationId) {
      emit(next);
      return;
    }
    _orgSub?.cancel();
    _memberSub?.cancel();
    emit(
      next.copyWith(
        activeOrganizationId: () => active,
        organization: () => null,
        member: () => null,
        memberLoaded: false,
      ),
    );
    final uid = next.uid;
    if (active == null || uid == null) return;
    _orgSub = _repository
        .watchOrganization(active)
        .listen(
          (org) => emit(state.copyWith(organization: () => org)),
          onError: (Object e) => emit(state.copyWith(error: () => e)),
        );
    _memberSub = _repository
        .watchMember(active, uid)
        .listen(
          (member) =>
              emit(state.copyWith(member: () => member, memberLoaded: true)),
          onError: (Object e) => emit(
            state.copyWith(
              member: () => null,
              memberLoaded: true,
              error: () => e,
            ),
          ),
        );
  }

  /// Switches the active organisation (persisted per user on this device).
  Future<void> select(String? organizationId) async {
    final uid = state.uid;
    if (uid == null) return;
    if (organizationId == null) {
      await _prefs.remove(_prefKey(uid));
    } else {
      await _prefs.setString(_prefKey(uid), organizationId);
    }
    _resolve(state.copyWith(selectedId: () => organizationId));
    try {
      await _authRepository.setLastOrganization(uid, organizationId);
    } catch (_) {
      // Best effort: the device-local selection drives the UI.
    }
  }

  /// After creating/joining an organisation the membership mirror arrives via a
  /// snapshot shortly after the function returns. Wait for it (and the member
  /// document) before navigating so the router does not bounce back.
  Future<void> waitUntilActive(
    String organizationId, {
    Duration timeout = const Duration(seconds: 8),
  }) async {
    bool ready(OrganizationState s) =>
        s.activeOrganizationId == organizationId && s.memberLoaded;
    if (ready(state)) return;
    try {
      await stream.firstWhere(ready).timeout(timeout);
    } on TimeoutException {
      // Router will catch up once the snapshot arrives.
    }
  }

  void retry() {
    _cancelAll();
    _invitationsKey = null;
    _lastUsed = null;
    emit(const OrganizationState());
    _onSession(_session.state);
  }

  void _cancelAll() {
    _membershipsSub?.cancel();
    _invitationsSub?.cancel();
    _orgSub?.cancel();
    _memberSub?.cancel();
    _membershipsSub = null;
    _invitationsSub = null;
    _orgSub = null;
    _memberSub = null;
  }

  @override
  Future<void> close() async {
    await _sessionSub?.cancel();
    _cancelAll();
    return super.close();
  }
}
